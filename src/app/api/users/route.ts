import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { jwtVerify } from 'jose';
import { cookies } from 'next/headers';



export async function GET() {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        role: true,
        firstName: true,
        lastName: true,
        status: true,
        blockReason: true,
        createdAt: true,
        lastLogin: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json(users);
  } catch (error) {
    console.error('Error fetching users:', error);
    return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const token = cookies().get('auth-token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }
    
    const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret';
    const { payload } = await jwtVerify(token, new TextEncoder().encode(JWT_SECRET));
    
    if (payload.role !== 'admin') {
      return NextResponse.json({ error: 'No tienes permisos de administrador para crear usuarios' }, { status: 403 });
    }

    const body = await request.json();
    const { email, password, role, firstName, lastName, status } = body;

    if (!email || !password || !role) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json({ error: 'User already exists' }, { status: 400 });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        role,
        firstName,
        lastName,
        status: status || 'active',
      },
      select: {
        id: true,
        email: true,
        role: true,
        firstName: true,
        lastName: true,
        status: true,
      },
    });

    // Si el usuario creado tiene rol 'docente', sincronizar su ficha en Teacher automáticamente
    if (role === 'docente') {
      try {
        const existingTeacher = await prisma.teacher.findFirst({
          where: { email: { equals: email.trim(), mode: 'insensitive' } },
        });
        if (!existingTeacher) {
          let school = await prisma.school.findFirst();
          if (!school) {
            school = await prisma.school.create({
              data: { name: 'Universidad Aztlán' },
            });
          }
          await prisma.teacher.create({
            data: {
              schoolId: school.id,
              firstName: firstName || email.split('@')[0],
              lastName: lastName || '',
              email: email.trim(),
              contractStatus: (status || 'active') === 'active' ? 'active' : 'inactive',
              createdByUserId: payload.id as string,
            },
          });
        }
      } catch (syncErr) {
        console.warn('Error syncing teacher on user creation:', syncErr);
      }
    }

    return NextResponse.json(newUser, { status: 201 });
  } catch (error) {
    console.error('Error creating user:', error);
    return NextResponse.json({ error: 'Failed to create user' }, { status: 500 });
  }
}
