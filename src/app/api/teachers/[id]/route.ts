export const dynamic = 'force-dynamic';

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
    return payload.role === 'admin' ? payload : null;
  } catch {
    return null;
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const admin = await requireAdmin(request);
    if (!admin) {
      return NextResponse.json(
        { success: false, error: 'Acceso denegado: Se requieren permisos de administrador' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const firstName = typeof body.firstName === 'string' ? body.firstName.trim() : undefined;
    const lastName = typeof body.lastName === 'string' ? body.lastName.trim() : undefined;
    const email = typeof body.email === 'string' ? body.email.trim() : undefined;
    const phone = typeof body.phone === 'string' && body.phone.trim() ? body.phone.trim() : null;
    const cedula = typeof body.cedula === 'string' && body.cedula.trim() ? body.cedula.trim() : null;
    const contractStatus = ['active', 'inactive', 'pending'].includes(body.contractStatus)
      ? body.contractStatus
      : undefined;

    const teacher = await prisma.teacher.findUnique({ where: { id: params.id } });
    if (!teacher) {
      return NextResponse.json({ success: false, error: 'Maestro no encontrado' }, { status: 404 });
    }

    // Comprobar si el email cambia y si está ocupado (insensible a mayúsculas)
    if (email && email.toLowerCase() !== teacher.email.toLowerCase()) {
      const existingTeacher = await prisma.teacher.findFirst({
        where: {
          email: { equals: email, mode: 'insensitive' },
          id: { not: params.id },
        },
      });
      if (existingTeacher) {
        return NextResponse.json({ success: false, error: 'El email ya está en uso por otro docente' }, { status: 400 });
      }
    }

    const finalStatus = contractStatus || teacher.contractStatus || 'active';
    const syncedUserStatus = finalStatus === 'active' ? 'active' : 'inactive';

    const updatedTeacher = await prisma.$transaction(async (tx) => {
      // 1. Actualizar maestro
      const updated = await tx.teacher.update({
        where: { id: params.id },
        data: {
          firstName: firstName ?? teacher.firstName,
          lastName: lastName ?? teacher.lastName,
          email: email ?? teacher.email,
          phone,
          cedula,
          specialization: null,
          contractStatus: finalStatus,
        },
      });

      // 2. Sincronizar cuenta de usuario (insensible a mayúsculas)
      const user = await tx.user.findFirst({
        where: { email: { equals: teacher.email, mode: 'insensitive' } },
      });

      if (user) {
        await tx.user.update({
          where: { id: user.id },
          data: {
            email: email || user.email,
            firstName: firstName || user.firstName,
            lastName: lastName || user.lastName,
            status: syncedUserStatus,
            ...(syncedUserStatus === 'active' ? { failedAttempts: 0, blockReason: null } : {}),
          },
        });
      } else {
        const hashedPassword = await bcrypt.hash('docente123', 10);
        await tx.user.create({
          data: {
            email: email || teacher.email,
            password: hashedPassword,
            role: 'docente',
            firstName: firstName || teacher.firstName,
            lastName: lastName || teacher.lastName,
            status: syncedUserStatus,
          },
        });
      }

      return updated;
    });

    return NextResponse.json({ success: true, data: updatedTeacher });
  } catch (error: any) {
    console.error('Error updating teacher:', error);
    if (error?.code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'El correo o la cédula ya pertenecen a otro docente.' },
        { status: 400 }
      );
    }
    return NextResponse.json({ success: false, error: 'Error al actualizar maestro' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const admin = await requireAdmin(request);
    if (!admin) {
      return NextResponse.json(
        { success: false, error: 'Acceso denegado: Se requieren permisos de administrador' },
        { status: 403 }
      );
    }

    const teacher = await prisma.teacher.findUnique({ where: { id: params.id } });
    if (!teacher) {
      return NextResponse.json({ success: false, error: 'Maestro no encontrado' }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      const user = await tx.user.findFirst({
        where: { email: { equals: teacher.email, mode: 'insensitive' } },
      });
      if (user) {
        await tx.user.delete({ where: { id: user.id } });
      }

      await tx.teacher.delete({ where: { id: params.id } });
    });

    return NextResponse.json({ success: true, message: 'Eliminado correctamente' });
  } catch (error) {
    console.error('Error deleting teacher:', error);
    return NextResponse.json({ success: false, error: 'Error al eliminar' }, { status: 500 });
  }
}
