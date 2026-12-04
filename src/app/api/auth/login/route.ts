import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { SignJWT } from 'jose';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret';
const encoder = new TextEncoder();

// Limitador de tasa en memoria por IP (Previene ataques de fuerza bruta distribuidos / diccionario)
const ipRateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minuto
const MAX_ATTEMPTS_PER_IP = 15;

function checkIpRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = ipRateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    ipRateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_ATTEMPTS_PER_IP) {
    return false;
  }
  entry.count += 1;
  return true;
}

export async function POST(request: NextRequest) {
  try {
    const clientIp =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      'unknown-ip';

    if (!checkIpRateLimit(clientIp)) {
      return NextResponse.json(
        {
          error:
            'Demasiados intentos de inicio de sesión desde esta conexión. Por favor espera 1 minuto.',
        },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { email, password, role } = body;

    // Validación estricta de tipos y longitudes (previene ataques DoS en bcrypt e inyección de objetos)
    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      typeof role !== 'string' ||
      !email.trim() ||
      !password ||
      !role
    ) {
      return NextResponse.json({ error: 'Faltan campos obligatorios' }, { status: 400 });
    }

    if (email.length > 150 || password.length > 128) {
      return NextResponse.json({ error: 'Credenciales inválidas' }, { status: 400 });
    }

    if (!['admin', 'docente', 'any'].includes(role)) {
      return NextResponse.json({ error: 'Rol de acceso no válido' }, { status: 400 });
    }

    const user = await prisma.user.findFirst({
      where: {
        email: {
          equals: email.trim(),
          mode: 'insensitive',
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'Credenciales incorrectas' }, { status: 401 });
    }

    if (user.role !== role && role !== 'any') {
      return NextResponse.json(
        { error: `Esta cuenta no tiene permisos de ${role}` },
        { status: 403 }
      );
    }

    if (user.status === 'blocked') {
      return NextResponse.json(
        {
          error:
            user.blockReason ||
            'Tu cuenta está bloqueada por seguridad. Contacta a administración.',
        },
        { status: 403 }
      );
    }

    // Si es docente, validar también el estado real de su expediente en la tabla Teacher
    if (user.role === 'docente') {
      const teacherRecord = await prisma.teacher.findFirst({
        where: { email: { equals: user.email, mode: 'insensitive' } },
        select: { contractStatus: true },
      });
      if (teacherRecord) {
        if (teacherRecord.contractStatus === 'inactive') {
          return NextResponse.json(
            { error: 'Tu perfil docente está Inactivo. Contacta a Coordinación Académica.' },
            { status: 403 }
          );
        }
        if (teacherRecord.contractStatus === 'pending') {
          return NextResponse.json(
            { error: 'Tu cuenta docente está Pendiente de activación. Contacta a Coordinación Académica.' },
            { status: 403 }
          );
        }
      }
    }

    if (user.status !== 'active') {
      return NextResponse.json(
        { error: 'Esta cuenta está inactiva. Contacta a un administrador.' },
        { status: 403 }
      );
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      const newAttempts = (user.failedAttempts || 0) + 1;

      if (newAttempts >= 3) {
        await prisma.user.update({
          where: { id: user.id },
          data: {
            status: 'blocked',
            failedAttempts: newAttempts,
            blockReason: 'Superó el límite de 3 intentos fallidos de inicio de sesión.',
          },
        });
        return NextResponse.json(
          {
            error:
              'Cuenta bloqueada por seguridad después de 3 intentos fallidos. Contacta a administración.',
          },
          { status: 403 }
        );
      } else {
        await prisma.user.update({
          where: { id: user.id },
          data: { failedAttempts: newAttempts },
        });
        const remaining = 3 - newAttempts;
        return NextResponse.json(
          { error: `Credenciales incorrectas. Te quedan ${remaining} intento(s).` },
          { status: 401 }
        );
      }
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        lastLogin: new Date(),
        failedAttempts: 0,
      },
    });

    const token = await new SignJWT({
      id: user.id,
      email: user.email,
      role: user.role,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('8h')
      .sign(encoder.encode(JWT_SECRET));

    cookies().set('auth-token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 8,
    });

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName,
      },
    });
  } catch (error) {
    console.error('Error in login API:', error);
    return NextResponse.json(
      { error: 'Error en el servidor al intentar iniciar sesión' },
      { status: 500 }
    );
  }
}
