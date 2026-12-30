import React from 'react';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import prisma from '@/lib/prisma';
import { ChevronLeft, Info, AlertCircle } from 'lucide-react';
import { TeacherAssignedScheduleView } from '@/components/portal-docente/TeacherAssignedScheduleView';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret';

export default async function TeacherHorarioPage() {
  const token = cookies().get('auth-token')?.value;
  let teacher: any = null;

  if (token) {
    try {
      const { payload } = await jwtVerify(token, new TextEncoder().encode(JWT_SECRET));
      const email = payload.email as string;

      teacher = await prisma.teacher.findFirst({
        where: { email: { equals: email, mode: 'insensitive' } },
        include: {
          assignments: {
            where: {
              scheduleDay: { gte: 0 },
              isAvailable: false,
            },
            include: {
              subject: true,
              group: {
                include: { career: true },
              },
            },
          },
        },
      });
    } catch (err) {
      console.warn('Invalid token in portal-docente:', err);
    }
  }

  let activeYear = '2026-2027';
  let activeCuatri = 1;

  if (teacher && teacher.assignments && teacher.assignments.length > 0) {
    // Buscar el ciclo más reciente para mostrar en el encabezado, conservando todas las clases activas asignadas al docente
    const sorted = [...teacher.assignments].sort((a, b) => {
      if ((a.academicYear || '') > (b.academicYear || '')) return -1;
      if ((a.academicYear || '') < (b.academicYear || '')) return 1;
      return (b.cuatrimestre || 1) - (a.cuatrimestre || 1);
    });

    activeYear = sorted[0].academicYear || '2026-2027';
    activeCuatri = sorted[0].cuatrimestre || 1;
  }

  if (!teacher) {
    let payloadEmail = 'desconocido';
    if (token) {
      try {
        const { payload } = await jwtVerify(token, new TextEncoder().encode(JWT_SECRET));
        payloadEmail = payload.email as string;
      } catch (e) {}
    }

    return (
      <div className="min-h-[70vh] flex items-center justify-center p-4">
        <div className="bg-white p-7 rounded-[6px] text-center max-w-md w-full border border-[#e2e0da]">
          <AlertCircle className="w-7 h-7 text-[#b45309] mx-auto mb-3" />
          <h2 className="text-[18px] font-semibold text-[#181b20] mb-2">Perfil no encontrado</h2>
          <p className="text-[13px] text-[#5b6270] mb-5">
            No se encontró un expediente docente para <strong>{payloadEmail}</strong>. Verifica con Coordinación Académica que tu correo esté registrado.
          </p>
          <a href="/api/auth/logout">
            <button className="bg-[#061266] text-white px-4 py-2 rounded-[5px] text-[13px] font-medium hover:bg-[#0b1d8c] w-full transition-colors cursor-pointer">
              Cerrar sesión
            </button>
          </a>
        </div>
      </div>
    );
  }

  if (teacher.contractStatus !== 'active') {
    const isPending = teacher.contractStatus === 'pending';
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-4">
        <div className="bg-white p-7 rounded-[6px] text-center max-w-md w-full border border-[#e2e0da]">
          <AlertCircle className="w-7 h-7 text-[#b91c1c] mx-auto mb-3" />
          <h2 className="text-[18px] font-semibold text-[#181b20] mb-2">
            {isPending ? 'Cuenta pendiente de activación' : 'Cuenta docente inactiva'}
          </h2>
          <p className="text-[13px] text-[#5b6270] mb-5">
            {isPending
              ? 'Tu perfil docente se encuentra pendiente de activación por Coordinación Académica.'
              : 'Tu acceso al Portal del Docente está desactivado actualmente. Contacta a Coordinación Académica.'}
          </p>
          <a href="/api/auth/logout">
            <button className="bg-[#061266] text-white px-4 py-2 rounded-[5px] text-[13px] font-medium hover:bg-[#0b1d8c] w-full transition-colors cursor-pointer">
              Cerrar sesión
            </button>
          </a>
        </div>
      </div>
    );
  }

  const isPublished = Boolean(teacher.schedulesPublishedAt);
  const hasAssignedClasses = isPublished && teacher.assignments && teacher.assignments.length > 0;
  const formattedPublishedAt = teacher.schedulesPublishedAt
    ? new Date(teacher.schedulesPublishedAt).toLocaleDateString('es-MX', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  return (
    <div className="max-w-[980px] mx-auto px-4 sm:px-6 py-6 print:p-0 print:m-0 print:max-w-none print:bg-white">
      <div className="mb-4 print:hidden">
        <Link
          href="/portal-docente"
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#061266] hover:underline"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Volver al inicio
        </Link>
      </div>

      <div className="mb-5 pb-4 border-b border-[#e2e0da] print:hidden flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold text-[#181b20] tracking-[-0.015em]">
            Mi horario asignado
          </h1>
          <p className="text-[13px] text-[#5b6270] mt-0.5">
            Materias, grupos, días, horarios y aulas asignados por Coordinación Académica.
          </p>
        </div>
        {hasAssignedClasses && formattedPublishedAt && (
          <div className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#166534]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#166534]" />
            <span>Horario oficial · Publicado el {formattedPublishedAt}</span>
          </div>
        )}
      </div>

      {!hasAssignedClasses ? (
        <div className="bg-white rounded-[6px] border border-[#e2e0da] p-10 text-center max-w-xl mx-auto mt-6">
          <Info className="w-7 h-7 text-[#5b6270] mx-auto mb-3" />
          <h2 className="text-[16px] font-semibold text-[#181b20] mb-1.5">
            Horario en preparación
          </h2>
          <p className="text-[13px] text-[#5b6270]">
            Coordinación Académica aún está validando tus materias para este ciclo escolar. En cuanto tu horario oficial sea publicado, aparecerá aquí automáticamente.
          </p>
        </div>
      ) : (
        <TeacherAssignedScheduleView
          teacherName={`${teacher.firstName} ${teacher.lastName}`}
          academicYear={activeYear}
          cuatrimestre={activeCuatri}
          assignments={teacher.assignments}
        />
      )}
    </div>
  );
}
