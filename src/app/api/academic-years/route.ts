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

export async function GET() {
  try {
    const data = await prisma.academicYear.findMany({
      where: { isActive: true },
      orderBy: { value: 'asc' },
    });
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error fetching academic years:', error);
    return NextResponse.json({ error: 'Error al obtener ciclos escolares' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin(request);
    if (!admin) {
      return NextResponse.json({ error: 'Acceso denegado: solo administradores' }, { status: 403 });
    }

    const body = await request.json();
    const cleanVal = typeof body?.value === 'string' ? body.value.trim() : '';
    if (!cleanVal) {
      return NextResponse.json({ error: 'El ciclo escolar es requerido' }, { status: 400 });
    }

    const result = await prisma.academicYear.create({
      data: { value: cleanVal },
    });
    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Error creating academic year:', error);
    if (error.code === 'P2002') {
      return NextResponse.json({ error: 'Este ciclo escolar ya existe' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Error al crear ciclo escolar' }, { status: 500 });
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

    await prisma.academicYear.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting academic year:', error);
    return NextResponse.json({ error: 'Error al eliminar ciclo escolar' }, { status: 500 });
  }
}
