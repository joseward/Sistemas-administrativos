import React from 'react';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import prisma from '@/lib/prisma';
import { TeacherScheduleEditor } from '@/components/portal-docente/TeacherScheduleEditor';
import { TeacherDocumentUpload } from '@/components/portal-docente/TeacherDocumentUpload';
import { TeacherOwnProfileCard } from '@/components/portal-docente/TeacherOwnProfileCard';
import { Calendar, Clock, FileText, ChevronLeft, ArrowRight, AlertCircle, BookOpen, UserCheck } from 'lucide-react';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret';

export default async function PortalDocentePage({
  searchParams,
}: {
  searchParams: { tab?: string }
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
  let assignedClassesCount = 0;
  let isSchedulePublished = false;

  if (token) {
    try {
      const { payload } = await jwtVerify(token, new TextEncoder().encode(JWT_SECRET));
      const email = payload.email as string;

      const teacher = await prisma.teacher.findFirst({
        where: { email: { equals: email, mode: 'insensitive' } },
        include: {
          availability: { where: { isAvailable: true } },
          documents: true,
          assignments: { where: { scheduleDay: { gte: 0 }, isAvailable: false } },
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
        documentsCount = teacher.documents?.length || 0;
        isSchedulePublished = Boolean(teacher.schedulesPublishedAt);
        assignedClassesCount = isSchedulePublished ? (teacher.assignments?.length || 0) : 0;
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
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6f8] p-4">
        <div className="bg-white p-8 rounded-xl shadow-md text-center max-w-md w-full border border-gray-100">
          <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-500 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-gray-800 mb-4">Perfil No Encontrado</h2>
          <p className="text-gray-600 mb-6">
            No se encontró un expediente de maestro para el correo: <b>{payloadEmail}</b>. Asegúrate de que este correo coincida exactamente con el registrado en la <b>Gestión de Maestros</b>.
          </p>
          <a href="/api/auth/logout">
            <button className="bg-emerald-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-emerald-700 w-full transition-colors">
              Regresar al Login
            </button>
          </a>
        </div>
      </div>
    );
  }

  if (teacherStatus !== 'active') {
    const isPending = teacherStatus === 'pending';
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6f8] p-4">
        <div className="bg-white p-8 rounded-xl shadow-md text-center max-w-md w-full border border-gray-100">
          <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-gray-800 mb-3">
            {isPending ? 'Cuenta Pendiente de Activación' : 'Cuenta Docente Inactiva'}
          </h2>
          <p className="text-gray-600 mb-6 text-sm">
            {isPending
              ? 'Tu perfil docente está pendiente de activación por Coordinación Académica.'
              : 'Tu acceso al Portal del Docente se encuentra desactivado actualmente. Contacta a Coordinación Académica.'}
          </p>
          <a href="/api/auth/logout">
            <button className="bg-[#061266] text-white px-6 py-2.5 rounded-lg font-semibold hover:bg-blue-900 w-full transition-colors cursor-pointer">
              Cerrar sesión
            </button>
          </a>
        </div>
      </div>
    );
  }

  const tab = searchParams.tab || 'dashboard';

  return (
    <div className="min-h-screen bg-[#f4f6f8] flex flex-col font-sans">
      {/* Cabecera del Portal */}
      <header className="bg-gradient-to-r from-[#061266] to-[#1877f2] text-white shadow-md sticky top-0 z-50 print:hidden">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="font-bold text-xl tracking-tight hidden sm:block">Portal del Docente</h1>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/manual?role=docente"
              className="flex items-center gap-2 bg-[#fdb515] hover:bg-amber-400 text-[#061266] transition-colors px-4 py-1.5 rounded-full text-xs font-extrabold shadow-xs"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Guía Rápida de Uso
            </Link>
            {tab !== 'dashboard' && (
              <Link
                href="/portal-docente"
                className="flex items-center gap-2 bg-white/10 hover:bg-white/20 transition-colors px-4 py-1.5 rounded-full text-sm font-medium"
              >
                <ChevronLeft className="w-4 h-4" />
                Volver al Menú
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Contenido Principal */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-6 lg:p-8">
        {/* VISTA: DASHBOARD PRINCIPAL */}
        {tab === 'dashboard' && (
          <div className="fade-in">
            <div className="mb-10 print:hidden">
              <h2 className="text-4xl font-black text-[#061266] mb-3 tracking-tight">
                ¡Hola, {teacherName}!
              </h2>
              <p className="text-gray-600 text-lg">
                Bienvenido a tu espacio personal. Selecciona una opción para comenzar.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Tarjeta 1: Disponibilidad */}
              <Link href="/portal-docente?tab=disponibilidad" className="group">
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 h-full transition-all duration-300 hover:shadow-xl hover:-translate-y-1 relative overflow-hidden flex flex-col">
                  <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500"></div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Clock className="w-7 h-7" />
                    </div>
                    <span
                      className={`text-xs font-bold px-3 py-1 rounded-full border ${
                        availabilityCount > 0
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {availabilityCount > 0
                        ? `${availabilityCount} bloques enviados`
                        : 'Pendiente de enviar'}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 mb-3">Envío de Disponibilidad</h3>
                  <p className="text-gray-500 mb-8 flex-1">
                    Registra los días y horarios que tienes libres para que coordinación pueda asignarte grupos.
                  </p>
                  <div className="flex items-center text-emerald-600 font-semibold text-sm group-hover:gap-2 transition-all gap-1">
                    Ingresar <ArrowRight className="w-4 h-4" />
                  </div>
                </div>
              </Link>

              {/* Tarjeta 2: Expediente */}
              <Link href="/portal-docente?tab=documentos" className="group">
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 h-full transition-all duration-300 hover:shadow-xl hover:-translate-y-1 relative overflow-hidden flex flex-col">
                  <div className="absolute top-0 left-0 w-1 h-full bg-blue-500"></div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                      <FileText className="w-7 h-7" />
                    </div>
                    <span
                      className={`text-xs font-bold px-3 py-1 rounded-full border ${
                        documentsCount >= 10
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-blue-50 text-blue-700 border-blue-200'
                      }`}
                    >
                      {documentsCount} / 10 entregados
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 mb-3">Expediente de Documentos</h3>
                  <p className="text-gray-500 mb-8 flex-1">
                    Sube y actualiza tu documentación administrativa (CV, Acta, RFC, Título, etc.) en formato digital.
                  </p>
                  <div className="flex items-center text-blue-600 font-semibold text-sm group-hover:gap-2 transition-all gap-1">
                    Ingresar <ArrowRight className="w-4 h-4" />
                  </div>
                </div>
              </Link>

              {/* Tarjeta 3: Horarios Asignados */}
              <Link href="/portal-docente/horarios" className="group">
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 h-full transition-all duration-300 hover:shadow-xl hover:-translate-y-1 relative overflow-hidden flex flex-col">
                  <div className="absolute top-0 left-0 w-1 h-full bg-purple-500"></div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="w-14 h-14 bg-purple-50 text-purple-600 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Calendar className="w-7 h-7" />
                    </div>
                    <span
                      className={`text-xs font-bold px-3 py-1 rounded-full border ${
                        isSchedulePublished && assignedClassesCount > 0
                          ? 'bg-purple-50 text-purple-700 border-purple-200'
                          : 'bg-gray-100 text-gray-600 border-gray-200'
                      }`}
                    >
                      {isSchedulePublished && assignedClassesCount > 0
                        ? `${assignedClassesCount} clase${assignedClassesCount === 1 ? '' : 's'} · Oficial`
                        : 'En preparación'}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 mb-3">Horario Asignado</h3>
                  <p className="text-gray-500 mb-8 flex-1">
                    Visualiza las materias, grupos y horarios específicos que coordinación te ha asignado para el ciclo escolar.
                  </p>
                  <div className="flex items-center text-purple-600 font-semibold text-sm group-hover:gap-2 transition-all gap-1">
                    Ingresar <ArrowRight className="w-4 h-4" />
                  </div>
                </div>
              </Link>

              {/* Tarjeta 4: Mi Perfil y Seguridad */}
              <Link href="/portal-docente?tab=perfil" className="group">
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 h-full transition-all duration-300 hover:shadow-xl hover:-translate-y-1 relative overflow-hidden flex flex-col">
                  <div className="absolute top-0 left-0 w-1 h-full bg-amber-500"></div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="w-14 h-14 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                      <UserCheck className="w-7 h-7" />
                    </div>
                    <span className="text-xs font-bold px-3 py-1 rounded-full border bg-amber-50 text-amber-700 border-amber-200">
                      Cuenta y Clave
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 mb-3">Mi Perfil y Seguridad</h3>
                  <p className="text-gray-500 mb-8 flex-1">
                    Consulta tus datos registrados, actualiza tu teléfono de contacto y cambia tu contraseña de acceso.
                  </p>
                  <div className="flex items-center text-amber-600 font-semibold text-sm group-hover:gap-2 transition-all gap-1">
                    Ingresar <ArrowRight className="w-4 h-4" />
                  </div>
                </div>
              </Link>
            </div>
          </div>
        )}

        {/* VISTA: DISPONIBILIDAD */}
        {tab === 'disponibilidad' && (
          <div className="fade-in max-w-4xl mx-auto">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                <Clock className="w-6 h-6 text-emerald-600" />
                Registro de Disponibilidad
              </h2>
              <p className="text-gray-500">
                Llena la información con los días y horas que tienes disponibles.
              </p>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <TeacherScheduleEditor teacherId={teacherId} />
            </div>
          </div>
        )}

        {/* VISTA: DOCUMENTOS */}
        {tab === 'documentos' && (
          <div className="fade-in max-w-4xl mx-auto">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                <FileText className="w-6 h-6 text-blue-600" />
                Expediente Digital
              </h2>
              <p className="text-gray-500">
                Sube la documentación requerida por el área administrativa en formato PDF.
              </p>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <TeacherDocumentUpload teacherId={teacherId} />
            </div>
          </div>
        )}

        {/* VISTA: PERFIL Y SEGURIDAD */}
        {tab === 'perfil' && (
          <div className="fade-in max-w-5xl mx-auto">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                <UserCheck className="w-6 h-6 text-amber-600" />
                Mi Perfil y Seguridad
              </h2>
              <p className="text-gray-500">
                Mantén tu número de contacto al día y protege tu cuenta cambiando tu contraseña.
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
      </main>

      <style
        dangerouslySetInnerHTML={{
          __html: `
        .fade-in { animation: fadeIn 0.4s ease-out; }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `,
        }}
      />
    </div>
  );
}
