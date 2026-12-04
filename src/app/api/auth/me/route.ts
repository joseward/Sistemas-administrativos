export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import prisma from '@/lib/prisma';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret';

export async function GET(request: NextRequest) {
  const token = request.cookies.get('auth-token')?.value;
  if (!token) {
    return NextResponse.json({ authenticated: false, role: null });
  }

  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(JWT_SECRET));
    const role = (payload.role as string) || null;
    const email = (payload.email as string) || '';

    let firstName = '';
    let lastName = '';

    if (email) {
      const user = await prisma.user.findUnique({
        where: { email },
        select: { firstName: true, lastName: true },
      });
      firstName = user?.firstName || '';
      lastName = user?.lastName || '';

      if (!firstName && role === 'docente') {
        const teacher = await prisma.teacher.findFirst({
          where: { email: { equals: email, mode: 'insensitive' } },
          select: { firstName: true, lastName: true },
        });
        firstName = teacher?.firstName || '';
        lastName = teacher?.lastName || '';
      }
    }

    const fullName = `${firstName} ${lastName}`.trim() || (role === 'admin' ? 'Administrador' : 'Docente');
    const initials =
      firstName && lastName
        ? `${firstName[0]}${lastName[0]}`.toUpperCase()
        : firstName
          ? firstName.slice(0, 2).toUpperCase()
          : role === 'docente'
            ? 'DO'
            : 'AD';

    return NextResponse.json({
      authenticated: true,
      role,
      email,
      firstName,
      lastName,
      fullName,
      initials,
    });
  } catch {
    return NextResponse.json({ authenticated: false, role: null });
  }
}
