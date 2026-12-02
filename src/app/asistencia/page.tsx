'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui';
import { CheckSquare, Printer, ClipboardList, ArrowLeft } from 'lucide-react';

const DAYS_OF_WEEK: Record<number, string> = {
  0: 'Lunes',
  1: 'Martes',
  2: 'Miércoles',
  3: 'Jueves',
  4: 'Viernes',
  5: 'Sábado',
  6: 'Domingo'
};

const consolidateAttendanceItems = (rawItems: any[]) => {
  const fusionMap = new Map<string, any[]>();
  const standalone: any[][] = [];

  rawItems.forEach(item => {
    if (item.fusionGroupId) {
      if (!fusionMap.has(item.fusionGroupId)) fusionMap.set(item.fusionGroupId, []);
      fusionMap.get(item.fusionGroupId)!.push(item);
    } else {
      standalone.push([item]);
    }
  });

  return [...standalone, ...Array.from(fusionMap.values())].map(groupList => {
    const first = groupList[0];
    const combinedGroups = groupList
      .map(g => `${g.group?.career?.name || ''} - ${g.group?.name || ''}`.trim())
      .filter(Boolean)
      .join(' / ');
    return {
      ...first,
      combinedGroupLabel:
        groupList.length > 1
          ? `${combinedGroups} (CLASE FUSIONADA)`
          : combinedGroups,
    };
  });
};

const TeacherAttendanceSheet = ({ teacher, assignments, selectedDate, isLast = true }: { teacher: any, assignments: any[], selectedDate: string, isLast?: boolean }) => {
  // Ajustar la fecha para evitar el desfase por zona horaria agregando T12:00:00
  const dateObj = new Date(selectedDate + 'T12:00:00');
  const consolidated = consolidateAttendanceItems(assignments);
  
  return (
    <div className={`bg-white rounded-lg shadow-lg p-8 print:shadow-none print:p-0 ${!isLast ? 'print:break-after-page' : ''} mb-8`}>
      {/* Cabecera del documento */}
      <div className="border-b-2 border-gray-800 pb-4 mb-6 flex justify-between items-end">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 uppercase tracking-wider">Universidad Aztlán Playa del Carmen</h2>
          <h3 className="text-lg font-semibold text-gray-700 mt-1">Control de Asistencia Docente</h3>
        </div>
        <div className="text-right text-sm">
          <p><span className="font-bold">Fecha:</span> {dateObj.toLocaleDateString('es-MX', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
        </div>
      </div>

      {/* Información del Maestro */}
      <div className="grid grid-cols-2 gap-4 mb-8 text-sm border border-gray-300 rounded-lg p-4 bg-gray-50 print:bg-white print:border-gray-400">
        <div className="space-y-2">
          <p><span className="font-bold text-gray-700 w-24 inline-block">Docente:</span> <span className="uppercase">{teacher.firstName} {teacher.lastName}</span></p>
          <p><span className="font-bold text-gray-700 w-24 inline-block">E-mail:</span> {teacher.email}</p>
        </div>
        <div className="space-y-2">
          <p><span className="font-bold text-gray-700 w-24 inline-block">Teléfono:</span> {teacher.phone || 'N/A'}</p>
        </div>
      </div>

      {/* Tabla de Asistencia (Materias) */}
      <div className="mb-12">
        <table className="w-full text-sm border-collapse border border-gray-400">
          <thead>
            <tr className="bg-gray-100 print:bg-gray-100">
              <th className="border border-gray-400 px-3 py-2 w-12 text-center">No.</th>
              <th className="border border-gray-400 px-3 py-2 text-left">Materia / Grupo</th>
              <th className="border border-gray-400 px-3 py-2 w-44 text-center">Horario y Aula</th>
              <th className="border border-gray-400 px-3 py-2 w-24 text-center">Asistencia</th>
              <th className="border border-gray-400 px-3 py-2 w-48 text-center">Firma del Docente</th>
            </tr>
          </thead>
          <tbody>
            {consolidated.map((assignment, idx) => {
              const subjectName = assignment.subject?.name || 'Materia desconocida';
              return (
                <tr key={assignment.id} className="print:break-inside-avoid">
                  <td className="border border-gray-400 px-3 py-4 text-center">{idx + 1}</td>
                  <td className="border border-gray-400 px-3 py-4 uppercase">
                    <div className="font-bold">{subjectName} <span className="text-xs font-normal text-gray-500">(Mód. {assignment.modulo || 1})</span></div>
                    <div className="text-xs text-gray-600 mt-1">{assignment.combinedGroupLabel}</div>
                  </td>
                  <td className="border border-gray-400 px-3 py-4 text-center text-gray-800 uppercase">
                    {assignment.scheduleDay != null && assignment.scheduleDay >= 0 ? DAYS_OF_WEEK[assignment.scheduleDay] : '---'}<br/>
                    {assignment.startTime && assignment.endTime ? `${assignment.startTime} a ${assignment.endTime} hrs.` : '---'}
                    {assignment.classroom && <div className="text-xs font-bold text-gray-700 mt-0.5">Aula: {assignment.classroom}</div>}
                  </td>
                  <td className="border border-gray-400 px-3 py-4 text-center">
                     <div className="w-6 h-6 border-2 border-gray-400 mx-auto rounded-sm print:border-black"></div>
                  </td>
                  <td className="border border-gray-400 px-3 py-4"></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Sección de Firmas de Coordinación */}
      <div className="mt-24 flex justify-center px-12">
        <div className="text-center w-64">
          <div className="border-t border-black pt-2">
            <p className="font-bold text-sm uppercase">Coordinación Académica</p>
            <p className="text-xs text-gray-600">Sello y Validación</p>
          </div>
        </div>
      </div>

      {/* Footer de impresión */}
      <div className="mt-16 text-center text-[10px] text-gray-400 print:block">
        Generado por el Sistema Administrativo Escolar — {new Date().toLocaleString()}
      </div>
    </div>
  );
};

export default function AsistenciaPage() {
  const [teachers, setTeachers] = useState<any[]>([]);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);

  const [assignments, setAssignments] = useState<any[]>([]);

  useEffect(() => {
    const loadData = () => {
      const ts = Date.now();
      const opts: RequestInit = { cache: 'no-store' };
      fetch(`/api/teachers?t=${ts}`, opts)
        .then(res => res.json())
        .then(data => {
          if (data.success) {
            setTeachers(data.data);
          }
        })
        .catch(err => console.error("Error fetching teachers", err));

      fetch(`/api/assignments?t=${ts}`, opts)
        .then(res => res.json())
        .then(data => {
          if (data.success) {
            setAssignments(data.data);
          }
        })
        .catch(err => console.error("Error fetching assignments", err));
    };

    loadData();
    window.addEventListener('catalog-updated', loadData);
    window.addEventListener('focus', loadData);
    return () => {
      window.removeEventListener('catalog-updated', loadData);
      window.removeEventListener('focus', loadData);
    };
  }, []);

  // Obtener docentes que tienen clases asignadas
  const teachersWithAssignments = useMemo(() => {
    const activeTeacherIds = new Set(assignments.filter(a => !a.isAvailable).map(a => a.teacherId));
    return teachers.filter(t => activeTeacherIds.has(t.id));
  }, [teachers, assignments]);

  // Asignaciones del maestro seleccionado (solo clases, no disponibilidad)
  const teacherAssignments = useMemo(() => {
    if (!selectedTeacherId || selectedTeacherId === 'todos') return [];
    return assignments.filter(a => a.teacherId === selectedTeacherId && !a.isAvailable);
  }, [selectedTeacherId, assignments]);

  const selectedTeacher = teachers.find(t => t.id === selectedTeacherId);

  // Función para imprimir
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-transparent p-6 print:bg-white print:p-0">
      <div className="max-w-5xl mx-auto">
        {/* Controles (No visibles al imprimir) */}
        <div className="print:hidden">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-800 font-medium mb-6 transition-colors group"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            Regresar al inicio
          </Link>

          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-4xl font-bold text-[#061266] flex items-center gap-3">
                <CheckSquare className="w-9 h-9 text-emerald-600" />
                Control de Asistencia
              </h1>
              <p className="text-gray-600 mt-2">
                Selecciona un maestro y su clase para generar la lista de asistencia imprimible.
              </p>
            </div>
          </div>

          {/* Panel de Selección */}
          <div className="bg-white rounded-lg shadow-md p-6 mb-8 border border-gray-200">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Selector de Maestro */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">1. Seleccionar Maestro</label>
                <select
                  value={selectedTeacherId}
                  onChange={(e) => setSelectedTeacherId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="">-- Elija un maestro --</option>
                  <option value="todos" className="font-bold text-blue-600">TODOS LOS MAESTROS (Lote completo)</option>
                  {teachersWithAssignments.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.firstName} {t.lastName}
                    </option>
                  ))}
                </select>
              </div>

              {/* Espacio en blanco para centrar el formulario si antes había 3 columnas */}
              <div className="hidden md:block"></div>

              {/* Selector de Fecha y Botón Imprimir */}
              <div className="flex flex-col">
                <label className="block text-sm font-semibold text-gray-700 mb-2">3. Fecha</label>
                <div className="flex gap-3">
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-blue-500"
                  />
                  <Button
                    onClick={handlePrint}
                    disabled={!selectedTeacherId}
                    className="flex items-center gap-2"
                  >
                    <Printer className="w-4 h-4" />
                    Imprimir
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* DOCUMENTO IMPRIMIBLE (ASISTENCIA DOCENTE) */}
        {/* ============================================================== */}
        {selectedTeacherId === 'todos' ? (
          <>
            <div className="bg-white rounded-lg shadow-md p-16 text-center border-2 border-blue-200 mt-8 print:hidden">
              <div className="w-16 h-16 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
                <Printer className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-gray-800 mb-2">Impresión por Lote Lista</h3>
              <p className="text-gray-500 mb-6 max-w-lg mx-auto">
                Se generarán las listas de asistencia para todos los <b>{teachersWithAssignments.length} maestros</b> con clases asignadas.
                Da clic en imprimir para generar el documento de múltiples páginas.
              </p>
              <Button onClick={handlePrint} className="px-8 py-3 text-lg bg-blue-600 hover:bg-blue-700">
                Iniciar Impresión de {teachersWithAssignments.length} Hojas
              </Button>
            </div>
            
            {/* Hojas para imprimir en lote (solo visibles al imprimir) */}
            <div className="hidden print:block">
              {teachersWithAssignments.map((t, index) => (
                <TeacherAttendanceSheet 
                  key={t.id} 
                  teacher={t} 
                  assignments={assignments.filter(a => a.teacherId === t.id && !a.isAvailable)} 
                  selectedDate={selectedDate} 
                  isLast={index === teachersWithAssignments.length - 1}
                />
              ))}
            </div>
          </>
        ) : selectedTeacher && teacherAssignments.length > 0 ? (
          <div className="print:block">
            <TeacherAttendanceSheet 
              teacher={selectedTeacher} 
              assignments={teacherAssignments} 
              selectedDate={selectedDate} 
              isLast={true}
            />
          </div>
        ) : null}

        {/* Mensaje cuando no hay nada seleccionado */}
        {!selectedTeacherId && (
          <div className="bg-white rounded-lg shadow-md p-16 text-center border-2 border-dashed border-gray-200 mt-8 print:hidden">
            <div className="w-16 h-16 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center mx-auto mb-4">
              <ClipboardList className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-gray-800 mb-2">No hay maestro seleccionado</h3>
            <p className="text-gray-500">
              Selecciona un maestro en la parte superior para generar su reporte de asistencia.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
