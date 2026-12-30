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
    const data = await prisma.bimestre.findMany({
      where: { isActive: true },
      orderBy: { value: 'asc' },
    });
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error fetching bimestres:', error);
    return NextResponse.json({ error: 'Error al obtener bimestres' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin(request);
    if (!admin) {
      return NextResponse.json({ error: 'Acceso denegado: solo administradores' }, { status: 403 });
    }

    const body = await request.json();
    const label = typeof body?.label === 'string' ? body.label.trim() : '';
    if (!label) {
      return NextResponse.json({ error: 'La etiqueta del bimestre es requerida' }, { status: 400 });
    }

    const existing = await prisma.bimestre.findMany({ select: { value: true } });
    const existingSet = new Set(existing.map(e => e.value));
    const parsedFromLabel = label.match(/\d+/) ? Number(label.match(/\d+/)![0]) : NaN;
    let nextValue =
      !Number.isNaN(parsedFromLabel) && parsedFromLabel > 0 && !existingSet.has(parsedFromLabel)
        ? parsedFromLabel
        : Number(body.value);
    if (!nextValue || Number.isNaN(nextValue) || existingSet.has(nextValue)) {
      const maxVal = existing.reduce((acc, e) => Math.max(acc, e.value), 0);
      nextValue = maxVal + 1;
    }

    const result = await prisma.bimestre.create({
      data: {
        value: nextValue,
        label,
      },
    });
    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Error creating bimestre:', error);
    if (error.code === 'P2002') {
      return NextResponse.json({ error: 'Este bimestre ya existe' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Error al crear bimestre' }, { status: 500 });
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

    await prisma.bimestre.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting bimestre:', error);
    return NextResponse.json({ error: 'Error al eliminar bimestre' }, { status: 500 });
  }
}
