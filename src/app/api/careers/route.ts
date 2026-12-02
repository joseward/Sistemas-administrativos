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
    const academicLevelId = searchParams.get('academicLevelId');

    const where = academicLevelId ? { academicLevelId } : {};

    const careers = await prisma.career.findMany({
      where,
      include: {
        academicLevel: true,
      },
      orderBy: { name: 'asc' },
    });
    return NextResponse.json(careers);
  } catch (error) {
    console.error('Error fetching careers:', error);
    return NextResponse.json({ error: 'Error al obtener carreras' }, { status: 500 });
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
      return NextResponse.json({ error: 'El nombre de la carrera es requerido' }, { status: 400 });
    }

    const existing = await prisma.career.findFirst({
      where: { name: { equals: cleanName, mode: 'insensitive' } },
    });
    if (existing) {
      return NextResponse.json({ error: `La carrera "${existing.name}" ya existe` }, { status: 400 });
    }

    let school = await prisma.school.findFirst();
    if (!school) {
      school = await prisma.school.create({ data: { name: 'Universidad Aztlán' } });
    }

    let academicLevelId = body.academicLevelId;
    if (!academicLevelId) {
      let defaultLevel = await prisma.academicLevel.findFirst({
        where: { schoolId: school.id },
      });
      if (!defaultLevel) {
        defaultLevel = await prisma.academicLevel.create({
          data: { name: 'Licenciaturas', schoolId: school.id },
        });
      }
      academicLevelId = defaultLevel.id;
    }

    const level = await prisma.academicLevel.findUnique({ where: { id: academicLevelId } });

    const career = await prisma.career.create({
      data: {
        name: cleanName,
        academicLevelId,
        schoolId: level?.schoolId || school.id,
      },
      include: {
        academicLevel: true,
      },
    });

    return NextResponse.json(career);
  } catch (error: any) {
    console.error('Error creating career:', error);
    if (error.code === 'P2002') {
      return NextResponse.json({ error: 'Esta carrera ya existe' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Error al crear la carrera' }, { status: 500 });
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

    await prisma.career.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting career:', error);
    return NextResponse.json({ error: 'Error al eliminar la carrera' }, { status: 500 });
  }
}
