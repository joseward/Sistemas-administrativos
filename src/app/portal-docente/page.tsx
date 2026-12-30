import React from 'react';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import prisma from '@/lib/prisma';
import { TeacherScheduleEditor } from '@/components/portal-docente/TeacherScheduleEditor';
import { TeacherDocumentUpload } from '@/components/portal-docente/TeacherDocumentUpload';
import { TeacherOwnProfileCard } from '@/components/portal-docente/TeacherOwnProfileCard';
import { parseDocumentReview } from '@/lib/documentReview';
import {
  Calendar,
  Clock,
  FileText,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  BookOpen,
  UserCheck,
  MapPin,
} from 'lucide-react';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret';
const DAY_NAMES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

function getNextUpcomingClass(assignments: any[]) {
  if (!assignments || assignments.length === 0) return null;

  const now = new Date();
  // Convertir JS getDay (0=Dom..6=Sáb) a sistema escolar (0=Lun..6=Dom)
  const todayIdx = (now.getDay() + 6) % 7;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const toMinutes = (t?: string | null) => {
    if (!t || !t.includes(':')) return 0;
    const [h, m] = t.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };

  let best: any = null;
  let bestDelta = Infinity;

  for (const a of assignments) {
    const day = typeof a.scheduleDay === 'number' ? a.scheduleDay : 0;
    const startMin = toMinutes(a.startTime);
    let dayDiff = (day - todayIdx + 7) % 7;
    let delta = dayDiff * 1440 + (startMin - nowMinutes);
    if (delta < -30) {
      delta += 7 * 1440;
    }
    if (delta < bestDelta) {
      bestDelta = delta;
      best = a;
    }
  }

  return best;
}

export default async function PortalDocentePage({
  searchParams,
}: {
  searchParams: { tab?: string };
}) {
  const token = cookies().get('auth-token')?.value;
  let teacherId: string | null = null;
  let teacherStatus: string = 'active';
  let teacherName = 'Docente';
  let teacherLastName = '';
  let teacherEmail = '';
  let teacherPhone = '';
  let teacherCedula = '';
  let availabilityCount = 0;
  let documentsCount = 0;
  let rejectedDocsCount = 0;
  let assignedClassesCount = 0;
  let isSchedulePublished = false;
  let publishedAssignments: any[] = [];

  if (token) {
    try {
      const { payload } = await jwtVerify(token, new TextEncoder().encode(JWT_SECRET));
      const email = payload.email as string;

      const teacher = await prisma.teacher.findFirst({
        where: { email: { equals: email, mode: 'insensitive' } },
        include: {
          availability: { where: { isAvailable: true } },
          documents: true,
          assignments: {
            where: { scheduleDay: { gte: 0 }, isAvailable: false },
            include: {
              subject: true,
              group: true,
            },
          },
        },
      });

      if (teacher) {
        teacherId = teacher.id;
        teacherStatus = teacher.contractStatus || 'active';
        teacherName = teacher.firstName;
        teacherLastName = teacher.lastName || '';
        teacherEmail = teacher.email || '';
        teacherPhone = teacher.phone || '';
        teacherCedula = teacher.cedula || '';
        availabilityCount = teacher.availability?.length || 0;
        const uniqueDocTypes = new Set((teacher.documents || []).map(d => d.type));
        documentsCount = uniqueDocTypes.size;
        rejectedDocsCount = (teacher.documents || []).filter(
          d => parseDocumentReview(d.description).status === 'rejected'
        ).length;
        isSchedulePublished = Boolean(teacher.schedulesPublishedAt);
        publishedAssignments = isSchedulePublished ? teacher.assignments || [] : [];
        assignedClassesCount = publishedAssignments.length;
      }
    } catch (err) {
      console.warn('Invalid token in portal-docente:', err);
    }
  }

  if (!teacherId) {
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

  if (teacherStatus !== 'active') {
    const isPending = teacherStatus === 'pending';
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-4">
        <div className="bg-white p-7 rounded-[6px] text-center max-w-md w-full border border-[#e2e0da]">
          <AlertCircle className="w-7 h-7 text-[#b91c1c] mx-auto mb-3" />
          <h2 className="text-[18px] font-semibold text-[#181b20] mb-2">
            {isPending ? 'Cuenta pendiente de activación' : 'Cuenta docente inactiva'}
          </h2>
          <p className="text-[13px] text-[#5b6270] mb-5">
            {isPending
              ? 'Tu perfil docente está pendiente de activación por Coordinación Académica.'
              : 'Tu acceso al Portal del Docente se encuentra desactivado actualmente. Contacta a Coordinación Académica.'}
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

  const tab = searchParams.tab || 'dashboard';
  const nextClass = isSchedulePublished ? getNextUpcomingClass(publishedAssignments) : null;
  const missingDocsCount = Math.max(0, 10 - documentsCount);

  const pendingItems: Array<{ label: string; detail: string; href: string; tone: 'warn' | 'danger' }> = [];
  if (availabilityCount === 0) {
    pendingItems.push({
      label: 'Disponibilidad horaria sin enviar',
      detail: 'Registra tus días y horas libres',
      href: '/portal-docente?tab=disponibilidad',
      tone: 'warn',
    });
  }
  if (rejectedDocsCount > 0) {
    pendingItems.push({
      label: `${rejectedDocsCount} documento${rejectedDocsCount === 1 ? '' : 's'} requiere${rejectedDocsCount === 1 ? '' : 'n'} corrección`,
      detail: 'Revisa las observaciones de Coordinación',
      href: '/portal-docente?tab=documentos',
      tone: 'danger',
    });
  }
  if (missingDocsCount > 0) {
    pendingItems.push({
      label: `Faltan ${missingDocsCount} de 10 documentos en tu expediente`,
      detail: 'Sube tus archivos en formato PDF o Word',
      href: '/portal-docente?tab=documentos',
      tone: 'warn',
    });
  }

  return (
    <div className="max-w-[780px] mx-auto px-4 sm:px-6 py-6">
      {tab !== 'dashboard' && (
        <div className="mb-4 print:hidden">
          <Link
            href="/portal-docente"
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#061266] hover:underline"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Volver al inicio
          </Link>
        </div>
      )}

      {/* VISTA: INICIO DEL PORTAL DOCENTE (MOBILE-FIRST) */}
      {tab === 'dashboard' && (
        <div className="space-y-5">
          {/* Saludo formal */}
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#e2e0da]">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#7c8290]">
                Portal docente · Universidad Aztlán
              </p>
              <h1 className="text-[22px] sm:text-[24px] font-semibold text-[#181b20] tracking-[-0.015em] mt-0.5 capitalize">
                Prof. {teacherName} {teacherLastName}
              </h1>
            </div>
            <Link
              href="/manual?role=docente"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] bg-white hover:bg-[#f8f7f4] text-[#181b20] border border-[#cfccc4] text-[12px] font-medium transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#061266]" />
              Guía de uso
            </Link>
          </div>

          {/* Bloque: Próxima clase */}
          <section className="bg-white rounded-[6px] border border-[#e2e0da] p-4">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#5b6270]">
                Próxima clase
              </h2>
              {isSchedulePublished && assignedClassesCount > 0 && (
                <Link
                  href="/portal-docente/horarios"
                  className="text-[12px] font-medium text-[#061266] hover:underline"
                >
                  Ver horario completo →
                </Link>
              )}
            </div>

            {nextClass ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-[15px] font-semibold text-[#181b20]">
                    {nextClass.subject?.name || 'Clase asignada'}
                  </p>
                  <p className="text-[12px] text-[#5b6270] mt-0.5">
                    Grupo {nextClass.group?.name || '—'} · Módulo {nextClass.modulo || 1}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[12px] text-[#181b20] tabular-nums">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#f8f7f4] border border-[#e2e0da] font-medium">
                    <Clock className="w-3.5 h-3.5 text-[#061266]" />
                    {DAY_NAMES[nextClass.scheduleDay] || 'Día'} · {nextClass.startTime}–{nextClass.endTime}
                  </span>
                  {nextClass.classroom && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] bg-[#f8f7f4] border border-[#e2e0da] font-medium">
                      <MapPin className="w-3.5 h-3.5 text-[#5b6270]" />
                      Aula {nextClass.classroom}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-[13px] text-[#5b6270]">
                {isSchedulePublished
                  ? 'No tienes clases asignadas registradas para este periodo.'
                  : 'Tu horario oficial aún está en preparación por Coordinación Académica.'}
              </p>
            )}
          </section>

          {/* Bloque: Pendientes (solo si hay algo pendiente) */}
          {pendingItems.length > 0 && (
            <section className="bg-white rounded-[6px] border border-[#e2e0da] overflow-hidden">
              <div className="px-4 py-2.5 bg-[#f8f7f4] border-b border-[#eceae4]">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#5b6270]">
                  Pendientes ({pendingItems.length})
                </h2>
              </div>
              <div className="divide-y divide-[#eceae4]">
                {pendingItems.map((item, idx) => (
                  <Link
                    key={idx}
                    href={item.href}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#f8f7f4] transition-colors"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${
                          item.tone === 'danger' ? 'bg-[#b91c1c]' : 'bg-[#b45309]'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-[#181b20]">{item.label}</p>
                        <p className="text-[12px] text-[#5b6270]">{item.detail}</p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#9d9a90] shrink-0" />
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Lista de navegación limpia */}
          <section className="bg-white rounded-[6px] border border-[#e2e0da] overflow-hidden">
            <div className="px-4 py-2.5 bg-[#f8f7f4] border-b border-[#eceae4]">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#5b6270]">
                Trámites y consultas
              </h2>
            </div>

            <div className="divide-y divide-[#eceae4]">
              <Link
                href="/portal-docente?tab=disponibilidad"
                className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[#f8f7f4] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Clock className="w-4 h-4 text-[#061266] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium text-[#181b20]">Disponibilidad horaria</p>
                    <p className="text-[12px] text-[#5b6270] truncate">
                      Días y horarios libres para asignación de clases
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1.5 text-[12px] font-medium tabular-nums ${
                      availabilityCount > 0 ? 'text-[#166534]' : 'text-[#b45309]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        availabilityCount > 0 ? 'bg-[#166534]' : 'bg-[#b45309]'
                      }`}
                    />
                    {availabilityCount > 0 ? `Enviada (${availabilityCount})` : 'Pendiente'}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#9d9a90]" />
                </div>
              </Link>

              <Link
                href="/portal-docente?tab=documentos"
                className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[#f8f7f4] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="w-4 h-4 text-[#061266] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium text-[#181b20]">Expediente de documentos</p>
                    <p className="text-[12px] text-[#5b6270] truncate">
                      Entrega y actualización de documentación administrativa
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-[12px] font-medium tabular-nums ${
                      documentsCount >= 10 ? 'text-[#166534]' : 'text-[#5b6270]'
                    }`}
                  >
                    {documentsCount} / 10
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#9d9a90]" />
                </div>
              </Link>

              <Link
                href="/portal-docente/horarios"
                className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[#f8f7f4] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Calendar className="w-4 h-4 text-[#061266] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium text-[#181b20]">Mi horario asignado</p>
                    <p className="text-[12px] text-[#5b6270] truncate">
                      Materias, grupos, aulas e impresión oficial
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1.5 text-[12px] font-medium tabular-nums ${
                      isSchedulePublished && assignedClassesCount > 0
                        ? 'text-[#166534]'
                        : 'text-[#7c8290]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isSchedulePublished && assignedClassesCount > 0
                          ? 'bg-[#166534]'
                          : 'bg-[#9d9a90]'
                      }`}
                    />
                    {isSchedulePublished && assignedClassesCount > 0
                      ? `${assignedClassesCount} clase${assignedClassesCount === 1 ? '' : 's'}`
                      : 'En preparación'}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#9d9a90]" />
                </div>
              </Link>

              <Link
                href="/portal-docente?tab=perfil"
                className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[#f8f7f4] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <UserCheck className="w-4 h-4 text-[#061266] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium text-[#181b20]">Mi cuenta y contraseña</p>
                    <p className="text-[12px] text-[#5b6270] truncate">
                      Teléfono de contacto y cambio de clave de acceso
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#9d9a90] shrink-0" />
              </Link>
            </div>
          </section>
        </div>
      )}

      {/* VISTA: DISPONIBILIDAD */}
      {tab === 'disponibilidad' && (
        <div>
          <div className="mb-4 pb-3 border-b border-[#e2e0da]">
            <h1 className="text-[20px] font-semibold text-[#181b20]">Disponibilidad horaria</h1>
            <p className="text-[13px] text-[#5b6270] mt-0.5">
              Indica los días y bloques horarios en los que puedes impartir clases.
            </p>
          </div>
          <div className="bg-white rounded-[6px] border border-[#e2e0da] overflow-hidden">
            <TeacherScheduleEditor teacherId={teacherId} />
          </div>
        </div>
      )}

      {/* VISTA: DOCUMENTOS */}
      {tab === 'documentos' && (
        <div>
          <div className="mb-4 pb-3 border-b border-[#e2e0da]">
            <h1 className="text-[20px] font-semibold text-[#181b20]">Expediente de documentos</h1>
            <p className="text-[13px] text-[#5b6270] mt-0.5">
              Sube o actualiza tu documentación administrativa en formato PDF o Word.
            </p>
          </div>
          <TeacherDocumentUpload teacherId={teacherId} />
        </div>
      )}

      {/* VISTA: MI CUENTA */}
      {tab === 'perfil' && (
        <div>
          <div className="mb-4 pb-3 border-b border-[#e2e0da]">
            <h1 className="text-[20px] font-semibold text-[#181b20]">Mi cuenta y contraseña</h1>
            <p className="text-[13px] text-[#5b6270] mt-0.5">
              Consulta tus datos registrados, actualiza tu teléfono y cambia tu contraseña.
            </p>
          </div>
          <TeacherOwnProfileCard
            firstName={teacherName}
            lastName={teacherLastName}
            email={teacherEmail}
            initialPhone={teacherPhone}
            cedula={teacherCedula}
          />
        </div>
      )}
    </div>
  );
}
