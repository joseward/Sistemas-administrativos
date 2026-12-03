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

    const where: any = {};
    if (careerId) where.careerId = careerId;

    const groups = await prisma.group.findMany({
      where,
      include: {
        career: true,
      },
      orderBy: [{ careerId: 'asc' }, { cuatrimestre: 'asc' }, { name: 'asc' }],
    });
    return NextResponse.json(groups);
  } catch (error) {
    console.error('Error fetching groups:', error);
    return NextResponse.json({ error: 'Error al obtener grupos' }, { status: 500 });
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
    if (!cleanName) {
      return NextResponse.json({ error: 'El nombre del grupo es requerido' }, { status: 400 });
    }

    let schoolId = body.schoolId;
    if (!schoolId) {
      const school = await prisma.school.findFirst();
      if (!school) return NextResponse.json({ error: 'No se encontró escuela configurada' }, { status: 400 });
      schoolId = school.id;
    }

    const group = await prisma.group.create({
      data: {
        name: cleanName,
        schoolId,
        careerId: body.careerId,
        cuatrimestre: Number(body.cuatrimestre) || 1,
        grade: Number(body.cuatrimestre) || 1,
        section: body.section,
        modality: body.modality,
        totalStudents: body.totalStudents || 0,
        academicYear: body.academicYear || new Date().getFullYear().toString(),
      },
      include: {
        career: true,
      },
    });

    return NextResponse.json(group);
  } catch (error: any) {
    console.error('Error creating group:', error);
    if (error.code === 'P2002') {
      return NextResponse.json({ error: 'Ya existe un grupo con ese nombre en este ciclo' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Error al crear el grupo' }, { status: 500 });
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

    if (!id) return NextResponse.json({ error: 'ID requerido' }, { status: 400 });

    await prisma.group.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting group:', error);
    return NextResponse.json({ error: 'Error al eliminar el grupo' }, { status: 500 });
  }
}
