export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import prisma from '@/lib/prisma';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret';

async function getAuthenticatedTeacher(request: NextRequest) {
  const token = request.cookies.get('auth-token')?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(JWT_SECRET));
    const email = payload.email as string;
    if (!email) return null;
    const teacher = await prisma.teacher.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        cedula: true,
        contractStatus: true,
      },
    });
    if (!teacher || teacher.contractStatus !== 'active') return null;
    return teacher;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const teacher = await getAuthenticatedTeacher(request);
  if (!teacher) {
    return NextResponse.json({ error: 'Perfil docente no encontrado' }, { status: 404 });
  }
  return NextResponse.json({ success: true, data: teacher });
}

export async function PUT(request: NextRequest) {
  const teacher = await getAuthenticatedTeacher(request);
  if (!teacher) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const rawPhone = typeof body?.phone === 'string' ? body.phone.trim() : '';
    if (rawPhone.length > 20 || (rawPhone && !/^[0-9+\-\s()]+$/.test(rawPhone))) {
      return NextResponse.json(
        { error: 'Ingresa un número de teléfono válido (máximo 20 caracteres).' },
        { status: 400 }
      );
    }

    const updated = await prisma.teacher.update({
      where: { id: teacher.id },
      data: { phone: rawPhone || null },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        cedula: true,
      },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (err) {
    console.error('Error updating teacher profile:', err);
    return NextResponse.json({ error: 'Error al actualizar el teléfono' }, { status: 500 });
  }
}
