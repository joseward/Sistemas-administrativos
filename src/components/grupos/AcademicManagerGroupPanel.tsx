'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { DAYS_OF_WEEK } from '@/lib/mockData';
import {
  Clock,
  Calendar,
  Pencil,
  UserPlus,
  RefreshCw,
  Video,
  Trash2,
  Save,
  Plus,
  Check,
  X,
  TrendingUp,
  Copy,
  Edit3,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

interface AcademicManagerGroupPanelProps {
  groupData: any;
  teachers: any[];
  subjects: any[];
  classrooms: any[];
  bimestres?: Array<{ value: number; label: string }>;
  teacherAvailability?: any[];
  allAssignments?: any[];
  onRefresh: () => void;
  onCloneTemplate?: (template: any, group: any) => void;
  onEditTemplate?: (template: any) => void;
  onPromoteGroup?: (group: any, template: any) => void;
  onRemoveTemplate?: (templateId: string) => void;
  onDeleteGroup?: (groupId: string, groupName: string) => void;
  onAddSubjectToTemplate?: (templateId: string, subjectId: string) => void;
  onRemoveSubjectFromTemplate?: (assignmentId: string, templateId: string, subjectId: string) => void;
}

interface AssignFormRow {
  include: boolean;
  subjectId: string;
  subjectName: string;
  classroom: string;
  prioridad: string;
  sesionesSemana: string;
  horasSemana: string;
  sesionesDia: string;
  asistenciaEmpleados: boolean;
  etapaModular: string;
  scheduleDay: number;
  startTime: string;
  endTime: string;
  existingAssignmentId?: string;
}

export function AcademicManagerGroupPanel({
  groupData,
  teachers,
  subjects,
  classrooms,
  bimestres = [],
  teacherAvailability = [],
  allAssignments = [],
  onRefresh,
  onCloneTemplate,
  onEditTemplate,
  onPromoteGroup,
  onRemoveTemplate,
  onDeleteGroup,
  onAddSubjectToTemplate,
  onRemoveSubjectFromTemplate,
}: AcademicManagerGroupPanelProps) {
  // Modo del panel derecho:
  // 'overview' = Foto 3 y 4 (Tutor del grupo + Materias sin asignar [Botón naranja Asignar] + Materias asignadas [6 botones Opciones])
  // 'assign' = Foto 2 (Formulario azul con Profesor + casilla Incluir + Aula + Sesiones + Horas + Etapa modular + Regresar / Guardar)
  // 'schedule-preview' = Modal/Vista de "Ver horarios" del grupo
  const [panelMode, setPanelMode] = useState<'overview' | 'assign'>('overview');
  const [showScheduleModal, setShowScheduleModal] = useState(false);

  // Tutor del grupo (guardado en localStorage por groupId para persistencia inmediata)
  const [tutorName, setTutorName] = useState('');
  const [tutorSavedMsg, setTutorSavedMsg] = useState(false);
  const [isTutorListOpen, setIsTutorListOpen] = useState(false);

  // Estado para el modo 'assign' (Foto 2)
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [teacherSearch, setTeacherSearch] = useState('');
  const [isTeacherListOpen, setIsTeacherListOpen] = useState(false);
  const [assignRows, setAssignRows] = useState<AssignFormRow[]>([]);
  const [isSavingAssign, setIsSavingAssign] = useState(false);

  // Estado para editar horario/día o profesor de una materia individual desde los 6 botones de "Opciones" (Foto 3)
  const [editingRowModal, setEditingRowModal] = useState<{
    mode: 'edit' | 'teacher' | 'schedule';
    item: any;
  } | null>(null);
  const [modalTeacherId, setModalTeacherId] = useState('');
  const [modalClassroom, setModalClassroom] = useState('');
  const [modalModulo, setModalModulo] = useState<number>(1);
  const [modalDay, setModalDay] = useState<number>(0);
  const [modalStartTime, setModalStartTime] = useState('08:00');
  const [modalEndTime, setModalEndTime] = useState('09:30');
  const [isSavingModal, setIsSavingModal] = useState(false);

  // Agregar nueva materia del catálogo al grupo
  const [isAddingCatalogSubject, setIsAddingCatalogSubject] = useState(false);
  const [targetModuleForNewSubject, setTargetModuleForNewSubject] = useState<number>(1);

  const moduleOptions = useMemo(() => {
    if (bimestres.length > 0) return bimestres;
    return [
      { value: 1, label: 'Módulo 1' },
      { value: 2, label: 'Módulo 2' },
    ];
  }, [bimestres]);

  // Metadatos adicionales por materia (sesiones/horas/asistencia guardados en localStorage)
  const [extraMeta, setExtraMeta] = useState<
    Record<
      string,
      {
        sesionesSemana: string;
        horasSemana: string;
        sesionesDia: string;
        asistencia: boolean;
      }
    >
  >({});

  useEffect(() => {
    setPanelMode('overview');
    if (typeof window !== 'undefined' && groupData?.groupId) {
      const savedTutor = localStorage.getItem(`aztlan_tutor_${groupData.groupId}`) || '';
      setTutorName(savedTutor);
      try {
        const savedMeta = localStorage.getItem(`aztlan_meta_${groupData.groupId}`);
        if (savedMeta) setExtraMeta(JSON.parse(savedMeta));
        else setExtraMeta({});
      } catch {
        setExtraMeta({});
      }
    }
  }, [groupData?.groupId]);

  const handleSaveTutor = () => {
    if (typeof window !== 'undefined' && groupData?.groupId) {
      localStorage.setItem(`aztlan_tutor_${groupData.groupId}`, tutorName);
      setTutorSavedMsg(true);
      setTimeout(() => setTutorSavedMsg(false), 2000);
    }
  };

  // Consolidar todas las materias del grupo (todos los módulos dinámicos)
  const allGroupSubjectItems = useMemo(() => {
    if (!groupData) return [];
    const list: Array<{
      key: string;
      subjectId: string;
      subjectName: string;
      subjectCode: string;
      modulo: number;
      templateId: string;
      classroom: string;
      turno: string;
      assignment: any;
      teacher: any | null;
      scheduleDay: number;
      startTime: string;
      endTime: string;
    }> = [];

    const modNums = Object.keys(groupData.modules || {})
      .map(Number)
      .filter(n => !Number.isNaN(n))
      .sort((a, b) => a - b);

    modNums.forEach(modNum => {
      const modEntry = groupData.modules[modNum];
      if (!modEntry || !modEntry.template) return;
      const tpl = modEntry.template;

      (modEntry.assignments || []).forEach((a: any) => {
        const subj = subjects.find((s: any) => s.id === a.subjectId);
        const teacherObj = a.teacherId
          ? teachers.find((t: any) => t.id === a.teacherId) || null
          : null;

        let defaultDay = 0;
        const turnoUp = (tpl.turno || '').toUpperCase();
        if (turnoUp.includes('SABAT')) defaultDay = 5;
        else if (turnoUp.includes('DOM')) defaultDay = 6;
        else if (turnoUp.includes('VIERNES')) defaultDay = 4;

        list.push({
          key: `${groupData.groupId}_${modNum}_${a.subjectId}`,
          subjectId: a.subjectId,
          subjectName: subj?.name || 'Asignatura',
          subjectCode: subj?.code || '',
          modulo: modNum,
          templateId: tpl.id,
          classroom: a.classroom || tpl.classroom || classrooms[0]?.name || '',
          turno: tpl.turno || groupData.group?.modality || 'MATUTINO',
          assignment: a,
          teacher: teacherObj,
          scheduleDay:
            a.scheduleDay !== undefined && a.scheduleDay !== null && a.scheduleDay >= 0
              ? a.scheduleDay
              : defaultDay,
          startTime: a.startTime || tpl.startTime || '08:00',
          endTime: a.endTime || tpl.endTime || '09:30',
        });
      });
    });

    return list;
  }, [groupData, subjects, teachers]);

  // Dividir en "Materias sin asignar" (Foto 4) y "Materias asignadas" (Foto 3)
  const unassignedItems = useMemo(() => {
    return allGroupSubjectItems.filter(item => !item.teacher);
  }, [allGroupSubjectItems]);

  const assignedItems = useMemo(() => {
    return allGroupSubjectItems.filter(item => item.teacher !== null);
  }, [allGroupSubjectItems]);

  const primaryTemplate = useMemo(() => {
    const entries = Object.values(groupData?.modules || {}) as any[];
    return entries.find(m => Boolean(m?.template))?.template || null;
  }, [groupData]);

  // Materias del catálogo de esta carrera que aún no están en el grupo (o todas las del catálogo si la carrera aún no tiene materias propias)
  const unaddedCatalogSubjects = useMemo(() => {
    if (!groupData) return [];
    const existingIds = new Set(allGroupSubjectItems.map(i => i.subjectId));
    const careerSubjs = subjects.filter(
      (s: any) => s.careerId === groupData.group.careerId && !existingIds.has(s.id)
    );
    return careerSubjs.length > 0
      ? careerSubjs
      : subjects.filter((s: any) => !existingIds.has(s.id));
  }, [groupData, allGroupSubjectItems, subjects]);

  // Preparar el formulario "Asignar" (Foto 2) al hacer clic en el botón naranja "Asignar"
  const handleOpenAssignView = (preselectSubjectId?: string) => {
    // Mostrar las materias sin asignar (o todas si ya están asignadas y quieren reasignar varias)
    const sourceItems =
      unassignedItems.length > 0 ? unassignedItems : allGroupSubjectItems;

    const rows: AssignFormRow[] = sourceItems.map((item, idx) => {
      const meta = extraMeta[item.subjectId];
      return {
        include: preselectSubjectId
          ? item.subjectId === preselectSubjectId
          : idx === 0 || sourceItems.length === 1,
        subjectId: item.subjectId,
        subjectName: item.subjectName,
        classroom: item.classroom || classrooms[0]?.name || '',
        prioridad: '',
        sesionesSemana: meta?.sesionesSemana || '1',
        horasSemana: meta?.horasSemana || '2',
        sesionesDia: meta?.sesionesDia || '1',
        asistenciaEmpleados: meta?.asistencia ?? true,
        etapaModular: String(item.modulo),
        scheduleDay: item.scheduleDay,
        startTime: item.startTime || '08:00',
        endTime: item.endTime || '09:30',
        existingAssignmentId:
          item.assignment?.id && !String(item.assignment.id).startsWith('unassigned-')
            ? item.assignment.id
            : undefined,
      };
    });

    setAssignRows(rows);
    setSelectedTeacherId('');
    setTeacherSearch('');
    setPanelMode('assign');
  };

  // Filtrar profesores en el buscador de "Profesor" (Foto 2)
  const filteredTeachersList = useMemo(() => {
    const q = teacherSearch.trim().toLowerCase();
    const active = teachers.filter((t: any) => t.contractStatus !== 'inactive');
    if (!q) return active;
    return active.filter((t: any) =>
      `${t.firstName} ${t.lastName}`.toLowerCase().includes(q)
    );
  }, [teachers, teacherSearch]);

  // Guardar las materias marcadas con "Incluir" para el Profesor seleccionado (Botón verde agua "Guardar" de Foto 2)
  const handleSaveBatchAssign = async () => {
    if (!selectedTeacherId) {
      alert('Por favor ingresa o selecciona el nombre del Profesor que impartirá las clases.');
      return;
    }
    const includedRows = assignRows.filter(r => r.include);
    if (includedRows.length === 0) {
      alert('Marca la casilla "Incluir" en al menos una asignatura para asignarla.');
      return;
    }

    setIsSavingAssign(true);
    try {
      const updatedMeta = { ...extraMeta };

      // Bloques de disponibilidad que el profesor seleccionado envió desde su Portal Docente
      const teacherBlocks = teacherAvailability
        .filter((av: any) => av.teacherId === selectedTeacherId && av.isAvailable)
        .sort(
          (a: any, b: any) =>
            a.dayOfWeek - b.dayOfWeek ||
            (a.startTime || '').localeCompare(b.startTime || '')
        );

      for (let idx = 0; idx < includedRows.length; idx++) {
        const row = includedRows[idx];
        const targetMod = Number(row.etapaModular) || 1;

        // Si el profesor tiene disponibilidad enviada, acomodar automáticamente la clase dentro de sus días/horas disponibles
        let autoDay = Number(row.scheduleDay);
        let autoStart = row.startTime || '08:00';
        let autoEnd = row.endTime || '09:30';

        if (teacherBlocks.length > 0) {
          const chosenBlock = teacherBlocks[idx % teacherBlocks.length];
          autoDay = chosenBlock.dayOfWeek;
          const [bh, bm] = (chosenBlock.startTime || '08:00').split(':').map(Number);
          const [eh, em] = (chosenBlock.endTime || '13:00').split(':').map(Number);
          const blockStartMin = bh * 60 + bm;
          const blockEndMin = eh * 60 + em;
          const offsetMin = Math.floor(idx / teacherBlocks.length) * 90;
          const startMin =
            blockStartMin + offsetMin + 60 <= blockEndMin
              ? blockStartMin + offsetMin
              : blockStartMin;
          const endMin = Math.min(startMin + 90, blockEndMin);
          const toTime = (m: number) =>
            `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
          autoStart = toTime(startMin);
          autoEnd = toTime(endMin);
        }

        // Si el usuario cambió la Etapa Modular (ej. de Módulo 1 a Módulo 2), asegurarnos que la materia esté en la plantilla de ese módulo
        const targetModTemplate = groupData.modules?.[targetMod]?.template;
        if (!targetModTemplate) {
          // Crear plantilla para ese módulo con esta materia
          await fetch('/api/templates', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              groupId: groupData.groupId,
              modulo: targetMod,
              turno: primaryTemplate?.turno || groupData.group.modality || 'MATUTINO',
              classroom: row.classroom,
              subjectIds: [row.subjectId],
            }),
          });
        } else if (!(targetModTemplate.subjectIds || []).includes(row.subjectId)) {
          await fetch('/api/templates/add-subject', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              templateId: targetModTemplate.id,
              subjectId: row.subjectId,
            }),
          });
        }

        // Guardar la asignación del profesor en la base de datos
        const payload: any = {
          teacherId: selectedTeacherId,
          subjectId: row.subjectId,
          groupId: groupData.groupId,
          scheduleDay: autoDay,
          startTime: autoStart,
          endTime: autoEnd,
          classroom: row.classroom,
          modulo: targetMod,
          cuatrimestre: Number(groupData.group.cuatrimestre) || 1,
          academicYear: groupData.group.academicYear || '2026-2027',
        };
        if (row.existingAssignmentId) {
          payload.id = row.existingAssignmentId;
        }

        await fetch('/api/assignments/single', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        updatedMeta[row.subjectId] = {
          sesionesSemana: row.sesionesSemana || '1',
          horasSemana: row.horasSemana || '2',
          sesionesDia: row.sesionesDia || '1',
          asistencia: row.asistenciaEmpleados,
        };
      }

      setExtraMeta(updatedMeta);
      if (typeof window !== 'undefined') {
        localStorage.setItem(
          `aztlan_meta_${groupData.groupId}`,
          JSON.stringify(updatedMeta)
        );
      }

      onRefresh();
      setPanelMode('overview');
    } catch (error) {
      console.error('Error assigning subjects:', error);
      alert('Ocurrió un error al guardar las asignaciones.');
    } finally {
      setIsSavingAssign(false);
    }
  };

  // Acciones de los 6 botones de colores de la columna "Opciones" en "Materias asignadas" (Foto 3)
  const handleOpenOptionModal = (
    mode: 'edit' | 'teacher' | 'schedule',
    item: any
  ) => {
    setModalTeacherId(item.teacher?.id || '');
    setModalClassroom(item.classroom || classrooms[0]?.name || '');
    setModalModulo(item.modulo || 1);
    setModalDay(item.scheduleDay >= 0 ? item.scheduleDay : 0);
    setModalStartTime(item.startTime || '08:00');
    setModalEndTime(item.endTime || '09:30');
    setEditingRowModal({ mode, item });
  };

  const handleSaveOptionModal = async () => {
    if (!editingRowModal) return;
    const { item } = editingRowModal;
    if (!modalTeacherId) {
      alert('Selecciona un profesor.');
      return;
    }

    setIsSavingModal(true);
    try {
      const payload: any = {
        teacherId: modalTeacherId,
        subjectId: item.subjectId,
        groupId: groupData.groupId,
        scheduleDay: Number(modalDay),
        startTime: modalStartTime,
        endTime: modalEndTime,
        classroom: modalClassroom,
        modulo: Number(modalModulo),
        cuatrimestre: Number(groupData.group.cuatrimestre) || 1,
        academicYear: groupData.group.academicYear || '2026-2027',
      };
      if (
        item.assignment?.id &&
        !String(item.assignment.id).startsWith('unassigned-')
      ) {
        payload.id = item.assignment.id;
      }

      const res = await fetch('/api/assignments/single', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        alert('No se pudo actualizar: ' + (data.error || 'Conflicto de horario'));
        setIsSavingModal(false);
        return;
      }

      setEditingRowModal(null);
      onRefresh();
    } catch (err) {
      console.error(err);
      alert('Error al guardar cambios.');
    } finally {
      setIsSavingModal(false);
    }
  };

  // Botón 3 (Sync / Flechas circulares): Avanzar al siguiente módulo disponible en el catálogo
  const handleToggleModuleStage = async (item: any) => {
    const modVals = moduleOptions.map(m => m.value);
    const curIdx = modVals.indexOf(Number(item.modulo));
    const newMod = curIdx >= 0 ? modVals[(curIdx + 1) % modVals.length] : item.modulo === 1 ? 2 : 1;
    try {
      // Asegurar que exista plantilla en el módulo destino
      const targetTpl = groupData.modules?.[newMod]?.template;
      if (!targetTpl) {
        await fetch('/api/templates', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            groupId: groupData.groupId,
            modulo: newMod,
            turno: item.turno,
            classroom: item.classroom,
            subjectIds: [item.subjectId],
          }),
        });
      } else if (!(targetTpl.subjectIds || []).includes(item.subjectId)) {
        await fetch('/api/templates/add-subject', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            templateId: targetTpl.id,
            subjectId: item.subjectId,
          }),
        });
      }

      // Quitar del módulo anterior si tenía plantilla
      if (item.templateId) {
        await fetch('/api/templates/remove-subject', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            templateId: item.templateId,
            subjectId: item.subjectId,
          }),
        });
      }

      // Actualizar la asignación al nuevo módulo
      if (
        item.assignment?.id &&
        !String(item.assignment.id).startsWith('unassigned-')
      ) {
        await fetch('/api/assignments/single', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: item.assignment.id,
            teacherId: item.teacher.id,
            subjectId: item.subjectId,
            groupId: groupData.groupId,
            scheduleDay: item.scheduleDay,
            startTime: item.startTime,
            endTime: item.endTime,
            classroom: item.classroom,
            modulo: newMod,
            cuatrimestre: Number(groupData.group.cuatrimestre) || 1,
            academicYear: groupData.group.academicYear || '2026-2027',
          }),
        });
      }

      onRefresh();
    } catch (err) {
      console.error('Error toggling module:', err);
    }
  };

  // Botón 6 (Rojo / Bote de basura): Desasignar profesor (regresa la materia a "Materias sin asignar")
  const handleUnassignTeacher = async (item: any) => {
    if (
      !window.confirm(
        `¿Quitar la asignación del profesor en "${item.subjectName}"? La materia regresará a "Materias sin asignar".`
      )
    ) {
      return;
    }
    try {
      if (
        item.assignment?.id &&
        !String(item.assignment.id).startsWith('unassigned-')
      ) {
        await fetch(`/api/assignments?id=${item.assignment.id}`, {
          method: 'DELETE',
        });
        onRefresh();
      }
    } catch (err) {
      console.error('Error unassigning teacher:', err);
    }
  };

  if (!groupData) return null;

  const turnoGeneral = (
    primaryTemplate?.turno ||
    groupData.group?.modality ||
    'MATUTINO'
  ).toUpperCase();

  return (
    <div className="bg-white border border-gray-200 rounded-md shadow-2xs p-4 sm:p-5 space-y-6">
      {/* =================================================================== */}
      {/* 1. CINTA RESUMEN SUPERIOR DEL GRUPO SELECCIONADO (FOTO 4)           */}
      {/* =================================================================== */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse border border-gray-300 text-xs text-gray-700">
          <thead>
            <tr className="bg-gray-100 text-[10px] font-bold uppercase text-gray-500">
              <th className="border border-gray-300 px-3 py-1.5 text-left">Plantel</th>
              <th className="border border-gray-300 px-3 py-1.5 text-left">
                Plan de Estudios
              </th>
              <th className="border border-gray-300 px-3 py-1.5 text-left">Periodo</th>
              <th className="border border-gray-300 px-2.5 py-1.5 text-center">
                Grado
              </th>
              <th className="border border-gray-300 px-3 py-1.5 text-center">
                Grupo
              </th>
              <th className="border border-gray-300 px-3 py-1.5 text-center">
                Turno
              </th>
            </tr>
          </thead>
          <tbody>
            <tr className="bg-white font-semibold uppercase">
              <td className="border border-gray-300 px-3 py-2">
                PLAYA DEL CARMEN
              </td>
              <td className="border border-gray-300 px-3 py-2 text-[#1e5a99]">
                {groupData.careerName}
              </td>
              <td className="border border-gray-300 px-3 py-2">
                {groupData.group.academicYear || '2026-2027'}
              </td>
              <td className="border border-gray-300 px-2.5 py-2 text-center">
                {groupData.group.cuatrimestre}°
              </td>
              <td className="border border-gray-300 px-3 py-2 text-center font-extrabold text-gray-900">
                {groupData.group.name}
              </td>
              <td className="border border-gray-300 px-3 py-2 text-center">
                {turnoGeneral}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Botones superiores derechos estilo Foto 4 ("Crear receso / Acciones" y "Ver horarios") */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {primaryTemplate && onCloneTemplate && (
            <button
              type="button"
              onClick={() => onCloneTemplate(primaryTemplate, groupData.group)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-gray-300 bg-gray-50 hover:bg-gray-100 text-gray-700 text-xs font-medium cursor-pointer"
              title="Clonar configuración de este grupo"
            >
              <Copy className="w-3.5 h-3.5 text-blue-600" />
              Clonar
            </button>
          )}
          {primaryTemplate && onEditTemplate && (
            <button
              type="button"
              onClick={() => onEditTemplate(primaryTemplate)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-gray-300 bg-gray-50 hover:bg-gray-100 text-gray-700 text-xs font-medium cursor-pointer"
              title="Editar plantilla y materias del grupo"
            >
              <Edit3 className="w-3.5 h-3.5 text-gray-600" />
              Editar materias
            </button>
          )}
          {primaryTemplate && onPromoteGroup && (
            <button
              type="button"
              onClick={() => onPromoteGroup(groupData.group, primaryTemplate)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-gray-300 bg-gray-50 hover:bg-gray-100 text-gray-700 text-xs font-medium cursor-pointer"
              title="Promover grupo al siguiente módulo o cuatrimestre"
            >
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
              Promover ciclo
            </button>
          )}
          {onDeleteGroup && (
            <button
              type="button"
              onClick={() =>
                onDeleteGroup(groupData.groupId, groupData.group.name)
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-gray-300 bg-gray-50 hover:bg-red-50 text-gray-600 hover:text-red-600 text-xs font-medium cursor-pointer"
              title="Eliminar este grupo"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsAddingCatalogSubject(!isAddingCatalogSubject)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-gray-300 bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#1e5a99]" />
            Agregar materia al grupo
          </button>

          <button
            type="button"
            onClick={() => setShowScheduleModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-gray-300 bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5 text-gray-700" />
            Ver horarios
          </button>
        </div>
      </div>

      {/* Selector desplegable si hacen clic en "+ Agregar materia al grupo" */}
      {isAddingCatalogSubject && (
        <div className="p-3 rounded bg-blue-50/70 border border-blue-200 flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold text-[#1e5a99]">
            Agregar asignatura del catálogo:
          </span>
          <select
            value={targetModuleForNewSubject}
            onChange={e =>
              setTargetModuleForNewSubject(Number(e.target.value))
            }
            className="border border-gray-300 rounded px-2.5 py-1 text-xs bg-white font-semibold"
          >
            {moduleOptions.map(m => (
              <option key={m.value} value={m.value}>
                Para {m.label}
              </option>
            ))}
          </select>
          <select
            defaultValue=""
            onChange={async e => {
              const subjId = e.target.value;
              if (!subjId) return;
              const targetTpl =
                groupData.modules[targetModuleForNewSubject]?.template;
              if (targetTpl && onAddSubjectToTemplate) {
                await onAddSubjectToTemplate(targetTpl.id, subjId);
              } else {
                await fetch('/api/templates', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    groupId: groupData.groupId,
                    modulo: targetModuleForNewSubject,
                    turno: turnoGeneral,
                    classroom: classrooms[0]?.name || '',
                    subjectIds: [subjId],
                  }),
                });
                onRefresh();
              }
              setIsAddingCatalogSubject(false);
            }}
            className="border border-blue-300 rounded px-3 py-1 text-xs bg-white flex-1 min-w-[220px]"
          >
            <option value="">-- Selecciona la materia --</option>
            {unaddedCatalogSubjects.map((s: any) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.code || 'Sin clave'})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setIsAddingCatalogSubject(false)}
            className="text-xs text-gray-500 hover:text-gray-700 font-semibold cursor-pointer"
          >
            Cancelar
          </button>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODO 1: VISTA GENERAL DEL GRUPO (FOTOS 3 Y 4)                       */}
      {/* =================================================================== */}
      {panelMode === 'overview' && (
        <div className="space-y-6">
          {/* Tutor del Grupo (Idéntico a Foto 4, sincronizado con 1. Maestros) */}
          <div className="space-y-3">
            <p className="text-xs text-gray-600">
              Ingresa el nombre del profesor que fungirá como tutor del grupo seleccionado.
            </p>
            <div className="flex flex-col items-center justify-center">
              <div className="w-full max-w-xs relative">
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Tutor del grupo
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={tutorName}
                      onFocus={() => setIsTutorListOpen(true)}
                      onBlur={() => setTimeout(() => setIsTutorListOpen(false), 180)}
                      onChange={e => {
                        setTutorName(e.target.value);
                        setIsTutorListOpen(true);
                      }}
                      placeholder="Nombre del profesor tutor..."
                      className="w-full border border-gray-300 rounded px-3 py-1.5 text-xs text-gray-800 bg-white focus:border-[#007bff] focus:outline-none uppercase"
                    />
                    {isTutorListOpen && (
                      <div className="absolute left-0 right-0 top-full mt-0.5 bg-white border border-gray-300 rounded shadow-xl z-50 max-h-44 overflow-y-auto divide-y divide-gray-100">
                        {teachers
                          .filter((t: any) =>
                            `${t.firstName} ${t.lastName}`
                              .toLowerCase()
                              .includes(tutorName.trim().toLowerCase())
                          )
                          .map((t: any) => {
                            const fullName = `${t.firstName} ${t.lastName}`.toUpperCase();
                            return (
                              <button
                                key={t.id}
                                type="button"
                                onMouseDown={e => {
                                  e.preventDefault();
                                  setTutorName(fullName);
                                  setIsTutorListOpen(false);
                                  if (typeof window !== 'undefined' && groupData?.groupId) {
                                    localStorage.setItem(
                                      `aztlan_tutor_${groupData.groupId}`,
                                      fullName
                                    );
                                    setTutorSavedMsg(true);
                                    setTimeout(() => setTutorSavedMsg(false), 2000);
                                  }
                                }}
                                className="w-full text-left px-3 py-2 text-xs text-gray-800 hover:bg-[#0088cc] hover:text-white uppercase transition-colors cursor-pointer"
                              >
                                {fullName}
                              </button>
                            );
                          })}
                        {teachers.length === 0 && (
                          <div className="p-2.5 text-xs text-gray-400 text-center">
                            No hay maestros registrados en 1. Maestros
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveTutor}
                    className="p-1.5 text-[#1e5a99] hover:bg-blue-50 rounded transition-colors cursor-pointer"
                    title="Guardar tutor del grupo"
                  >
                    <Save className="w-4 h-4" />
                  </button>
                </div>
                {tutorSavedMsg && (
                  <span className="text-[11px] text-emerald-600 font-semibold block mt-1">
                    ✓ Tutor guardado correctamente
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* SECCIÓN A: MATERIAS SIN ASIGNAR + BOTÓN NARANJA "Asignar" (FOTO 4) */}
          <div>
            <div className="flex items-end justify-between mb-1.5">
              <h4 className="text-xs font-bold text-[#3b82f6]">
                Materias sin asignar
              </h4>
              <button
                type="button"
                onClick={() => handleOpenAssignView()}
                className="px-6 py-1.5 rounded bg-[#e67e22] hover:bg-[#d35400] text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
              >
                Asignar
              </button>
            </div>

            <div className="border border-gray-200 rounded-xs overflow-hidden">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-[#007bff] text-white font-bold">
                    <th className="py-2 px-3 text-left">Materia</th>
                    <th className="py-2 px-3 text-right w-28">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {unassignedItems.length === 0 ? (
                    <tr>
                      <td
                        colSpan={2}
                        className="py-4 px-3 text-center text-gray-500"
                      >
                        {allGroupSubjectItems.length === 0 ? (
                          <div className="space-y-2">
                            <p className="text-xs text-gray-500">
                              Este grupo aún no tiene materias cargadas en su plantilla.
                            </p>
                            <button
                              type="button"
                              onClick={() => setIsAddingCatalogSubject(true)}
                              className="px-3 py-1 rounded bg-[#007bff] text-white text-xs font-semibold cursor-pointer"
                            >
                              + Cargar materia del catálogo a este grupo
                            </button>
                          </div>
                        ) : (
                          <span className="italic text-emerald-700 font-medium">
                            ✓ Todas las materias de este grupo ya cuentan con profesor asignado.
                          </span>
                        )}
                      </td>
                    </tr>
                  ) : (
                    unassignedItems.map((item, idx) => (
                      <tr
                        key={item.key}
                        className={`${
                          idx % 2 === 1 ? 'bg-gray-50/70' : 'bg-white'
                        } hover:bg-blue-50/40 transition-colors`}
                      >
                        <td
                          onClick={() => handleOpenAssignView(item.subjectId)}
                          className="py-2 px-3 font-medium text-gray-700 uppercase cursor-pointer"
                        >
                          {item.subjectName}
                          <span className="ml-2 text-[10px] text-gray-400 font-normal">
                            (Módulo {item.modulo})
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenAssignView(item.subjectId)}
                              className="text-[11px] font-bold text-[#007bff] hover:underline cursor-pointer"
                            >
                              Asignar
                            </button>
                            {onRemoveSubjectFromTemplate && (
                              <button
                                type="button"
                                onClick={() =>
                                  onRemoveSubjectFromTemplate(
                                    item.assignment?.id,
                                    item.templateId,
                                    item.subjectId
                                  )
                                }
                                className="text-gray-400 hover:text-red-600 p-0.5 cursor-pointer"
                                title="Quitar materia del grupo"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* SECCIÓN B: MATERIAS ASIGNADAS CON SUS 6 BOTONES DE COLORES (FOTO 3) */}
          <div>
            <h4 className="text-xs font-bold text-[#3b82f6] mb-1.5">
              Materias asignadas
            </h4>

            <div className="border border-gray-200 rounded-xs overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-[#007bff] text-white font-bold text-[11px]">
                    <th className="py-2.5 px-3 text-left w-[20%]">Materia</th>
                    <th className="py-2.5 px-2.5 text-left w-[17%]">Profesor</th>
                    <th className="py-2.5 px-2 text-center w-[9%]">Aula</th>
                    <th className="py-2.5 px-2 text-center w-[9%]">
                      Sesiones por semana
                    </th>
                    <th className="py-2.5 px-2 text-center w-[9%]">
                      Horas por semana
                    </th>
                    <th className="py-2.5 px-2 text-center w-[9%]">
                      Sesiones por día
                    </th>
                    <th className="py-2.5 px-2 text-center w-[9%]">
                      Asistencia de empleados
                    </th>
                    <th className="py-2.5 px-2.5 text-center w-[10%]">
                      Etapa de grupos modulares
                    </th>
                    <th className="py-2.5 px-2.5 text-center w-[8%]">Opciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {assignedItems.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-6 px-3 text-center text-gray-400"
                      >
                        Aún no hay materias con profesor asignado en este grupo. Haz clic en el botón naranja <strong>Asignar</strong> arriba.
                      </td>
                    </tr>
                  ) : (
                    assignedItems.map((item, idx) => {
                      const meta = extraMeta[item.subjectId];
                      return (
                        <tr
                          key={item.key}
                          className={`${
                            idx % 2 === 1 ? 'bg-gray-50/70' : 'bg-white'
                          } hover:bg-blue-50/30 transition-colors`}
                        >
                          <td className="py-3 px-3 font-medium text-gray-700 uppercase leading-snug">
                            {item.subjectName}
                            <span className="block text-[10px] text-gray-400 font-mono mt-0.5">
                              {DAYS_OF_WEEK[item.scheduleDay] || 'Día'} ·{' '}
                              {item.startTime} - {item.endTime}
                            </span>
                          </td>
                          <td className="py-3 px-2.5 text-gray-700 font-medium leading-snug">
                            {item.teacher.firstName} {item.teacher.lastName}
                          </td>
                          <td className="py-3 px-2 text-center text-gray-700 uppercase">
                            {item.classroom}
                          </td>
                          <td className="py-3 px-2 text-center text-gray-600">
                            {meta?.sesionesSemana || ''}
                          </td>
                          <td className="py-3 px-2 text-center text-gray-600">
                            {meta?.horasSemana || ''}
                          </td>
                          <td className="py-3 px-2 text-center text-gray-600">
                            {meta?.sesionesDia || ''}
                          </td>
                          <td className="py-3 px-2 text-center text-gray-700">
                            {meta?.asistencia === false ? 'No' : 'Sí'}
                          </td>
                          <td className="py-3 px-2.5 text-center text-gray-700">
                            Modulo {item.modulo}
                          </td>
                          <td className="py-2.5 px-2.5">
                            {/* Cuadrícula 2x3 de botones de opciones idéntica a la Foto 3 */}
                            <div className="grid grid-cols-2 gap-1 w-14 mx-auto">
                              {/* 1. Editar asignación */}
                              <button
                                type="button"
                                onClick={() => handleOpenOptionModal('edit', item)}
                                className="bg-[#23a8c7] hover:bg-[#1b8ca7] text-white p-1.5 rounded-xs flex items-center justify-center transition-colors cursor-pointer"
                                title="Editar profesor, aula y módulo"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              {/* 2. Cambiar profesor */}
                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenOptionModal('teacher', item)
                                }
                                className="bg-[#23a8c7] hover:bg-[#1b8ca7] text-white p-1.5 rounded-xs flex items-center justify-center transition-colors cursor-pointer"
                                title="Reasignar o cambiar profesor"
                              >
                                <UserPlus className="w-3 h-3" />
                              </button>
                              {/* 3. Cambiar etapa modular (Módulo 1 <-> Módulo 2) */}
                              <button
                                type="button"
                                onClick={() => handleToggleModuleStage(item)}
                                className="bg-[#23a8c7] hover:bg-[#1b8ca7] text-white p-1.5 rounded-xs flex items-center justify-center transition-colors cursor-pointer"
                                title={`Cambiar a Módulo ${item.modulo === 1 ? 2 : 1}`}
                              >
                                <RefreshCw className="w-3 h-3" />
                              </button>
                              {/* 4. Fusión / Clase compartida */}
                              <Link
                                href="/fusion-grupos"
                                className="bg-[#eab308] hover:bg-[#ca8a04] text-white p-1.5 rounded-xs flex items-center justify-center transition-colors"
                                title="Ir a Fusión de Grupos / Clase compartida"
                              >
                                <Video className="w-3 h-3" />
                              </Link>
                              {/* 5. Configurar Día y Horario de la clase */}
                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenOptionModal('schedule', item)
                                }
                                className="bg-[#23a8c7] hover:bg-[#1b8ca7] text-white p-1.5 rounded-xs flex items-center justify-center transition-colors cursor-pointer"
                                title="Configurar día y horario de esta materia"
                              >
                                <Clock className="w-3 h-3" />
                              </button>
                              {/* 6. Eliminar asignación */}
                              <button
                                type="button"
                                onClick={() => handleUnassignTeacher(item)}
                                className="bg-[#e06666] hover:bg-[#cc4b4b] text-white p-1.5 rounded-xs flex items-center justify-center transition-colors cursor-pointer"
                                title="Quitar profesor (devolver a Materias sin asignar)"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODO 2: FORMULARIO "ASIGNAR" CON CASILLA INCLUIR (FOTO 2)           */}
      {/* =================================================================== */}
      {panelMode === 'assign' && (
        <div className="space-y-5 animate-in fade-in duration-150">
          <p className="text-xs text-gray-600">
            Ingresa el nombre del profesor que impartirá las clases y marca la casilla{' '}
            <strong className="text-gray-900">Incluir</strong> de las asignaturas que desees asignarle.
          </p>

          {/* Selector centrado de Profesor (Foto 2) */}
          <div className="flex flex-col items-center justify-center">
            <div className="w-full max-w-md relative">
              <label className="block text-xs font-bold text-gray-800 mb-1">
                Profesor
              </label>
              <input
                type="text"
                value={teacherSearch}
                onFocus={() => setIsTeacherListOpen(true)}
                onChange={e => {
                  setTeacherSearch(e.target.value);
                  setIsTeacherListOpen(true);
                  const exact = teachers.find(
                    (t: any) =>
                      `${t.firstName} ${t.lastName}`.toLowerCase() ===
                      e.target.value.trim().toLowerCase()
                  );
                  if (exact) setSelectedTeacherId(exact.id);
                }}
                placeholder="Escribe o selecciona el nombre del profesor..."
                className="w-full border border-gray-300 rounded px-3 py-2 text-xs font-medium text-gray-900 uppercase focus:border-[#007bff] focus:outline-none"
              />

              {isTeacherListOpen && (
                <div className="absolute left-0 right-0 top-full mt-0.5 bg-white border border-gray-300 rounded shadow-xl z-50 max-h-52 overflow-y-auto divide-y divide-gray-100">
                  {filteredTeachersList.length === 0 ? (
                    <div className="p-3 text-xs text-gray-400 text-center">
                      No se encontraron profesores con ese nombre.
                    </div>
                  ) : (
                    filteredTeachersList.map((t: any) => {
                      const isChosen = selectedTeacherId === t.id;
                      const tBlocks = teacherAvailability
                        .filter((av: any) => av.teacherId === t.id && av.isAvailable)
                        .sort((a: any, b: any) => a.dayOfWeek - b.dayOfWeek);

                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setSelectedTeacherId(t.id);
                            setTeacherSearch(
                              `${t.firstName} ${t.lastName}`.toUpperCase()
                            );
                            setIsTeacherListOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-xs flex items-start justify-between gap-2 transition-colors cursor-pointer ${
                            isChosen
                              ? 'bg-[#0088cc] text-white font-bold'
                              : 'hover:bg-blue-50 text-gray-800'
                          }`}
                        >
                          <div className="truncate flex-1">
                            <span className="uppercase block font-bold">
                              {t.firstName} {t.lastName}
                            </span>
                            {tBlocks.length > 0 && (
                              <span
                                className={`text-[10px] block truncate mt-0.5 ${
                                  isChosen ? 'text-blue-100' : 'text-emerald-700 font-medium'
                                }`}
                              >
                                Disp:{' '}
                                {tBlocks
                                  .map(
                                    (b: any) =>
                                      `${DAYS_OF_WEEK[b.dayOfWeek]?.slice(0, 3)} ${b.startTime}-${b.endTime}`
                                  )
                                  .join(' · ')}
                              </span>
                            )}
                          </div>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full shrink-0 ${
                              isChosen
                                ? 'bg-white/20 text-white'
                                : tBlocks.length > 0
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-gray-100 text-gray-500'
                            }`}
                          >
                            {tBlocks.length > 0
                              ? `${tBlocks.length} bloques disp.`
                              : 'Sin disp.'}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              {/* Resumen visual de los horarios disponibles enviados por el docente elegido */}
              {selectedTeacherId && (
                <div className="mt-2 p-2.5 rounded bg-emerald-50 border border-emerald-200 text-xs">
                  {(() => {
                    const chosenBlocks = teacherAvailability
                      .filter(
                        (av: any) =>
                          av.teacherId === selectedTeacherId && av.isAvailable
                      )
                      .sort((a: any, b: any) => a.dayOfWeek - b.dayOfWeek);
                    if (chosenBlocks.length === 0) {
                      return (
                        <span className="text-amber-700 font-medium">
                          Este docente aún no ha enviado bloques de disponibilidad desde su Portal Docente.
                        </span>
                      );
                    }
                    return (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-emerald-900">
                          Disponibilidad enviada por el docente:
                        </span>
                        {chosenBlocks.map((b: any) => (
                          <span
                            key={b.id}
                            className="px-2 py-0.5 rounded bg-white border border-emerald-300 text-emerald-800 font-bold text-[11px]"
                          >
                            {DAYS_OF_WEEK[b.dayOfWeek]} {b.startTime} - {b.endTime}
                          </span>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>

          {/* Tabla Azul de Asignación de Materias (Idéntica a Foto 2) */}
          <div className="border border-gray-200 rounded-xs overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[#007bff] text-white font-bold text-[11px]">
                  <th className="py-2.5 px-2.5 text-center w-[6%]">Incluir</th>
                  <th className="py-2.5 px-3 text-left w-[22%]">Asignatura</th>
                  <th className="py-2.5 px-2 text-left w-[13%]">Aula</th>
                  <th className="py-2.5 px-2 text-center w-[8%]">Prioridad</th>
                  <th className="py-2.5 px-2 text-center w-[9%]">
                    Sesiones por semana
                  </th>
                  <th className="py-2.5 px-2 text-center w-[9%]">
                    Horas por semana
                  </th>
                  <th className="py-2.5 px-2 text-center w-[9%]">
                    Sesiones por día
                  </th>
                  <th className="py-2.5 px-2 text-center w-[9%]">
                    Asistencia de empleados
                  </th>
                  <th className="py-2.5 px-2.5 text-left w-[15%]">
                    Etapa de grupos modulares
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {assignRows.map((row, rIdx) => (
                  <tr
                    key={row.subjectId}
                    className={`${
                      rIdx % 2 === 1 ? 'bg-gray-50/70' : 'bg-white'
                    } hover:bg-blue-50/30`}
                  >
                    {/* Casilla Incluir */}
                    <td className="py-2.5 px-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={row.include}
                        onChange={e => {
                          const checked = e.target.checked;
                          setAssignRows(prev =>
                            prev.map((item, i) =>
                              i === rIdx ? { ...item, include: checked } : item
                            )
                          );
                        }}
                        className="w-4 h-4 rounded border-gray-300 text-[#007bff] focus:ring-[#007bff] cursor-pointer"
                      />
                    </td>

                    {/* Asignatura */}
                    <td className="py-2.5 px-3 font-medium text-gray-700 uppercase">
                      {row.subjectName}
                    </td>

                    {/* Aula */}
                    <td className="py-2.5 px-2">
                      <select
                        value={row.classroom}
                        onChange={e => {
                          const val = e.target.value;
                          setAssignRows(prev =>
                            prev.map((item, i) =>
                              i === rIdx ? { ...item, classroom: val } : item
                            )
                          );
                        }}
                        className="w-full border border-gray-300 rounded px-2 py-1 text-xs bg-white uppercase"
                      >
                        {!row.classroom && <option value="">Sin aula</option>}
                        {row.classroom && !classrooms.some((c: any) => c.name === row.classroom) && (
                          <option value={row.classroom}>{row.classroom} (fuera de catálogo)</option>
                        )}
                        {classrooms.map((c: any) => (
                          <option key={c.id || c.name} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* Prioridad */}
                    <td className="py-2.5 px-2">
                      <input
                        type="text"
                        value={row.prioridad}
                        onChange={e => {
                          const val = e.target.value;
                          setAssignRows(prev =>
                            prev.map((item, i) =>
                              i === rIdx ? { ...item, prioridad: val } : item
                            )
                          );
                        }}
                        className="w-14 mx-auto block border border-gray-300 rounded px-2 py-1 text-xs text-center"
                      />
                    </td>

                    {/* Sesiones por semana */}
                    <td className="py-2.5 px-2">
                      <input
                        type="text"
                        value={row.sesionesSemana}
                        onChange={e => {
                          const val = e.target.value;
                          setAssignRows(prev =>
                            prev.map((item, i) =>
                              i === rIdx
                                ? { ...item, sesionesSemana: val }
                                : item
                            )
                          );
                        }}
                        className="w-14 mx-auto block border border-gray-300 rounded px-2 py-1 text-xs text-center"
                      />
                    </td>

                    {/* Horas por semana */}
                    <td className="py-2.5 px-2">
                      <input
                        type="text"
                        value={row.horasSemana}
                        onChange={e => {
                          const val = e.target.value;
                          setAssignRows(prev =>
                            prev.map((item, i) =>
                              i === rIdx ? { ...item, horasSemana: val } : item
                            )
                          );
                        }}
                        className="w-14 mx-auto block border border-gray-300 rounded px-2 py-1 text-xs text-center"
                      />
                    </td>

                    {/* Sesiones por día */}
                    <td className="py-2.5 px-2">
                      <input
                        type="text"
                        value={row.sesionesDia}
                        onChange={e => {
                          const val = e.target.value;
                          setAssignRows(prev =>
                            prev.map((item, i) =>
                              i === rIdx ? { ...item, sesionesDia: val } : item
                            )
                          );
                        }}
                        className="w-14 mx-auto block border border-gray-300 rounded px-2 py-1 text-xs text-center"
                      />
                    </td>

                    {/* Asistencia de empleados */}
                    <td className="py-2.5 px-2 text-center">
                      <input
                        type="checkbox"
                        checked={row.asistenciaEmpleados}
                        onChange={e => {
                          const checked = e.target.checked;
                          setAssignRows(prev =>
                            prev.map((item, i) =>
                              i === rIdx
                                ? { ...item, asistenciaEmpleados: checked }
                                : item
                            )
                          );
                        }}
                        className="w-4 h-4 rounded border-gray-300 text-[#007bff] focus:ring-[#007bff] cursor-pointer"
                      />
                    </td>

                    {/* Etapa de grupos modulares */}
                    <td className="py-2.5 px-2.5">
                      <select
                        value={row.etapaModular}
                        onChange={e => {
                          const val = e.target.value;
                          setAssignRows(prev =>
                            prev.map((item, i) =>
                              i === rIdx ? { ...item, etapaModular: val } : item
                            )
                          );
                        }}
                        className="w-full border border-gray-300 rounded px-2 py-1 text-xs bg-white"
                      >
                        {moduleOptions.map(m => (
                          <option key={m.value} value={String(m.value)}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Botones Inferiores "Regresar" y "Guardar" idénticos a la Foto 2 */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setPanelMode('overview')}
              className="px-6 py-2 rounded bg-[#8fa8c8] hover:bg-[#7894b8] text-white font-semibold text-xs shadow-2xs transition-colors cursor-pointer"
            >
              Regresar
            </button>
            <button
              type="button"
              disabled={isSavingAssign}
              onClick={handleSaveBatchAssign}
              className="px-6 py-2 rounded bg-[#68c3b7] hover:bg-[#52b0a3] text-white font-semibold text-xs shadow-2xs transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isSavingAssign ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL DE EDICIÓN RÁPIDA DESDE LOS 6 BOTONES DE "OPCIONES" (FOTO 3)  */}
      {/* =================================================================== */}
      {editingRowModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-md shadow-2xl w-full max-w-md overflow-hidden border border-gray-300">
            <div className="bg-[#007bff] text-white px-5 py-3 flex items-center justify-between">
              <h3 className="font-bold text-sm">
                {editingRowModal.mode === 'schedule'
                  ? 'Configurar Día y Horario de Clase'
                  : editingRowModal.mode === 'teacher'
                    ? 'Cambiar Profesor Asignado'
                    : 'Editar Asignación de Materia'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingRowModal(null)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-gray-700">
              <div className="bg-gray-50 p-2.5 rounded border border-gray-200 font-bold text-[#1e5a99] uppercase">
                {editingRowModal.item.subjectName} — Grupo {groupData.group.name}
              </div>

              <div>
                <label className="block font-semibold text-gray-600 mb-1">
                  Profesor
                </label>
                <select
                  value={modalTeacherId}
                  onChange={e => setModalTeacherId(e.target.value)}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-xs bg-white"
                >
                  <option value="">Seleccionar profesor...</option>
                  {teachers.map((t: any) => (
                    <option key={t.id} value={t.id}>
                      {t.firstName} {t.lastName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-600 mb-1">
                    Aula
                  </label>
                  <select
                    value={modalClassroom}
                    onChange={e => setModalClassroom(e.target.value)}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-xs bg-white"
                  >
                    {!modalClassroom && <option value="">Sin aula</option>}
                    {modalClassroom && !classrooms.some((c: any) => c.name === modalClassroom) && (
                      <option value={modalClassroom}>{modalClassroom} (fuera de catálogo)</option>
                    )}
                    {classrooms.map((c: any) => (
                      <option key={c.id || c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-gray-600 mb-1">
                    Etapa Modular
                  </label>
                  <select
                    value={modalModulo}
                    onChange={e => setModalModulo(Number(e.target.value))}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-xs bg-white"
                  >
                    {moduleOptions.map(m => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-2 border-t border-gray-100">
                <div>
                  <label className="block font-semibold text-gray-600 mb-1">
                    Día de Clase
                  </label>
                  <select
                    value={modalDay}
                    onChange={e => setModalDay(Number(e.target.value))}
                    className="w-full border border-gray-300 rounded px-2.5 py-2 text-xs bg-white"
                  >
                    {DAYS_OF_WEEK.map((dName, idx) => (
                      <option key={idx} value={idx}>
                        {dName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-600 mb-1">
                    Hora Inicio
                  </label>
                  <input
                    type="time"
                    value={modalStartTime}
                    onChange={e => setModalStartTime(e.target.value)}
                    className="w-full border border-gray-300 rounded px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-600 mb-1">
                    Hora Fin
                  </label>
                  <input
                    type="time"
                    value={modalEndTime}
                    onChange={e => setModalEndTime(e.target.value)}
                    className="w-full border border-gray-300 rounded px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingRowModal(null)}
                  className="px-4 py-2 rounded bg-[#8fa8c8] text-white font-semibold text-xs cursor-pointer"
                >
                  Regresar
                </button>
                <button
                  type="button"
                  disabled={isSavingModal}
                  onClick={handleSaveOptionModal}
                  className="px-5 py-2 rounded bg-[#68c3b7] hover:bg-[#52b0a3] text-white font-semibold text-xs cursor-pointer"
                >
                  {isSavingModal ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL "VER HORARIOS" DEL GRUPO (BOTÓN SUPERIOR DERECHO FOTO 4)      */}
      {/* =================================================================== */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-md shadow-2xl w-full max-w-3xl overflow-hidden border border-gray-300">
            <div className="bg-[#007bff] text-white px-5 py-3 flex items-center justify-between">
              <h3 className="font-bold text-sm uppercase">
                Horario del Grupo {groupData.group.name} — {groupData.careerName}
              </h3>
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5">
              <table className="w-full border-collapse border border-gray-300 text-xs">
                <thead>
                  <tr className="bg-[#007bff] text-white font-bold">
                    <th className="border border-gray-300 py-2 px-3 text-left">
                      Asignatura
                    </th>
                    <th className="border border-gray-300 py-2 px-3 text-left">
                      Profesor
                    </th>
                    <th className="border border-gray-300 py-2 px-2 text-center">
                      Día
                    </th>
                    <th className="border border-gray-300 py-2 px-2 text-center">
                      Horario
                    </th>
                    <th className="border border-gray-300 py-2 px-2 text-center">
                      Aula
                    </th>
                    <th className="border border-gray-300 py-2 px-2 text-center">
                      Etapa
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {allGroupSubjectItems.map(item => (
                    <tr key={item.key} className="even:bg-gray-50">
                      <td className="border border-gray-300 py-2 px-3 font-semibold uppercase">
                        {item.subjectName}
                      </td>
                      <td className="border border-gray-300 py-2 px-3">
                        {item.teacher ? (
                          `${item.teacher.firstName} ${item.teacher.lastName}`
                        ) : (
                          <span className="text-amber-600 font-semibold">
                            Sin asignar
                          </span>
                        )}
                      </td>
                      <td className="border border-gray-300 py-2 px-2 text-center font-bold text-[#1e5a99]">
                        {DAYS_OF_WEEK[item.scheduleDay] || '---'}
                      </td>
                      <td className="border border-gray-300 py-2 px-2 text-center font-mono">
                        {item.startTime} - {item.endTime}
                      </td>
                      <td className="border border-gray-300 py-2 px-2 text-center">
                        {item.classroom}
                      </td>
                      <td className="border border-gray-300 py-2 px-2 text-center">
                        Módulo {item.modulo}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex justify-end mt-4">
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(false)}
                  className="px-5 py-1.5 rounded bg-[#007bff] text-white text-xs font-semibold cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
