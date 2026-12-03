export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { jwtVerify } from 'jose';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret';

async function requireAdmin(request: NextRequest) {
  const token = request.cookies.get('auth-token')?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(JWT_SECRET));
    return payload.role === 'admin' ? payload : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const careerId = searchParams.get('careerId');
    const cuatrimestre = searchParams.get('cuatrimestre');

    const where: any = {};
    if (careerId) where.careerId = careerId;
    if (cuatrimestre) where.cuatrimestre = parseInt(cuatrimestre);

    const subjects = await prisma.subject.findMany({
      where,
      include: {
        career: true,
      },
      orderBy: [{ cuatrimestre: 'asc' }, { name: 'asc' }],
    });
    return NextResponse.json(subjects);
  } catch (error) {
    console.error('Error fetching subjects:', error);
    return NextResponse.json({ error: 'Error al obtener materias' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin(request);
    if (!admin) {
      return NextResponse.json({ error: 'Acceso denegado: solo administradores' }, { status: 403 });
    }

    const body = await request.json();
    const cleanName = typeof body?.name === 'string' ? body.name.trim() : '';
    const careerId = body?.careerId || null;
    const cuatrimestre = body?.cuatrimestre ? Number(body.cuatrimestre) : null;

    if (!cleanName) {
      return NextResponse.json({ error: 'El nombre de la materia es requerido' }, { status: 400 });
    }

    let school = await prisma.school.findFirst();
    if (!school) {
      school = await prisma.school.create({ data: { name: 'Universidad Aztlán' } });
    }

    // Evitar duplicados exactos dentro de la misma carrera y cuatrimestre
    const duplicate = await prisma.subject.findFirst({
      where: {
        schoolId: school.id,
        careerId,
        cuatrimestre,
        name: { equals: cleanName, mode: 'insensitive' },
      },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: `La materia "${duplicate.name}" ya está registrada en esta selección.` },
        { status: 400 }
      );
    }

    // Generar código único limpio si no se proporcionó uno explícito
    const rawCode = typeof body?.code === 'string' ? body.code.trim().toUpperCase() : '';
    const prefix = cleanName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]/g, '')
      .slice(0, 4)
      .toUpperCase() || 'MAT';
    const generatedCode = rawCode || `${prefix}-${cuatrimestre || 'G'}-${Date.now().toString(36).slice(-4).toUpperCase()}`;

    const subject = await prisma.subject.create({
      data: {
        schoolId: school.id,
        name: cleanName,
        code: generatedCode,
        careerId,
        cuatrimestre,
        description: typeof body?.description === 'string' ? body.description.trim() : null,
      },
      include: {
        career: true,
      },
    });

    return NextResponse.json(subject);
  } catch (error: any) {
    console.error('Error creating subject:', error);
    if (error.code === 'P2002') {
      return NextResponse.json({ error: 'Ya existe una materia con ese código' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Error al crear la materia' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const admin = await requireAdmin(request);
    if (!admin) {
      return NextResponse.json({ error: 'Acceso denegado: solo administradores' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'ID de materia requerido' }, { status: 400 });
    }

    await prisma.subject.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting subject:', error);
    return NextResponse.json({ error: 'Error al eliminar la materia' }, { status: 500 });
  }
}
