import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { jwtVerify } from 'jose';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret';

async function requireAdmin(request: NextRequest) {
  const token = request.cookies.get('auth-token')?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(JWT_SECRET));
    if (payload.role !== 'admin') return null;
    return payload;
  } catch {
    return null;
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const adminPayload = await requireAdmin(request);
    if (!adminPayload) {
      return NextResponse.json(
        { error: 'Acceso denegado: Se requieren permisos de administrador' },
        { status: 403 }
      );
    }

    const id = params.id;
    const body = await request.json();
    const { email, password, role, firstName, lastName, status } = body;

    const dataToUpdate: any = {};
    if (typeof email === 'string' && email.trim()) {
      dataToUpdate.email = email.trim().slice(0, 150);
    }
    if (role && ['admin', 'docente'].includes(role)) {
      dataToUpdate.role = role;
    }
    if (firstName !== undefined) {
      dataToUpdate.firstName = String(firstName || '').slice(0, 80);
    }
    if (lastName !== undefined) {
      dataToUpdate.lastName = String(lastName || '').slice(0, 80);
    }
    if (status && ['active', 'inactive', 'blocked'].includes(status)) {
      dataToUpdate.status = status;
    }

    if (typeof password === 'string' && password.length > 0) {
      if (password.length > 128) {
        return NextResponse.json({ error: 'Contraseña demasiado larga' }, { status: 400 });
      }
      dataToUpdate.password = await bcrypt.hash(password, 10);
    }

    const existingUser = await prisma.user.findUnique({ where: { id } });
    if (!existingUser) {
      return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
    }

    const updatedUser = await prisma.user.update({
      where: { id },
      data: dataToUpdate,
      select: {
        id: true,
        email: true,
        role: true,
        firstName: true,
        lastName: true,
        status: true,
      },
    });

    // Sincronizar cambios con la tabla Teacher si el usuario es docente
    if (existingUser.role === 'docente' || updatedUser.role === 'docente') {
      try {
        const teacher = await prisma.teacher.findFirst({
          where: { email: { equals: existingUser.email, mode: 'insensitive' } },
        });
        if (teacher) {
          await prisma.teacher.update({
            where: { id: teacher.id },
            data: {
              email: updatedUser.email,
              firstName: updatedUser.firstName || teacher.firstName,
              lastName: updatedUser.lastName ?? teacher.lastName,
              contractStatus: updatedUser.status === 'active' ? 'active' : 'inactive',
            },
          });
        }
      } catch (syncErr) {
        console.warn('Error syncing teacher on user PUT:', syncErr);
      }
    }

    return NextResponse.json(updatedUser);
  } catch (error) {
    console.error('Error updating user:', error);
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const adminPayload = await requireAdmin(request);
    if (!adminPayload) {
      return NextResponse.json(
        { error: 'Acceso denegado: Se requieren permisos de administrador' },
        { status: 403 }
      );
    }

    const id = params.id;

    // Prevenir que el administrador elimine accidentalmente su propia sesión activa
    if (adminPayload.id === id) {
      return NextResponse.json(
        { error: 'Por seguridad, no puedes eliminar tu propia cuenta activa.' },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findUnique({ where: { id } });

    await prisma.user.delete({
      where: { id },
    });

    if (existingUser && existingUser.role === 'docente') {
      try {
        const teacher = await prisma.teacher.findFirst({
          where: { email: { equals: existingUser.email, mode: 'insensitive' } },
        });
        if (teacher) {
          await prisma.teacher.delete({ where: { id: teacher.id } });
        }
      } catch (syncErr) {
        console.warn('Error deleting teacher on user DELETE:', syncErr);
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting user:', error);
    return NextResponse.json({ error: 'Failed to delete user' }, { status: 500 });
  }
}
