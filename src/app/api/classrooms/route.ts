export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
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

// GET: Listar todas las aulas ordenadas de forma natural (A1, A2, ..., B1, B2, ..., B10)
export async function GET() {
  try {
    const classrooms = await prisma.classroom.findMany({
      orderBy: { name: 'asc' },
    });
    classrooms.sort((a, b) =>
      a.name.localeCompare(b.name, 'es', { numeric: true, sensitivity: 'base' })
    );
    return NextResponse.json(classrooms);
  } catch (error) {
    console.error('Error fetching classrooms:', error);
    return NextResponse.json({ error: 'Error al obtener las aulas' }, { status: 500 });
  }
}

// POST: Crear una nueva aula (solo admin)
export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin(request);
    if (!admin) {
      return NextResponse.json({ error: 'Acceso denegado: solo administradores' }, { status: 403 });
    }

    const body = await request.json();
    const cleanName = typeof body?.name === 'string' ? body.name.trim() : '';

    if (!cleanName) {
      return NextResponse.json({ error: 'El nombre del aula es requerido' }, { status: 400 });
    }

    const existing = await prisma.classroom.findFirst({
      where: { name: { equals: cleanName, mode: 'insensitive' } },
    });
    if (existing) {
      return NextResponse.json({ error: `El aula "${existing.name}" ya existe` }, { status: 400 });
    }

    const classroom = await prisma.classroom.create({
      data: { name: cleanName },
    });

    return NextResponse.json(classroom);
  } catch (error: any) {
    console.error('Error creating classroom:', error);
    if (error.code === 'P2002') {
      return NextResponse.json({ error: 'El aula ya existe' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Error al crear el aula' }, { status: 500 });
  }
}

// DELETE: Eliminar un aula (solo admin)
export async function DELETE(request: NextRequest) {
  try {
    const admin = await requireAdmin(request);
    if (!admin) {
      return NextResponse.json({ error: 'Acceso denegado: solo administradores' }, { status: 403 });
    }

    const url = new URL(request.url);
    const id = url.searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Se requiere ID del aula' }, { status: 400 });
    }

    await prisma.classroom.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting classroom:', error);
    return NextResponse.json({ error: 'Error al eliminar el aula' }, { status: 500 });
  }
}
