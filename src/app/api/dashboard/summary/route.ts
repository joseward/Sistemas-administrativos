export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { jwtVerify } from 'jose';
import { parseDocumentReview } from '@/lib/documentReview';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret';

const REQUIRED_DOC_TYPES = [
  'CV',
  'ACTA_NACIMIENTO',
  'INE',
  'COMPROBANTE_DOMICILIO',
  'CONSTANCIA_FISCAL',
  'CURP',
  'TITULO',
  'CEDULA',
  'REGISTRO_PROFESIONAL',
  'INFO_BANCO',
];

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get('auth-token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }
    try {
      const { payload } = await jwtVerify(token, new TextEncoder().encode(JWT_SECRET));
      if (payload.role !== 'admin') {
        return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ error: 'Sesión inválida' }, { status: 401 });
    }

    const [
      teachers,
      groups,
      careers,
      templates,
      assignments,
      availabilities,
      contracts,
    ] = await Promise.all([
      prisma.teacher.findMany({
        include: {
          documents: true,
          createdByUser: { select: { firstName: true, lastName: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.group.findMany({
        include: { career: true },
        orderBy: { name: 'asc' },
      }),
      prisma.career.findMany({ orderBy: { name: 'asc' } }),
      prisma.groupTemplate.findMany({
        include: {
          subjects: { include: { subject: true } },
          group: { include: { career: true } },
          createdBy: { select: { firstName: true, lastName: true, email: true } },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.teacherSubjectGroup.findMany({
        where: { isAvailable: false },
        include: {
          teacher: { select: { id: true, firstName: true, lastName: true } },
          subject: { select: { id: true, name: true } },
          group: { include: { career: true } },
          createdBy: { select: { firstName: true, lastName: true, email: true } },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.teacherAvailability.findMany({
        where: { isAvailable: true },
        select: { teacherId: true },
      }),
      prisma.contract.findMany({
        orderBy: { updatedAt: 'desc' },
      }),
    ]);

    const activeTeachers = teachers.filter(t => t.contractStatus !== 'inactive');
    const availTeacherIds = new Set(availabilities.map(a => a.teacherId));

    // 1. Docentes sin disponibilidad
    const missingAvailabilityCount = activeTeachers.filter(t => !availTeacherIds.has(t.id)).length;

    // 2. Documentos para corrección y expedientes incompletos
    let rejectedDocsCount = 0;
    let incompleteDocsTeachers = 0;
    activeTeachers.forEach(t => {
      const types = new Set(t.documents.map(d => d.type));
      const delivered = REQUIRED_DOC_TYPES.filter(k => types.has(k)).length;
      if (delivered < REQUIRED_DOC_TYPES.length) incompleteDocsTeachers++;
      t.documents.forEach(d => {
        if (parseDocumentReview(d.description).status === 'rejected') {
          rejectedDocsCount++;
        }
      });
    });

    // 3. Deduplicar plantillas por (groupId, modulo) y calcular cobertura global + por carrera
    const dedupTplMap = new Map<string, (typeof templates)[number]>();
    templates.forEach(tpl => {
      const key = `${tpl.groupId}_M${tpl.modulo || 1}`;
      const existing = dedupTplMap.get(key);
      if (!existing || tpl.subjects.length > existing.subjects.length) {
        dedupTplMap.set(key, tpl);
      }
    });

    const assignedKeySet = new Set<string>();
    const assignedGroupSubjSet = new Set<string>();
    assignments.forEach(a => {
      if (a.teacherId && a.subjectId && a.groupId) {
        assignedKeySet.add(`${a.groupId}_${a.modulo || 1}_${a.subjectId}`);
        assignedGroupSubjSet.add(`${a.groupId}_${a.subjectId}`);
      }
    });

    let totalSubjects = 0;
    let assignedSubjects = 0;

    // Agrupar avance por carrera
    const careerStatsMap = new Map<
      string,
      { careerId: string; careerName: string; groupIds: Set<string>; total: number; covered: number }
    >();

    careers.forEach(c => {
      careerStatsMap.set(c.id, {
        careerId: c.id,
        careerName: c.name,
        groupIds: new Set<string>(),
        total: 0,
        covered: 0,
      });
    });

    groups.forEach(g => {
      const cId = g.careerId || 'sin-carrera';
      const cName = g.career?.name || 'Sin carrera';
      if (!careerStatsMap.has(cId)) {
        careerStatsMap.set(cId, {
          careerId: cId,
          careerName: cName,
          groupIds: new Set<string>(),
          total: 0,
          covered: 0,
        });
      }
      careerStatsMap.get(cId)!.groupIds.add(g.id);
    });

    const seenSlots = new Set<string>();
    dedupTplMap.forEach(tpl => {
      const grp = tpl.group;
      const cId = grp?.careerId || 'sin-carrera';
      const cName = grp?.career?.name || 'Sin carrera';
      if (!careerStatsMap.has(cId)) {
        careerStatsMap.set(cId, {
          careerId: cId,
          careerName: cName,
          groupIds: new Set<string>(),
          total: 0,
          covered: 0,
        });
      }
      const stat = careerStatsMap.get(cId)!;
      stat.groupIds.add(tpl.groupId);

      tpl.subjects.forEach(ts => {
        const slotKey = `${tpl.groupId}_${ts.subjectId}`;
        if (seenSlots.has(slotKey)) return;
        seenSlots.add(slotKey);

        totalSubjects++;
        stat.total++;

        const isCovered =
          assignedKeySet.has(`${tpl.groupId}_${tpl.modulo || 1}_${ts.subjectId}`) ||
          assignedGroupSubjSet.has(slotKey);
        if (isCovered) {
          assignedSubjects++;
          stat.covered++;
        }
      });
    });

    const pendingSubjectsCount = Math.max(0, totalSubjects - assignedSubjects);

    // 4. Horarios en borrador sin enviar
    const teachersWithAssignedIds = new Set(
      assignments.filter(a => a.teacherId).map(a => a.teacherId as string)
    );
    const draftSchedulesCount = activeTeachers.filter(
      t => teachersWithAssignedIds.has(t.id) && !t.schedulesPublishedAt
    ).length;

    // 5. Contratos pendientes de firma (de maestros que tienen clases asignadas)
    const signedByTeacher = new Set(
      contracts.filter(c => c.isSigned).map(c => c.teacherId)
    );
    const pendingSignaturesCount = activeTeachers.filter(
      t => teachersWithAssignedIds.has(t.id) && !signedByTeacher.has(t.id)
    ).length;

    // 6. Tabla de avance por carrera
    const careerProgress = Array.from(careerStatsMap.values())
      .filter(c => c.groupIds.size > 0 || c.total > 0)
      .map(c => ({
        careerId: c.careerId,
        careerName: c.careerName,
        groupsCount: c.groupIds.size,
        totalSubjects: c.total,
        coveredSubjects: c.covered,
        percent: c.total > 0 ? Math.round((c.covered / c.total) * 100) : 0,
      }))
      .sort((a, b) => a.careerName.localeCompare(b.careerName, 'es'));

    // 7. Actividad reciente (últimos 8 movimientos reales en BD)
    const formatActor = (u?: { firstName: string | null; lastName: string | null; email: string } | null) => {
      if (!u) return 'Coordinación';
      const full = `${u.firstName || ''} ${u.lastName || ''}`.trim();
      return full || u.email.split('@')[0];
    };

    const activityItems: Array<{
      id: string;
      actor: string;
      action: string;
      target: string;
      timestamp: string;
      href: string;
    }> = [];

    assignments
      .filter(a => a.teacherId && a.subject && a.teacher)
      .slice(0, 6)
      .forEach(a => {
        activityItems.push({
          id: `asg-${a.id}`,
          actor: formatActor(a.createdBy),
          action: 'asignó',
          target: `${a.subject?.name} (${a.group?.name || 'Grupo'}) a ${a.teacher?.firstName} ${a.teacher?.lastName}`,
          timestamp: a.updatedAt.toISOString(),
          href: '/horarios',
        });
      });

    teachers.slice(0, 4).forEach(t => {
      activityItems.push({
        id: `t-${t.id}`,
        actor: formatActor(t.createdByUser),
        action: 'registró al docente',
        target: `${t.firstName} ${t.lastName}`,
        timestamp: t.createdAt.toISOString(),
        href: '/maestros',
      });
    });

    const recentActivity = activityItems
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 8);

    return NextResponse.json({
      success: true,
      data: {
        totals: {
          activeTeachers: activeTeachers.length,
          totalGroups: groups.length,
          totalSubjects,
          assignedSubjects,
          coveragePercent:
            totalSubjects > 0 ? Math.round((assignedSubjects / totalSubjects) * 100) : 0,
        },
        pending: {
          unassignedSubjects: pendingSubjectsCount,
          missingAvailability: missingAvailabilityCount,
          incompleteDocsTeachers,
          rejectedDocs: rejectedDocsCount,
          pendingSignatures: pendingSignaturesCount,
          draftSchedules: draftSchedulesCount,
        },
        careerProgress,
        recentActivity,
      },
    });
  } catch (error) {
    console.error('Error building dashboard summary:', error);
    return NextResponse.json(
      { success: false, error: 'Error al cargar resumen administrativo' },
      { status: 500 }
    );
  }
}
