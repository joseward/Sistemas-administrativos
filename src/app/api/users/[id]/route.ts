import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';



export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = params.id;
    const body = await request.json();
    const { email, password, role, firstName, lastName, status } = body;

    const dataToUpdate: any = {};
    if (email) dataToUpdate.email = email;
    if (role) dataToUpdate.role = role;
    if (firstName !== undefined) dataToUpdate.firstName = firstName;
    if (lastName !== undefined) dataToUpdate.lastName = lastName;
    if (status) dataToUpdate.status = status;

    if (password) {
      dataToUpdate.password = await bcrypt.hash(password, 10);
    }

    const existingUser = await prisma.user.findUnique({ where: { id } });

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
    if (existingUser && (existingUser.role === 'docente' || updatedUser.role === 'docente')) {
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
    const id = params.id;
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
