export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { jwtVerify } from 'jose';
import { ensureContractForTeacher } from '@/lib/contracts';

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

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin(request);
    if (!admin) {
      return NextResponse.json(
        { success: false, error: 'Acceso denegado: Se requieren permisos de administrador' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { teacherId, teacherIds, action = 'publish' } = body;

    // Acción para regresar un docente a borrador ("En preparación" en su portal)
    if (action === 'unpublish') {
      const idsToUnpublish: string[] = Array.isArray(teacherIds)
        ? teacherIds
        : teacherId
          ? [teacherId]
          : [];

      if (idsToUnpublish.length === 0) {
        return NextResponse.json(
          { success: false, error: 'Selecciona al menos un docente para ocultar su horario.' },
          { status: 400 }
        );
      }

      await prisma.teacher.updateMany({
        where: { id: { in: idsToUnpublish } },
        data: { schedulesPublishedAt: null },
      });

      return NextResponse.json({
        success: true,
        unpublishedCount: idsToUnpublish.length,
        message: 'Horario regresado a estado "En preparación".',
      });
    }

    // Acción principal: Publicar y enviar horarios oficiales al Portal Docente
    let targetIds: string[] = [];

    if (Array.isArray(teacherIds) && teacherIds.length > 0) {
      targetIds = teacherIds;
    } else if (teacherId) {
      targetIds = [teacherId];
    } else {
      // Si no se pasan IDs explícitos, publicar solo a los docentes que realmente tengan clases asignadas
      const assignedGroups = await prisma.teacherSubjectGroup.findMany({
        where: {
          teacherId: { not: null },
          isAvailable: false,
          scheduleDay: { gte: 0 },
        },
        select: { teacherId: true },
      });
      targetIds = Array.from(
        new Set(assignedGroups.map(a => a.teacherId).filter(Boolean) as string[])
      );
    }

    if (targetIds.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'No hay maestros con clases asignadas para enviar horarios.',
        },
        { status: 400 }
      );
    }

    // Verificar cuáles de los docentes solicitados realmente tienen al menos 1 clase asignada válida
    const validAssignments = await prisma.teacherSubjectGroup.findMany({
      where: {
        teacherId: { in: targetIds },
        isAvailable: false,
        scheduleDay: { gte: 0 },
      },
      select: { teacherId: true },
    });

    const teachersWithClasses = Array.from(
      new Set(validAssignments.map(a => a.teacherId).filter(Boolean) as string[])
    );

    if (teachersWithClasses.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'Los docentes seleccionados aún no tienen materias con día y horario asignado.',
        },
        { status: 400 }
      );
    }

    const publishedAt = new Date();

    await prisma.teacher.updateMany({
      where: { id: { in: teachersWithClasses } },
      data: { schedulesPublishedAt: publishedAt },
    });

    // Asegurar contratos (Anexo I) para cada maestro publicado
    const activeYear = await prisma.academicYear.findFirst({
      where: { isActive: true },
      orderBy: { value: 'desc' },
    });
    const yearValue = activeYear ? activeYear.value : '2026-2027';

    for (const tId of teachersWithClasses) {
      await ensureContractForTeacher(tId, yearValue);
    }

    return NextResponse.json({
      success: true,
      publishedCount: teachersWithClasses.length,
      publishedTeacherIds: teachersWithClasses,
      publishedAt: publishedAt.toISOString(),
    });
  } catch (error) {
    console.error('Error publishing schedules:', error);
    return NextResponse.json(
      { success: false, error: 'Error al publicar los horarios' },
      { status: 500 }
    );
  }
}
