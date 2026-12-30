'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Button } from '@/components/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { Printer, ClipboardList } from 'lucide-react';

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
    <div className={`bg-white rounded-[6px] border border-[#dcd9d0] p-8 print:border-0 print:rounded-none print:p-0 ${!isLast ? 'print:break-after-page' : ''} mb-6 font-serif-doc`}>
      {/* Cabecera institucional del documento */}
      <div className="border-b-2 border-[#061266] pb-4 mb-6 flex justify-between items-end">
        <div>
          <h2 className="text-[20px] font-bold text-[#061266] uppercase tracking-[0.04em]">
            Universidad Aztlán Playa del Carmen
          </h2>
          <h3 className="text-[14px] font-semibold text-[#181b20] mt-0.5">
            Control de Asistencia Docente
          </h3>
        </div>
        <div className="text-right text-[12px] text-[#3a3f4b]">
          <p>
            <span className="font-semibold">Fecha:</span>{' '}
            {dateObj.toLocaleDateString('es-MX', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </div>
      </div>

      {/* Información del Maestro */}
      <div className="grid grid-cols-2 gap-4 mb-6 text-[13px] border border-[#cfccc4] rounded-[4px] p-3.5 bg-[#f8f7f4] print:bg-white print:border-gray-400 font-sans">
        <div className="space-y-1.5">
          <p><span className="font-semibold text-[#5b6270] w-20 inline-block">Docente:</span> <span className="uppercase font-medium text-[#181b20]">{teacher.firstName} {teacher.lastName}</span></p>
          <p><span className="font-semibold text-[#5b6270] w-20 inline-block">Correo:</span> {teacher.email}</p>
        </div>
        <div className="space-y-1.5">
          <p><span className="font-semibold text-[#5b6270] w-20 inline-block">Teléfono:</span> {teacher.phone || '—'}</p>
        </div>
      </div>

      {/* Tabla de Asistencia (Materias) */}
      <div className="mb-12 font-sans">
        <table className="w-full text-[12px] border-collapse border border-[#9d9a90]">
          <thead>
            <tr className="bg-[#f4f3ef] print:bg-gray-100">
              <th className="border border-[#9d9a90] px-3 py-2 w-10 text-center">No.</th>
              <th className="border border-[#9d9a90] px-3 py-2 text-left">Materia y grupo</th>
              <th className="border border-[#9d9a90] px-3 py-2 w-44 text-center">Horario y aula</th>
              <th className="border border-[#9d9a90] px-3 py-2 w-24 text-center">Asistencia</th>
              <th className="border border-[#9d9a90] px-3 py-2 w-48 text-center">Firma del docente</th>
            </tr>
          </thead>
          <tbody>
            {consolidated.map((assignment, idx) => {
              const subjectName = assignment.subject?.name || 'Materia desconocida';
              return (
                <tr key={assignment.id} className="print:break-inside-avoid">
                  <td className="border border-[#9d9a90] px-3 py-3.5 text-center tabular-nums">{idx + 1}</td>
                  <td className="border border-[#9d9a90] px-3 py-3.5 uppercase">
                    <div className="font-semibold text-[#181b20]">{subjectName} <span className="text-[11px] font-normal text-[#5b6270]">(Mód. {assignment.modulo || 1})</span></div>
                    <div className="text-[11px] text-[#5b6270] mt-0.5">{assignment.combinedGroupLabel}</div>
                  </td>
                  <td className="border border-[#9d9a90] px-3 py-3.5 text-center text-[#181b20] uppercase tabular-nums">
                    {assignment.scheduleDay != null && assignment.scheduleDay >= 0 ? DAYS_OF_WEEK[assignment.scheduleDay] : '---'}<br/>
                    {assignment.startTime && assignment.endTime ? `${assignment.startTime} a ${assignment.endTime} hrs.` : '---'}
                    {assignment.classroom && <div className="text-[11px] font-semibold text-[#3a3f4b] mt-0.5">Aula: {assignment.classroom}</div>}
                  </td>
                  <td className="border border-[#9d9a90] px-3 py-3.5 text-center">
                     <div className="w-5 h-5 border border-[#5b6270] mx-auto rounded-[2px] print:border-black"></div>
                  </td>
                  <td className="border border-[#9d9a90] px-3 py-3.5"></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Sección de Firmas de Coordinación */}
      <div className="mt-20 flex justify-center px-12 font-sans">
        <div className="text-center w-64">
          <div className="border-t border-[#181b20] pt-2">
            <p className="font-semibold text-[12px] uppercase tracking-[0.04em]">Coordinación Académica</p>
            <p className="text-[11px] text-[#5b6270]">Sello y validación</p>
          </div>
        </div>
      </div>

      {/* Footer de impresión */}
      <div className="mt-14 text-center text-[10px] text-[#7c8290] font-sans print:block">
        Control Escolar · Universidad Aztlán Playa del Carmen — {new Date().toLocaleDateString('es-MX')}
      </div>
    </div>
  );
};

export default function AsistenciaPage() {
  const [teachers, setTeachers] = useState<any[]>([]);
  const [bimestres, setBimestres] = useState<any[]>([]);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('');
  const [selectedDay, setSelectedDay] = useState<string>('all');
  const [selectedModulo, setSelectedModulo] = useState<string>('all');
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

      fetch(`/api/bimestres?t=${ts}`, opts)
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) {
            setBimestres(data);
          }
        })
        .catch(() => {});
    };

    loadData();
    if (typeof window !== 'undefined') {
      const savedMod = localStorage.getItem('aztlan_active_modulo_val');
      if (savedMod) setSelectedModulo(savedMod);
    }
    const onCycleChanged = (e: Event) => {
      const detail = (e as CustomEvent).detail || {};
      setSelectedModulo(detail.modulo ? String(detail.modulo) : 'all');
    };
    window.addEventListener('catalog-updated', loadData);
    window.addEventListener('focus', loadData);
    window.addEventListener('cycle-changed', onCycleChanged);
    return () => {
      window.removeEventListener('catalog-updated', loadData);
      window.removeEventListener('focus', loadData);
      window.removeEventListener('cycle-changed', onCycleChanged);
    };
  }, []);

  // Filtrar asignaciones activas según día de la semana y módulo seleccionados
  const filteredActiveAssignments = useMemo(() => {
    return assignments.filter(a => {
      if (a.isAvailable || !a.teacherId) return false;
      if (selectedDay !== 'all' && String(a.scheduleDay) !== selectedDay) return false;
      if (selectedModulo !== 'all' && String(a.modulo || 1) !== selectedModulo) return false;
      return true;
    });
  }, [assignments, selectedDay, selectedModulo]);

  // Obtener docentes que tienen clases que coinciden con el filtro actual
  const teachersWithAssignments = useMemo(() => {
    const activeTeacherIds = new Set(filteredActiveAssignments.map(a => a.teacherId));
    return teachers.filter(t => activeTeacherIds.has(t.id));
  }, [teachers, filteredActiveAssignments]);

  // Asignaciones del maestro seleccionado
  const teacherAssignments = useMemo(() => {
    if (!selectedTeacherId || selectedTeacherId === 'todos') return [];
    return filteredActiveAssignments.filter(a => a.teacherId === selectedTeacherId);
  }, [selectedTeacherId, filteredActiveAssignments]);

  const selectedTeacher = teachers.find(t => t.id === selectedTeacherId);

  // Función para imprimir
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="max-w-[1160px] mx-auto px-5 sm:px-7 py-5 print:p-0 print:max-w-none print:bg-white">
      {/* Controles (No visibles al imprimir) */}
      <div className="print:hidden">
        <PageHeader
          section="Documentación"
          title="Asistencia"
          subtitle="Generación e impresión de listas de control de asistencia docente por día y módulo."
          actions={
            <Button
              size="sm"
              onClick={handlePrint}
              disabled={
                !selectedTeacherId ||
                (selectedTeacherId === 'todos'
                  ? teachersWithAssignments.length === 0
                  : teacherAssignments.length === 0)
              }
            >
              <Printer className="w-3.5 h-3.5" />
              {selectedTeacherId === 'todos'
                ? `Imprimir lote (${teachersWithAssignments.length})`
                : 'Imprimir lista'}
            </Button>
          }
        />

        {/* Panel compacto de filtros */}
        <div className="bg-white rounded-[6px] p-4 mb-6 border border-[#e2e0da]">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5b6270] mb-1">
                Docente
              </label>
              <select
                value={selectedTeacherId}
                onChange={(e) => setSelectedTeacherId(e.target.value)}
                className="w-full px-3 py-1.5 border border-[#cfccc4] rounded-[5px] text-[13px] text-[#181b20] bg-white focus:border-[#061266] focus:outline-none"
              >
                <option value="">Seleccionar docente...</option>
                <option value="todos">
                  Todos los docentes ({teachersWithAssignments.length})
                </option>
                {teachersWithAssignments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.firstName} {t.lastName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5b6270] mb-1">
                Día de la semana
              </label>
              <select
                value={selectedDay}
                onChange={(e) => setSelectedDay(e.target.value)}
                className="w-full px-3 py-1.5 border border-[#cfccc4] rounded-[5px] text-[13px] text-[#181b20] bg-white focus:border-[#061266] focus:outline-none"
              >
                <option value="all">Todos los días</option>
                {Object.entries(DAYS_OF_WEEK).map(([idx, label]) => (
                  <option key={idx} value={idx}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5b6270] mb-1">
                Módulo
              </label>
              <select
                value={selectedModulo}
                onChange={(e) => setSelectedModulo(e.target.value)}
                className="w-full px-3 py-1.5 border border-[#cfccc4] rounded-[5px] text-[13px] text-[#181b20] bg-white focus:border-[#061266] focus:outline-none"
              >
                <option value="all">Todos los módulos</option>
                {(bimestres.length > 0
                  ? bimestres.map((b: any) => ({
                      value: String(b.value),
                      label: b.label || `Módulo ${b.value}`,
                    }))
                  : [
                      { value: '1', label: 'Módulo 1' },
                      { value: '2', label: 'Módulo 2' },
                    ]
                ).map(m => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5b6270] mb-1">
                Fecha en documento
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full px-3 py-1.5 border border-[#cfccc4] rounded-[5px] text-[13px] text-[#181b20] bg-white focus:border-[#061266] focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* DOCUMENTO IMPRIMIBLE (ASISTENCIA DOCENTE) */}
      {/* ============================================================== */}
      {selectedTeacherId === 'todos' ? (
        <>
          <div className="bg-white rounded-[6px] p-10 text-center border border-[#e2e0da] print:hidden">
            <Printer className="w-7 h-7 text-[#061266] mx-auto mb-3" />
            <h3 className="text-[15px] font-semibold text-[#181b20] mb-1">
              {teachersWithAssignments.length > 0
                ? `Impresión por lote lista (${teachersWithAssignments.length} hojas)`
                : 'Sin clases para este filtro'}
            </h3>
            <p className="text-[13px] text-[#5b6270] mb-5 max-w-md mx-auto">
              {teachersWithAssignments.length > 0 ? (
                <>
                  Se generará una hoja membretada por cada docente con carga
                  {selectedDay !== 'all' ? ` el día ${DAYS_OF_WEEK[Number(selectedDay)]}` : ''}
                  {selectedModulo !== 'all' ? ` en Módulo ${selectedModulo}` : ''}.
                </>
              ) : (
                'No hay docentes con clases asignadas que coincidan con el día y módulo seleccionados.'
              )}
            </p>
            {teachersWithAssignments.length > 0 && (
              <Button onClick={handlePrint}>
                <Printer className="w-4 h-4" />
                Imprimir {teachersWithAssignments.length} hojas
              </Button>
            )}
          </div>

          <div className="hidden print:block">
            {teachersWithAssignments.map((t, index) => (
              <TeacherAttendanceSheet
                key={t.id}
                teacher={t}
                assignments={filteredActiveAssignments.filter(a => a.teacherId === t.id)}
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
      ) : selectedTeacher ? (
        <div className="bg-white rounded-[6px] p-10 text-center border border-[#e2e0da] print:hidden">
          <p className="text-[13px] text-[#5b6270]">
            {selectedTeacher.firstName} {selectedTeacher.lastName} no tiene clases asignadas para el filtro seleccionado.
          </p>
        </div>
      ) : null}

      {!selectedTeacherId && (
        <div className="bg-white rounded-[6px] p-12 text-center border border-dashed border-[#dcd9d0] print:hidden">
          <ClipboardList className="w-7 h-7 text-[#9d9a90] mx-auto mb-2.5" />
          <h3 className="text-[14px] font-semibold text-[#181b20] mb-1">
            Selecciona un docente para generar su lista
          </h3>
          <p className="text-[13px] text-[#5b6270]">
            Puedes elegir un docente individual o imprimir el lote completo según el día y módulo.
          </p>
        </div>
      )}
    </div>
  );
}
