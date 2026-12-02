'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { saveAs } from 'file-saver';
import {
  Search,
  CheckCircle2,
  AlertCircle,
  Clock,
  Calendar as CalendarIcon,
  User,
  BookOpen,
  Sparkles,
  X,
  ChevronDown,
  Layers,
  Link as LinkIcon,
  Check,
  Building2,
  FileSpreadsheet,
  ArrowRight,
} from 'lucide-react';
import { DAYS_OF_WEEK } from '@/lib/mockData';

interface AssignmentMatrixTableProps {
  templates: any[];
  groups: any[];
  subjects: any[];
  teachers: any[];
  assignments: any[];
  teacherAvailability: any[];
  classrooms?: any[];
  careers?: any[];
  academicYear?: string;
  onAssign: (data: {
    id?: string;
    teacherId: string;
    subjectId: string;
    groupId: string;
    scheduleDay: number;
    startTime: string;
    endTime: string;
    classroom: string;
    modulo: number;
    cuatrimestre: number;
    academicYear: string;
  }) => Promise<boolean>;
  onUnassign: (assignment: any) => Promise<boolean>;
  onRefreshData?: () => void;
}

export function AssignmentMatrixTable({
  templates,
  groups,
  subjects,
  teachers,
  assignments,
  teacherAvailability,
  classrooms = [],
  careers = [],
  academicYear = '2026-2027',
  onAssign,
  onUnassign,
  onRefreshData,
}: AssignmentMatrixTableProps) {
  const searchParams = useSearchParams();
  const statusQuery = searchParams.get('status');

  // Filtros rápidos
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCareer, setSelectedCareer] = useState<string>('all');
  const [selectedModule, setSelectedModule] = useState<string>('all');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'assigned'>(() => {
    if (statusQuery === 'pending' || statusQuery === 'assigned') return statusQuery;
    return 'all';
  });

  useEffect(() => {
    if (statusQuery === 'pending' || statusQuery === 'assigned') {
      setStatusFilter(statusQuery);
    }
  }, [statusQuery]);

  // Feedback visual de guardado en vivo
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [lastSavedKey, setLastSavedKey] = useState<string | null>(null);

  // Selector flotante de maestro abierto
  const [openSelectorKey, setOpenSelectorKey] = useState<string | null>(null);

  // Catálogo real de aulas desde la base de datos (orden natural: A1, A2, ..., B1, B2, ..., B10)
  const catalogClassrooms = useMemo(() => {
    const names = classrooms
      .map((c: any) => (typeof c === 'string' ? c : c?.name))
      .filter((n: any): n is string => Boolean(n && String(n).trim()));
    return Array.from(new Set(names)).sort((a, b) =>
      a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' })
    );
  }, [classrooms]);

  const defaultClassroom = catalogClassrooms[0] || '';

  // Lista de carreras únicas sincronizada con el catálogo de Carreras y todos los grupos registrados
  const careersList = useMemo(() => {
    const set = new Set<string>();
    careers.forEach((c: any) => {
      if (c?.name) set.add(c.name);
    });
    groups.forEach(g => {
      if (g.career?.name) set.add(g.career.name);
      else if (g.carrera) set.add(g.carrera);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
  }, [careers, groups]);

  // Consolidar TODOS los grupos creados en "2. Grupos" (sin ocultar ninguno aunque aún no tenga plantilla)
  const allGroupsSummary = useMemo(() => {
    return groups
      .filter(g => {
        const cName = g.career?.name || g.carrera || 'Sin Carrera';
        if (selectedCareer !== 'all' && cName !== selectedCareer) return false;
        return true;
      })
      .map(g => {
        const careerName = g.career?.name || g.carrera || 'Sin Carrera';
        const groupTpls = templates.filter(t => t.groupId === g.id);
        const primaryTpl = groupTpls[0] || null;
        const turno = (primaryTpl?.turno || g.modality || 'MATUTINO').toUpperCase();
        const classroom = primaryTpl?.classroom || defaultClassroom;

        // Contar materias totales y cuántas ya tienen maestro y horario
        let totalSubjs = 0;
        let assignedSubjs = 0;

        if (groupTpls.length > 0) {
          groupTpls.forEach(tpl => {
            (tpl.subjectIds || []).forEach((sId: string) => {
              totalSubjs++;
              const hasAsg = assignments.some(
                a =>
                  a.groupId === g.id &&
                  a.modulo === tpl.modulo &&
                  a.subjectId === sId &&
                  a.teacherId !== null
              );
              if (hasAsg) assignedSubjs++;
            });
          });
        } else {
          // Si el grupo aún no tiene plantilla en BD, tomar las materias de su carrera y grado
          const fallbackSubjs = subjects.filter(
            s =>
              s.careerId === g.careerId &&
              (!s.cuatrimestre || s.cuatrimestre === g.cuatrimestre)
          );
          totalSubjs = fallbackSubjs.slice(0, 4).length;
        }

        return {
          groupId: g.id,
          groupName: g.name,
          careerName,
          cuatrimestre: g.cuatrimestre || 1,
          turno,
          classroom,
          totalSubjs,
          assignedSubjs,
        };
      });
  }, [groups, templates, assignments, subjects, selectedCareer]);

  // Aplanar todas las materias de TODOS los grupos para la matriz de horarios (deduplicadas y sincronizadas con el Dashboard)
  const matrixItems = useMemo(() => {
    const list: any[] = [];
    const seenGroupSubject = new Set<string>();

    groups.forEach(group => {
      const careerName = group.career?.name || group.carrera || 'Sin Carrera';

      // Deduplicar plantillas por módulo para este grupo
      const tplByMod = new Map<number, any>();
      templates
        .filter(t => t.groupId === group.id)
        .forEach(t => {
          const m = t.modulo === 2 ? 2 : 1;
          const prev = tplByMod.get(m);
          if (!prev || (t.subjectIds?.length || 0) > (prev.subjectIds?.length || 0)) {
            tplByMod.set(m, t);
          }
        });
      const groupTemplates = Array.from(tplByMod.values());

      // Si el grupo tiene plantillas, usarlas; si no tiene plantilla aún, construir una virtual con las materias de su carrera
      const effectiveTemplates =
        groupTemplates.length > 0
          ? groupTemplates
          : [
              {
                id: `virtual-tpl-${group.id}`,
                groupId: group.id,
                modulo: 1,
                turno: group.modality || 'MATUTINO',
                classroom: defaultClassroom,
                subjectIds: subjects
                  .filter(
                    s =>
                      s.careerId === group.careerId &&
                      (!s.cuatrimestre || s.cuatrimestre === group.cuatrimestre)
                  )
                  .slice(0, 4)
                  .map(s => s.id),
              },
            ];

      effectiveTemplates.forEach(tpl => {
        const subjectIds = tpl.subjectIds || [];

        subjectIds.forEach((sId: string) => {
          const dedupKey = `${group.id}__${sId}`;
          if (seenGroupSubject.has(dedupKey)) return;
          seenGroupSubject.add(dedupKey);

          const subject = subjects.find(s => s.id === sId);

          // Buscar si ya existe una asignación real (priorizando coincidencia de módulo, y aceptando si el módulo cambió o es null)
          const existing =
            assignments.find(
              a =>
                a.groupId === group.id &&
                a.modulo === tpl.modulo &&
                a.subjectId === sId &&
                Boolean(a.teacherId) &&
                !a.isAvailable
            ) ||
            assignments.find(
              a =>
                a.groupId === group.id &&
                a.subjectId === sId &&
                Boolean(a.teacherId) &&
                !a.isAvailable
            );

          const assignedTeacher = existing?.teacherId
            ? teachers.find(t => t.id === existing.teacherId) || null
            : null;

          // Día sugerido según el turno si aún no tiene día específico
          let defaultDay = 0; // Lunes
          const turnoUpper = (tpl.turno || group.modality || '').toUpperCase();
          if (turnoUpper.includes('SABAT')) defaultDay = 5;
          else if (turnoUpper.includes('DOM')) defaultDay = 6;
          else if (turnoUpper.includes('VIERNES')) defaultDay = 4;

          const scheduleDay =
            existing?.scheduleDay !== undefined &&
            existing.scheduleDay !== null &&
            existing.scheduleDay >= 0
              ? existing.scheduleDay
              : defaultDay;

          const startTime = existing?.startTime || tpl.startTime || '08:00';
          const endTime = existing?.endTime || tpl.endTime || '09:30';
          const classroom = existing?.classroom || tpl.classroom || defaultClassroom;

          const rowKey = `${group.id}_${tpl.modulo}_${sId}`;

          list.push({
            rowKey,
            templateId: tpl.id,
            groupId: group.id,
            groupName: group.name,
            careerName,
            cuatrimestre: group.cuatrimestre || 1,
            academicYear: group.academicYear || academicYear,
            modulo: existing?.modulo || tpl.modulo || 1,
            turno: (tpl.turno || group.modality || 'MATUTINO').toUpperCase(),
            classroom,
            subjectId: sId,
            subjectName: subject?.name || 'Materia',
            subjectCode: subject?.code || '',
            existingAssignment: existing || null,
            assignedTeacher,
            scheduleDay,
            startTime,
            endTime,
            isFusion: Boolean(existing?.fusionGroupId),
            fusionGroupId: existing?.fusionGroupId || null,
          });
        });
      });

      // También incluir asignaciones reales de este grupo cuya materia no figuraba en la plantilla inicial
      assignments
        .filter(
          a =>
            a.groupId === group.id &&
            Boolean(a.teacherId) &&
            !a.isAvailable &&
            Boolean(a.subjectId)
        )
        .forEach(a => {
          const dedupKey = `${group.id}__${a.subjectId}`;
          if (seenGroupSubject.has(dedupKey)) return;
          seenGroupSubject.add(dedupKey);

          const subject = subjects.find(s => s.id === a.subjectId) || a.subject;
          const assignedTeacher =
            teachers.find(t => t.id === a.teacherId) || a.teacher || null;

          list.push({
            rowKey: `${group.id}_${a.modulo || 1}_${a.subjectId}`,
            templateId: '',
            groupId: group.id,
            groupName: group.name,
            careerName,
            cuatrimestre: group.cuatrimestre || 1,
            academicYear: a.academicYear || group.academicYear || academicYear,
            modulo: a.modulo || 1,
            turno: (group.modality || 'MATUTINO').toUpperCase(),
            classroom: a.classroom || defaultClassroom,
            subjectId: a.subjectId,
            subjectName: subject?.name || 'Materia',
            subjectCode: subject?.code || '',
            existingAssignment: a,
            assignedTeacher,
            scheduleDay: a.scheduleDay >= 0 ? a.scheduleDay : 0,
            startTime: a.startTime || '08:00',
            endTime: a.endTime || '09:30',
            isFusion: Boolean(a.fusionGroupId),
            fusionGroupId: a.fusionGroupId || null,
          });
        });
    });

    return list;
  }, [templates, groups, subjects, assignments, teachers, academicYear, defaultClassroom]);

  // Detector de materias candidatas a fusión (misma materia en distinto grupo y mismo módulo)
  const fusionCandidatesSet = useMemo(() => {
    const counts = new Map<string, Set<string>>();
    matrixItems.forEach(item => {
      if (item.isFusion) return;
      const normKey = `${item.subjectName.trim().toLowerCase()}_${item.modulo}`;
      if (!counts.has(normKey)) counts.set(normKey, new Set());
      counts.get(normKey)!.add(item.groupId);
    });
    const result = new Set<string>();
    counts.forEach((groupSet, key) => {
      if (groupSet.size >= 2) result.add(key);
    });
    return result;
  }, [matrixItems]);

  // Filtrado de la matriz
  const filteredItems = useMemo(() => {
    return matrixItems.filter(item => {
      if (selectedGroupId !== 'all' && item.groupId !== selectedGroupId) {
        return false;
      }
      if (selectedCareer !== 'all' && item.careerName !== selectedCareer) {
        return false;
      }
      if (selectedModule !== 'all' && String(item.modulo) !== selectedModule) {
        return false;
      }
      if (statusFilter === 'pending' && item.assignedTeacher) return false;
      if (statusFilter === 'assigned' && !item.assignedTeacher) return false;

      if (searchTerm) {
        const lower = searchTerm.toLowerCase();
        const match =
          item.subjectName.toLowerCase().includes(lower) ||
          item.groupName.toLowerCase().includes(lower) ||
          item.careerName.toLowerCase().includes(lower) ||
          (item.assignedTeacher &&
            `${item.assignedTeacher.firstName} ${item.assignedTeacher.lastName}`
              .toLowerCase()
              .includes(lower)) ||
          item.classroom.toLowerCase().includes(lower);
        if (!match) return false;
      }

      return true;
    });
  }, [matrixItems, selectedGroupId, selectedCareer, selectedModule, statusFilter, searchTerm]);

  // Agrupar filas filtradas por Grupo y Módulo
  const groupedRows = useMemo(() => {
    const map = new Map<
      string,
      {
        groupId: string;
        groupName: string;
        groupHeader: string;
        careerName: string;
        modulo: number;
        turno: string;
        items: any[];
      }
    >();

    filteredItems.forEach(item => {
      const groupKey = `${item.groupId}_M${item.modulo}`;
      if (!map.has(groupKey)) {
        map.set(groupKey, {
          groupId: item.groupId,
          groupName: item.groupName,
          groupHeader: `Grupo ${item.groupName} · ${item.cuatrimestre}° Grado`,
          careerName: item.careerName,
          modulo: item.modulo,
          turno: item.turno,
          items: [],
        });
      }
      map.get(groupKey)!.items.push(item);
    });

    return Array.from(map.entries());
  }, [filteredItems]);

  // Estadísticas rápidas
  const totalSlots = matrixItems.length;
  const assignedSlots = matrixItems.filter(i => i.assignedTeacher !== null).length;
  const pendingSlots = totalSlots - assignedSlots;
  const progressPercent =
    totalSlots > 0 ? Math.round((assignedSlots / totalSlots) * 100) : 0;

  // Exportar Sábana de Horarios a Excel (.xls)
  const handleExportExcel = () => {
    const rowsToExport = filteredItems.length > 0 ? filteredItems : matrixItems;
    const rowsHtml = rowsToExport
      .map(item => {
        const teacherName = item.assignedTeacher
          ? `${item.assignedTeacher.firstName} ${item.assignedTeacher.lastName}`
          : 'SIN ASIGNAR';
        const statusText = item.assignedTeacher ? 'Cubierta' : 'Pendiente';
        const bgStatus = item.assignedTeacher ? '#ecfdf5' : '#fff1f2';
        const colorStatus = item.assignedTeacher ? '#047857' : '#be123c';

        return `
        <tr>
          <td style="border:1px solid #cbd5e1; padding:6px;">${item.careerName}</td>
          <td style="border:1px solid #cbd5e1; padding:6px; text-align:center; font-weight:bold;">${item.groupName}</td>
          <td style="border:1px solid #cbd5e1; padding:6px; text-align:center;">${item.cuatrimestre}°</td>
          <td style="border:1px solid #cbd5e1; padding:6px; text-align:center;">Módulo ${item.modulo}</td>
          <td style="border:1px solid #cbd5e1; padding:6px; text-align:center;">${item.turno}</td>
          <td style="border:1px solid #cbd5e1; padding:6px; text-align:center;">${item.subjectCode || '-'}</td>
          <td style="border:1px solid #cbd5e1; padding:6px; font-weight:bold;">${item.subjectName}</td>
          <td style="border:1px solid #cbd5e1; padding:6px; text-align:center;">${DAYS_OF_WEEK[item.scheduleDay] || '-'}</td>
          <td style="border:1px solid #cbd5e1; padding:6px; text-align:center;">${item.startTime} - ${item.endTime}</td>
          <td style="border:1px solid #cbd5e1; padding:6px; text-align:center;">${item.classroom}</td>
          <td style="border:1px solid #cbd5e1; padding:6px;">${teacherName}</td>
          <td style="border:1px solid #cbd5e1; padding:6px; text-align:center;">${item.isFusion ? 'Sí (Fusionada)' : 'No'}</td>
          <td style="border:1px solid #cbd5e1; padding:6px; text-align:center; background-color:${bgStatus}; color:${colorStatus}; font-weight:bold;">${statusText}</td>
        </tr>
      `;
      })
      .join('');

    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="utf-8" /></head>
      <body>
        <table style="border-collapse:collapse; font-family:Arial, sans-serif; font-size:12px;">
          <thead>
            <tr>
              <th colspan="13" style="background-color:#061266; color:#ffffff; font-size:15px; padding:10px; text-align:left;">
                SÁBANA GENERAL DE HORARIOS Y ASIGNACIONES DOCENTES — CICLO ${academicYear}
              </th>
            </tr>
            <tr style="background-color:#1e293b; color:#ffffff; font-weight:bold;">
              <th style="border:1px solid #cbd5e1; padding:8px;">Carrera</th>
              <th style="border:1px solid #cbd5e1; padding:8px;">Grupo</th>
              <th style="border:1px solid #cbd5e1; padding:8px;">Grado</th>
              <th style="border:1px solid #cbd5e1; padding:8px;">Módulo</th>
              <th style="border:1px solid #cbd5e1; padding:8px;">Turno</th>
              <th style="border:1px solid #cbd5e1; padding:8px;">Clave</th>
              <th style="border:1px solid #cbd5e1; padding:8px;">Materia</th>
              <th style="border:1px solid #cbd5e1; padding:8px;">Día</th>
              <th style="border:1px solid #cbd5e1; padding:8px;">Horario</th>
              <th style="border:1px solid #cbd5e1; padding:8px;">Aula</th>
              <th style="border:1px solid #cbd5e1; padding:8px;">Docente Asignado</th>
              <th style="border:1px solid #cbd5e1; padding:8px;">Fusión</th>
              <th style="border:1px solid #cbd5e1; padding:8px;">Estado</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob(['\ufeff', html], {
      type: 'application/vnd.ms-excel;charset=utf-8',
    });
    saveAs(blob, `Sabana_Horarios_${academicYear}.xls`);
  };

  // Verificar estado de disponibilidad y choques de un maestro para un día y hora específicos
  const evaluateTeacherForSlot = (teacherId: string, item: any) => {
    const hasAvailability = teacherAvailability.some(
      av =>
        av.teacherId === teacherId &&
        av.dayOfWeek === item.scheduleDay &&
        av.isAvailable &&
        (!item.startTime || !av.startTime || av.startTime <= item.startTime) &&
        (!item.endTime || !av.endTime || av.endTime >= item.endTime)
    );

    const conflictingClass = assignments.find(
      a =>
        a.teacherId === teacherId &&
        a.scheduleDay === item.scheduleDay &&
        a.id !== item.existingAssignment?.id &&
        (!item.fusionGroupId || a.fusionGroupId !== item.fusionGroupId) &&
        a.startTime &&
        item.startTime &&
        !(item.endTime <= a.startTime || item.startTime >= a.endTime)
    );

    return { hasAvailability, conflictingClass };
  };

  // Obtener todos los bloques de disponibilidad que un maestro envió desde su Portal Docente
  const getTeacherAvailabilityBlocks = (teacherId: string) => {
    return teacherAvailability
      .filter(av => av.teacherId === teacherId && av.isAvailable)
      .sort((a, b) => a.dayOfWeek - b.dayOfWeek || (a.startTime || '').localeCompare(b.startTime || ''));
  };

  // Calcular un bloque libre de 1h30m dentro de un rango disponible del maestro (evitando choques con otras clases suyas)
  const findFreeSlotInBlock = (teacherId: string, block: any, currentAssignmentId?: string) => {
    const [bh, bm] = (block.startTime || '08:00').split(':').map(Number);
    const [eh, em] = (block.endTime || '13:00').split(':').map(Number);
    const blockStartMin = bh * 60 + bm;
    const blockEndMin = eh * 60 + em;

    const teacherDayClasses = assignments.filter(
      a =>
        a.teacherId === teacherId &&
        a.scheduleDay === block.dayOfWeek &&
        a.id !== currentAssignmentId &&
        a.startTime &&
        a.endTime
    );

    const toMin = (t: string) => {
      const [h, m] = t.split(':').map(Number);
      return h * 60 + m;
    };
    const toStr = (mins: number) => {
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    };

    // Probar bloques de 90 min (o lo que quepa en el bloque) avanzando de 30 en 30 min
    const duration = Math.min(90, Math.max(60, blockEndMin - blockStartMin));
    for (let start = blockStartMin; start + duration <= blockEndMin; start += 30) {
      const end = start + duration;
      const hasConflict = teacherDayClasses.some(c => {
        const cs = toMin(c.startTime);
        const ce = toMin(c.endTime);
        return !(end <= cs || start >= ce);
      });
      if (!hasConflict) {
        return {
          scheduleDay: block.dayOfWeek,
          startTime: toStr(start),
          endTime: toStr(end),
        };
      }
    }

    return {
      scheduleDay: block.dayOfWeek,
      startTime: block.startTime || '08:00',
      endTime: block.endTime || '09:30',
    };
  };

  // Recomendaciones de maestros ordenadas por disponibilidad en ese día/hora
  const getTeacherRecommendations = (item: any) => {
    const activeTeachers = teachers.filter(t => t.contractStatus !== 'inactive');

    return activeTeachers
      .map(teacher => {
        const { hasAvailability, conflictingClass } = evaluateTeacherForSlot(
          teacher.id,
          item
        );
        const allBlocks = getTeacherAvailabilityBlocks(teacher.id);
        let score = 0;
        if (hasAvailability) score += 60;
        else if (allBlocks.length > 0) score += 30;
        if (!conflictingClass) score += 40;

        return {
          teacher,
          hasAvailability,
          conflictingClass,
          allBlocks,
          score,
        };
      })
      .sort((a, b) => b.score - a.score);
  };

  // Guardar o actualizar cualquier campo de la fila (Profesor, Día, Hora Inicio, Hora Fin o Aula)
  const handleSaveRowField = async (
    item: any,
    updates: Partial<{
      teacherId: string;
      scheduleDay: number;
      startTime: string;
      endTime: string;
      classroom: string;
    }>
  ) => {
    const targetTeacherId =
      updates.teacherId !== undefined
        ? updates.teacherId
        : item.assignedTeacher?.id;

    if (!targetTeacherId) {
      alert('Primero selecciona un profesor para guardar el día y horario de esta clase.');
      return;
    }

    setOpenSelectorKey(null);
    setSavingKey(item.rowKey);

    const success = await onAssign({
      id: item.existingAssignment?.id,
      teacherId: targetTeacherId,
      subjectId: item.subjectId,
      groupId: item.groupId,
      scheduleDay:
        updates.scheduleDay !== undefined ? updates.scheduleDay : item.scheduleDay,
      startTime: updates.startTime !== undefined ? updates.startTime : item.startTime,
      endTime: updates.endTime !== undefined ? updates.endTime : item.endTime,
      classroom: updates.classroom !== undefined ? updates.classroom : item.classroom,
      modulo: item.modulo,
      cuatrimestre: item.cuatrimestre,
      academicYear: item.academicYear,
    });

    setSavingKey(null);
    if (success) {
      setLastSavedKey(item.rowKey);
      if (onRefreshData) onRefreshData();
      setTimeout(() => setLastSavedKey(null), 2000);
    }
  };

  const handleRemoveAssignment = async (item: any) => {
    if (!item.existingAssignment) return;
    setSavingKey(item.rowKey);
    await onUnassign(item.existingAssignment);
    if (onRefreshData) onRefreshData();
    setSavingKey(null);
  };

  return (
    <div className="space-y-6">
      {/* ================= BARRA SUPERIOR DE PROGRESO Y FILTROS ================= */}
      <div className="bg-white rounded-xl p-5 shadow-xs border border-gray-200">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-gray-100">
          <div>
            <h2 className="text-lg font-bold text-[#1e5a99]">
              Asignación de Días, Horas y Aulas por Grupo
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Sincronizado en tiempo real con <strong>1. Maestros</strong> (disponibilidad) y{' '}
              <strong>2. Grupos</strong> (materias y profesores asignados).
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <div className="px-3.5 py-1.5 bg-gray-50 rounded-lg border border-gray-200 text-center">
              <span className="text-[10px] text-gray-400 font-bold block">TOTAL MATERIAS</span>
              <span className="text-lg font-extrabold text-gray-800">{totalSlots}</span>
            </div>
            <div className="px-3.5 py-1.5 bg-emerald-50 rounded-lg border border-emerald-200 text-center">
              <span className="text-[10px] text-emerald-600 font-bold block">CON HORARIO</span>
              <span className="text-lg font-extrabold text-emerald-700">{assignedSlots}</span>
            </div>
            <div className="px-3.5 py-1.5 bg-rose-50 rounded-lg border border-rose-200 text-center">
              <span className="text-[10px] text-rose-500 font-bold block">PENDIENTES</span>
              <span className="text-lg font-extrabold text-rose-600">{pendingSlots}</span>
            </div>

            <button
              onClick={handleExportExcel}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer"
              title="Descargar Sábana de Horarios en formato Excel (.xls)"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Exportar Excel (.xls)
            </button>
          </div>
        </div>

        {/* Filtros de búsqueda */}
        <div className="pt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-1 min-w-[260px] flex-wrap">
            <div className="relative w-full max-w-xs">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Buscar materia, grupo, profesor o aula..."
                className="w-full pl-9 pr-4 py-1.5 text-xs bg-gray-50 border border-gray-300 rounded focus:bg-white focus:border-[#007bff] outline-none"
              />
            </div>

            <select
              value={selectedCareer}
              onChange={e => {
                setSelectedCareer(e.target.value);
                setSelectedGroupId('all');
              }}
              className="py-1.5 px-3 text-xs bg-white border border-gray-300 rounded font-medium text-gray-700 outline-none focus:border-[#007bff] cursor-pointer"
            >
              <option value="all">Todos los Planes de Estudio</option>
              {careersList.map(c => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={selectedModule}
              onChange={e => setSelectedModule(e.target.value)}
              className="py-1.5 px-3 text-xs bg-white border border-gray-300 rounded font-medium text-gray-700 outline-none focus:border-[#007bff] cursor-pointer"
            >
              <option value="all">Módulo 1 y 2 (Todos)</option>
              <option value="1">Solo Módulo 1</option>
              <option value="2">Solo Módulo 2</option>
            </select>
          </div>

          <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1 rounded text-xs font-semibold transition-all cursor-pointer ${
                statusFilter === 'all'
                  ? 'bg-white text-gray-900 shadow-2xs'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              Todas ({totalSlots})
            </button>
            <button
              onClick={() => setStatusFilter('pending')}
              className={`px-3 py-1 rounded text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                statusFilter === 'pending'
                  ? 'bg-rose-50 text-rose-700 shadow-2xs border border-rose-200'
                  : 'text-gray-500 hover:text-rose-600'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              Pendientes ({pendingSlots})
            </button>
            <button
              onClick={() => setStatusFilter('assigned')}
              className={`px-3 py-1 rounded text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                statusFilter === 'assigned'
                  ? 'bg-emerald-50 text-emerald-700 shadow-2xs border border-emerald-200'
                  : 'text-gray-500 hover:text-emerald-600'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Con Profesor ({assignedSlots})
            </button>
          </div>
        </div>
      </div>

      {/* ================= PANEL DIVIDIDO: TODOS LOS GRUPOS (IZQUIERDA) + HORARIOS (DERECHA) ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* COLUMNA IZQUIERDA: TODOS LOS GRUPOS SINCRONIZADOS DE "2. GRUPOS" */}
        <div className="lg:col-span-3 bg-white rounded-xl border border-gray-200 p-4 shadow-2xs h-fit">
          <div className="flex items-center justify-between pb-2 mb-3 border-b border-gray-200">
            <span className="text-xs font-bold text-[#1e5a99]">
              Grupos Registrados ({allGroupsSummary.length})
            </span>
            <Link
              href="/grupos"
              className="text-[11px] font-bold text-[#e67e22] hover:underline"
            >
              Configurar en 2. Grupos →
            </Link>
          </div>

          <div className="space-y-2 max-h-[620px] overflow-y-auto pr-1">
            {/* Opción para ver todos los grupos juntos */}
            <button
              type="button"
              onClick={() => setSelectedGroupId('all')}
              className={`w-full text-left p-2.5 rounded border text-xs transition-all cursor-pointer flex items-center justify-between ${
                selectedGroupId === 'all'
                  ? 'bg-[#f0d5c8] border-[#d97742] font-extrabold text-gray-900'
                  : 'bg-gray-50 hover:bg-gray-100 border-gray-200 text-gray-700 font-semibold'
              }`}
            >
              <span>Ver Todos los Grupos</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-white border border-gray-300 font-bold">
                {allGroupsSummary.length}
              </span>
            </button>

            {allGroupsSummary.map(g => {
              const isSelected = selectedGroupId === g.groupId;
              const isComplete = g.totalSubjs > 0 && g.assignedSubjs === g.totalSubjs;

              return (
                <div
                  key={g.groupId}
                  onClick={() => setSelectedGroupId(g.groupId)}
                  className={`p-3 rounded border transition-all cursor-pointer select-none ${
                    isSelected
                      ? 'bg-[#f0d5c8] border-[#d97742] shadow-2xs'
                      : 'bg-gray-50/90 hover:bg-gray-100/90 border-gray-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold text-[#1e6bb8] uppercase">
                      Turno: {g.turno}
                    </span>
                    <span className="text-[10px] font-bold text-gray-500">
                      {g.cuatrimestre}° Grado
                    </span>
                  </div>
                  <div
                    className={`text-xs mt-1 ${
                      isSelected ? 'font-extrabold text-gray-900' : 'font-bold text-[#c07a58]'
                    }`}
                  >
                    {g.groupName}
                  </div>
                  <div className="text-[10px] text-gray-600 truncate mt-0.5">
                    {g.careerName}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[10px]">
                    <span className="font-semibold text-gray-600">
                      Aula: <strong>{g.classroom}</strong>
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded font-bold ${
                        isComplete
                          ? 'bg-emerald-100 text-emerald-800'
                          : g.totalSubjs === 0
                            ? 'bg-gray-200 text-gray-600'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {g.assignedSubjs}/{g.totalSubjs} asignadas
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* COLUMNA DERECHA: ORGANIZADOR DE DÍAS, HORAS Y CHOQUES */}
        <div className="lg:col-span-9 space-y-5">
          {groupedRows.length === 0 ? (
            <div className="bg-white rounded-xl p-10 text-center border border-dashed border-gray-300">
              <BookOpen className="w-10 h-10 mx-auto text-gray-300 mb-2" />
              <h3 className="text-sm font-bold text-gray-700">
                Este grupo aún no tiene materias cargadas o no coincide con el filtro
              </h3>
              <p className="text-xs text-gray-500 mt-1 mb-4">
                Puedes cargar o editar las materias de este grupo directamente en la sección 2. Grupos.
              </p>
              <Link
                href="/grupos"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#007bff] hover:bg-blue-600 text-white text-xs font-bold"
              >
                Ir a 2. Grupos para configurar materias <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            groupedRows.map(([groupKey, groupData]) => (
              <div
                key={groupKey}
                className="bg-white rounded-xl shadow-2xs border border-gray-200 overflow-hidden"
              >
                {/* Cabecera del Grupo y Módulo */}
                <div className="bg-[#007bff] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="px-2 py-0.5 rounded bg-white text-[#007bff] font-extrabold text-xs">
                      Módulo {groupData.modulo}
                    </span>
                    <span className="font-extrabold text-sm uppercase">
                      {groupData.groupHeader}
                    </span>
                    <span className="text-blue-100 text-xs">
                      — {groupData.careerName} ({groupData.turno})
                    </span>
                  </div>

                  <span className="text-xs font-bold bg-white/15 px-2.5 py-0.5 rounded">
                    {groupData.items.filter(i => i.assignedTeacher).length} de{' '}
                    {groupData.items.length} con horario activo
                  </span>
                </div>

                {/* Tabla de Asignación de Días, Horas y Validación de Disponibilidad */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-gray-100 text-[11px] font-bold uppercase text-gray-600 border-b border-gray-200">
                        <th className="py-2.5 px-4 w-[24%]">Materia</th>
                        <th className="py-2.5 px-3 w-[25%]">
                          Profesor (Sincronizado con Grupos)
                        </th>
                        <th className="py-2.5 px-2.5 w-[14%]">Día de Clase</th>
                        <th className="py-2.5 px-2.5 w-[18%]">
                          Horario (Inicio - Fin)
                        </th>
                        <th className="py-2.5 px-2 w-[9%]">Aula</th>
                        <th className="py-2.5 px-3 w-[10%] text-right">
                          Disponibilidad
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {groupData.items.map(item => {
                        const isAssigned = item.assignedTeacher !== null;
                        const isSaving = savingKey === item.rowKey;
                        const isJustSaved = lastSavedKey === item.rowKey;
                        const isOpen = openSelectorKey === item.rowKey;
                        const recommendations = isOpen
                          ? getTeacherRecommendations(item)
                          : [];
                        const canBeFused =
                          !item.isFusion &&
                          fusionCandidatesSet.has(
                            `${item.subjectName.trim().toLowerCase()}_${item.modulo}`
                          );

                        const slotEval = isAssigned
                          ? evaluateTeacherForSlot(item.assignedTeacher.id, item)
                          : null;

                        return (
                          <tr
                            key={item.rowKey}
                            className={`hover:bg-blue-50/30 transition-colors ${
                              isJustSaved
                                ? 'bg-emerald-50/60'
                                : isAssigned
                                  ? 'bg-white'
                                  : 'bg-amber-50/20'
                            }`}
                          >
                            {/* 1. Materia */}
                            <td className="py-3 px-4">
                              <div className="font-bold text-gray-800 uppercase leading-snug">
                                {item.subjectName}
                              </div>
                              <div className="flex items-center gap-1.5 flex-wrap mt-1">
                                {item.subjectCode && (
                                  <span className="text-[10px] font-mono text-gray-400">
                                    {item.subjectCode}
                                  </span>
                                )}
                                {item.isFusion && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                    <LinkIcon className="w-2.5 h-2.5" /> Fusionada
                                  </span>
                                )}
                                {canBeFused && (
                                  <Link
                                    href="/fusion-grupos"
                                    className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 px-2 py-0.5 rounded border border-indigo-200"
                                  >
                                    <Sparkles className="w-2.5 h-2.5" /> Fusionar
                                  </Link>
                                )}
                              </div>
                            </td>

                            {/* 2. Profesor (Sincronizado con 2. Grupos y 1. Maestros + Bloques de Disponibilidad Enviados) */}
                            <td className="py-3 px-3 relative">
                              {isSaving ? (
                                <span className="text-xs font-bold text-blue-600 animate-pulse">
                                  Guardando horario...
                                </span>
                              ) : isAssigned ? (
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between gap-1.5 bg-blue-50/80 border border-blue-200 rounded px-2.5 py-1.5">
                                    <span className="font-bold text-gray-900 truncate uppercase">
                                      {item.assignedTeacher.firstName}{' '}
                                      {item.assignedTeacher.lastName}
                                    </span>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setOpenSelectorKey(isOpen ? null : item.rowKey)
                                        }
                                        className="p-0.5 hover:bg-blue-200/60 rounded text-blue-700 cursor-pointer"
                                        title="Cambiar profesor"
                                      >
                                        <ChevronDown className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveAssignment(item)}
                                        className="p-0.5 hover:bg-rose-100 rounded text-rose-500 cursor-pointer"
                                        title="Quitar profesor"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>

                                  {/* Chips de los horarios disponibles enviados por el docente desde su Portal */}
                                  {(() => {
                                    const tBlocks = getTeacherAvailabilityBlocks(
                                      item.assignedTeacher.id
                                    );
                                    if (tBlocks.length === 0) {
                                      return (
                                        <div className="text-[10px] text-amber-600 font-medium">
                                          Sin disponibilidad enviada en Portal Docente
                                        </div>
                                      );
                                    }
                                    return (
                                      <div className="flex flex-wrap items-center gap-1">
                                        <span className="text-[10px] font-bold text-gray-500">
                                          Disp. docente:
                                        </span>
                                        {tBlocks.map((b: any) => {
                                          const isMatchingDay =
                                            item.scheduleDay === b.dayOfWeek &&
                                            item.startTime >= b.startTime &&
                                            item.endTime <= b.endTime;
                                          return (
                                            <button
                                              key={b.id}
                                              type="button"
                                              onClick={() => {
                                                const slot = findFreeSlotInBlock(
                                                  item.assignedTeacher.id,
                                                  b,
                                                  item.existingAssignment?.id
                                                );
                                                handleSaveRowField(item, slot);
                                              }}
                                              className={`text-[10px] px-1.5 py-0.5 rounded border font-semibold transition-colors cursor-pointer ${
                                                isMatchingDay
                                                  ? 'bg-emerald-600 text-white border-emerald-700'
                                                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                                              }`}
                                              title="Haz clic para acomodar automáticamente esta materia dentro de este bloque disponible del maestro"
                                            >
                                              {DAYS_OF_WEEK[b.dayOfWeek]?.slice(0, 3)}{' '}
                                              {b.startTime}-{b.endTime}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    );
                                  })()}
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenSelectorKey(isOpen ? null : item.rowKey)
                                  }
                                  className="px-3 py-1.5 rounded border border-blue-300 bg-white hover:bg-blue-50 text-[#007bff] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                                >
                                  <User className="w-3.5 h-3.5" />
                                  <span>+ Asignar Profesor</span>
                                  <ChevronDown className="w-3 h-3" />
                                </button>
                              )}

                              {/* Dropdown de selección de Profesor con todos sus bloques de disponibilidad */}
                              {isOpen && (
                                <div className="absolute left-3 top-12 z-50 w-80 bg-white rounded-lg shadow-2xl border border-gray-300 overflow-hidden">
                                  <div className="bg-[#007bff] text-white px-3 py-2 flex items-center justify-between text-xs font-bold">
                                    <span>Seleccionar Profesor (con Disponibilidad)</span>
                                    <button
                                      type="button"
                                      onClick={() => setOpenSelectorKey(null)}
                                      className="text-white/80 hover:text-white cursor-pointer"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                  <div className="max-h-64 overflow-y-auto divide-y divide-gray-100">
                                    {recommendations.map(
                                      ({
                                        teacher,
                                        hasAvailability,
                                        conflictingClass,
                                        allBlocks,
                                      }) => (
                                        <button
                                          key={teacher.id}
                                          type="button"
                                          onClick={() => {
                                            // Si el maestro tiene bloques disponibles y el día actual no coincide, acomodarlo automáticamente en su primer bloque libre
                                            if (
                                              !hasAvailability &&
                                              allBlocks &&
                                              allBlocks.length > 0
                                            ) {
                                              const autoSlot = findFreeSlotInBlock(
                                                teacher.id,
                                                allBlocks[0],
                                                item.existingAssignment?.id
                                              );
                                              handleSaveRowField(item, {
                                                teacherId: teacher.id,
                                                ...autoSlot,
                                              });
                                            } else {
                                              handleSaveRowField(item, {
                                                teacherId: teacher.id,
                                              });
                                            }
                                          }}
                                          className="w-full text-left px-3 py-2.5 hover:bg-blue-50 flex items-start justify-between gap-2 cursor-pointer"
                                        >
                                          <div className="truncate flex-1">
                                            <div className="font-bold text-gray-800 uppercase truncate">
                                              {teacher.firstName} {teacher.lastName}
                                            </div>
                                            <div className="text-[10px] mt-0.5">
                                              {conflictingClass ? (
                                                <span className="text-rose-600 font-semibold block">
                                                  ⚠ Ocupado el {DAYS_OF_WEEK[item.scheduleDay]} ({conflictingClass.startTime})
                                                </span>
                                              ) : hasAvailability ? (
                                                <span className="text-emerald-600 font-semibold block">
                                                  ✓ Disponible en el horario actual ({DAYS_OF_WEEK[item.scheduleDay]})
                                                </span>
                                              ) : null}

                                              {allBlocks && allBlocks.length > 0 ? (
                                                <span className="text-emerald-700 font-medium block truncate mt-0.5">
                                                  Disp:{' '}
                                                  {allBlocks
                                                    .map(
                                                      (b: any) =>
                                                        `${DAYS_OF_WEEK[b.dayOfWeek]?.slice(0, 3)} ${b.startTime}-${b.endTime}`
                                                    )
                                                    .join(' · ')}
                                                </span>
                                              ) : (
                                                <span className="text-gray-400 block">
                                                  Sin disponibilidad enviada en Portal
                                                </span>
                                              )}
                                            </div>
                                          </div>
                                          {item.assignedTeacher?.id === teacher.id && (
                                            <Check className="w-4 h-4 text-[#007bff] shrink-0 mt-1" />
                                          )}
                                        </button>
                                      )
                                    )}
                                  </div>
                                </div>
                              )}
                            </td>

                            {/* 3. Día de Clase (Selector directo en la fila) */}
                            <td className="py-3 px-2.5">
                              <select
                                value={item.scheduleDay}
                                onChange={e =>
                                  handleSaveRowField(item, {
                                    scheduleDay: Number(e.target.value),
                                  })
                                }
                                className="w-full border border-gray-300 rounded px-2 py-1.5 text-xs font-bold text-[#1e5a99] bg-white focus:border-[#007bff] outline-none cursor-pointer"
                              >
                                {DAYS_OF_WEEK.map((dayName, dIdx) => (
                                  <option key={dIdx} value={dIdx}>
                                    {dayName}
                                  </option>
                                ))}
                              </select>
                            </td>

                            {/* 4. Horario: Hora Inicio y Hora Fin (Editable directo en la fila) */}
                            <td className="py-3 px-2.5">
                              <div className="flex items-center gap-1">
                                <input
                                  key={`start_${item.rowKey}_${item.startTime}`}
                                  type="time"
                                  defaultValue={item.startTime}
                                  onBlur={e => {
                                    if (e.target.value && e.target.value !== item.startTime) {
                                      handleSaveRowField(item, {
                                        startTime: e.target.value,
                                      });
                                    }
                                  }}
                                  className="border border-gray-300 rounded px-1.5 py-1 text-xs font-mono text-gray-800 bg-white focus:border-[#007bff] outline-none w-[82px]"
                                />
                                <span className="text-gray-400">-</span>
                                <input
                                  key={`end_${item.rowKey}_${item.endTime}`}
                                  type="time"
                                  defaultValue={item.endTime}
                                  onBlur={e => {
                                    if (e.target.value && e.target.value !== item.endTime) {
                                      handleSaveRowField(item, {
                                        endTime: e.target.value,
                                      });
                                    }
                                  }}
                                  className="border border-gray-300 rounded px-1.5 py-1 text-xs font-mono text-gray-800 bg-white focus:border-[#007bff] outline-none w-[82px]"
                                />
                              </div>
                            </td>

                            {/* 5. Aula (Sincronizada con Gestión de Catálogos) */}
                            <td className="py-3 px-2">
                              <select
                                value={item.classroom}
                                onChange={e =>
                                  handleSaveRowField(item, {
                                    classroom: e.target.value,
                                  })
                                }
                                className="w-full border border-gray-300 rounded px-2 py-1.5 text-xs font-mono font-bold text-gray-700 bg-white focus:border-[#007bff] outline-none cursor-pointer"
                              >
                                {!item.classroom && (
                                  <option value="">Sin aula</option>
                                )}
                                {item.classroom && !catalogClassrooms.includes(item.classroom) && (
                                  <option value={item.classroom}>
                                    {item.classroom} (fuera de catálogo)
                                  </option>
                                )}
                                {catalogClassrooms.map(room => (
                                  <option key={room} value={room}>
                                    {room}
                                  </option>
                                ))}
                              </select>
                            </td>

                            {/* 6. Semáforo de Disponibilidad y Choques */}
                            <td className="py-3 px-3 text-right">
                              {!isAssigned ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-1 rounded border border-amber-200">
                                  Sin profesor
                                </span>
                              ) : slotEval?.conflictingClass ? (
                                <span
                                  className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-1 rounded border border-rose-200"
                                  title={`Choque con otra clase a las ${slotEval.conflictingClass.startTime}`}
                                >
                                  <AlertCircle className="w-3 h-3" /> Choque
                                </span>
                              ) : slotEval?.hasAvailability ? (
                                <span
                                  className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded border border-emerald-200"
                                  title="Coincide con la disponibilidad verde del maestro"
                                >
                                  <CheckCircle2 className="w-3 h-3" /> Disponible
                                </span>
                              ) : (
                                <span
                                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-700 bg-blue-50 px-2 py-1 rounded border border-blue-200"
                                  title="Asignada (el docente no registró disponibilidad específica ese día)"
                                >
                                  <Check className="w-3 h-3" /> Asignada
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
