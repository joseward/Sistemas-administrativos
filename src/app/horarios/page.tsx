'use client';

import React, { useState, useMemo, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Button, Modal } from '@/components/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Calendar,
  Table as TableIcon,
  UserCheck,
  X,
  Send,
  MapPin,
  CalendarX2,
  Link2,
  AlertCircle,
  GraduationCap,
  Settings2,
} from 'lucide-react';
import { PrintGroups } from '@/components/horarios/PrintGroups';
import { PrintTeachers } from '@/components/horarios/PrintTeachers';
import { AssignmentMatrixTable } from '@/components/horarios/AssignmentMatrixTable';
import { PublishSchedulesModal } from '@/components/horarios/PublishSchedulesModal';
import { QuickClassroomsModal } from '@/components/horarios/QuickClassroomsModal';
import { showToast } from '@/components/ui/ToastProvider';
import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import { cn } from '@/lib/utils';
import {
  MOCK_SUBJECTS,
  DAYS_OF_WEEK,
  TIME_SLOTS,
  MOCK_GROUP_TEMPLATES,
  type MockScheduleAssignment,
} from '@/lib/mockData';

// Colores por maestro para la vista semanal
const TEACHER_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  'mock-t1': { bg: 'bg-blue-100', border: 'border-blue-400', text: 'text-blue-800' },
  'mock-t2': { bg: 'bg-emerald-100', border: 'border-emerald-400', text: 'text-emerald-800' },
  'mock-t3': { bg: 'bg-amber-100', border: 'border-amber-400', text: 'text-amber-800' },
};

function getTeacherColor(teacherId: string) {
  return TEACHER_COLORS[teacherId] || { bg: 'bg-gray-100', border: 'border-gray-400', text: 'text-gray-800' };
}

function HorariosContent() {
  const searchParams = useSearchParams();
  const initialView = searchParams.get('view') as 'matrix' | 'table' | 'week' | null;

  const [teachers, setTeachers] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [classrooms, setClassrooms] = useState<any[]>([]);
  const [careers, setCareers] = useState<any[]>([]);
  const [bimestres, setBimestres] = useState<any[]>([]);
  const [activeAcademicYear, setActiveAcademicYear] = useState<string>('2026-2027');
  const [loadingTeachers, setLoadingTeachers] = useState(true);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [dbTemplates, setDbTemplates] = useState<any[]>([]);
  const [teacherAvailability, setTeacherAvailability] = useState<any[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
  const [isClassroomsModalOpen, setIsClassroomsModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  
  // Assign Preview State
  const [assignPreview, setAssignPreview] = useState<Omit<MockScheduleAssignment, 'id'> | null>(null);
  const [viewMode, setViewMode] = useState<'matrix' | 'week' | 'table'>(
    initialView === 'table' ? 'table' : initialView === 'week' ? 'week' : 'matrix'
  );
  const [filterTeacher, setFilterTeacher] = useState<string>('');
  const [filterGroup, setFilterGroup] = useState<string>('');
  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [printMode, setPrintMode] = useState<'groups' | 'teachers'>('groups');
  const [printTargetId, setPrintTargetId] = useState<string | null>(null);

  // Datos agrupados para los selects en línea
  const groupedSubjects = useMemo(() => {
    const map = new Map<string, typeof subjects>();
    subjects.forEach(s => {
      const careerName = s.career?.name || 'Materias Generales';
      if (!map.has(careerName)) map.set(careerName, []);
      map.get(careerName)!.push(s);
    });
    return Array.from(map.entries());
  }, [subjects]);

  const reloadScheduleData = () => {
    const ts = Date.now();
    const opts: RequestInit = { cache: 'no-store' };
    Promise.all([
      fetch(`/api/assignments?t=${ts}`, opts).then(res => res.json()),
      fetch(`/api/availability?t=${ts}`, opts).then(res => res.json()),
      fetch(`/api/subjects?t=${ts}`, opts).then(res => res.json()),
      fetch(`/api/templates?t=${ts}`, opts).then(res => res.json()),
      fetch(`/api/groups?t=${ts}`, opts).then(res => res.json()),
      fetch(`/api/teachers?t=${ts}`, opts).then(res => res.json()),
      fetch(`/api/classrooms?t=${ts}`, opts).then(res => res.json()),
      fetch(`/api/careers?t=${ts}`, opts).then(res => res.json()),
      fetch(`/api/academic-years?t=${ts}`, opts).then(res => res.json()),
      fetch(`/api/bimestres?t=${ts}`, opts).then(res => res.json()),
    ])
    .then(([assignmentsRes, availabilityRes, subjectsData, templatesRes, groupsData, teachersRes, classroomsData, careersData, yearsData, bimestresData]) => {
      if (Array.isArray(subjectsData)) setSubjects(subjectsData);
      if (templatesRes && !templatesRes.error) setDbTemplates(templatesRes.data || templatesRes || []);
      if (Array.isArray(groupsData)) setGroups(groupsData);
      if (teachersRes && teachersRes.success && Array.isArray(teachersRes.data)) {
        setTeachers(teachersRes.data);
      }
      if (Array.isArray(classroomsData)) {
        const sortedRooms = [...classroomsData].sort((a, b) =>
          String(a?.name || '').localeCompare(String(b?.name || ''), 'es', {
            numeric: true,
            sensitivity: 'base',
          })
        );
        setClassrooms(sortedRooms);
      }
      if (Array.isArray(careersData)) setCareers(careersData);
      if (Array.isArray(bimestresData)) setBimestres(bimestresData);
      if (Array.isArray(yearsData) && yearsData.length > 0) {
        const sortedYears = [...yearsData].sort((a: any, b: any) =>
          String(b?.value || '').localeCompare(String(a?.value || ''), 'es', { numeric: true })
        );
        const active = sortedYears.find((y: any) => y.isActive) || sortedYears[0];
        if (active?.value) setActiveAcademicYear(active.value);
      }
      
      let loaded: any[] = [];
      if (assignmentsRes.success) {
        loaded.push(...assignmentsRes.data);
      }
      setAssignments(loaded);

      if (availabilityRes.success) {
        setTeacherAvailability(availabilityRes.data);
      }
    })
    .catch(err => console.error("Error fetching schedule data", err))
    .finally(() => setLoadingTeachers(false));
  };

  const getSubjectById = (id: string) => subjects.find(s => s.id === id);

  const groupedGroups = useMemo(() => {
    const map = new Map<string, typeof groups>();
    groups.forEach(g => {
      const careerName = g.career?.name || 'Grupos sin Carrera';
      if (!map.has(careerName)) map.set(careerName, []);
      map.get(careerName)!.push(g);
    });
    return Array.from(map.entries());
  }, [groups]);

  const getGroupById = (id: string) => groups.find((g) => g.id === id);

  // Calcular las opciones de plantillas pendientes
  const availableTemplateSlots = useMemo(() => {
    const options: any[] = [];
    
    const sourceTemplates = dbTemplates.length > 0 ? dbTemplates : MOCK_GROUP_TEMPLATES;

    sourceTemplates.forEach(tpl => {
      const group = getGroupById(tpl.groupId);
      if (!group) return;

      const careerName = group.career?.name;
      const groupName = careerName ? `${careerName}` : 'Generales';

      tpl.subjectIds.forEach((subjectId: string) => {
        // Verificar si esta materia de esta plantilla ya está asignada en assignments
        const isAssigned = assignments.some(a => 
          a.groupId === tpl.groupId &&
          a.modulo === tpl.modulo &&
          a.subjectId === subjectId &&
          a.teacherId !== null
        );

        if (!isAssigned) {
          const subject = getSubjectById(subjectId);
          options.push({
            id: `${tpl.id}_${subjectId}`,
            label: `Mód ${tpl.modulo} | ${group.name} ${tpl.turno ? `(${tpl.turno})` : ''} - ${subject?.name} (${tpl.classroom})${tpl.startTime && tpl.endTime ? ` [${tpl.startTime}-${tpl.endTime}]` : ''}`,
            groupCategory: groupName,
            tpl,
            subjectId
          });
        }
      });
    });

    // Agrupar las opciones por categoría de carrera
    const grouped = new Map<string, typeof options>();
    options.forEach(opt => {
      if (!grouped.has(opt.groupCategory)) grouped.set(opt.groupCategory, []);
      grouped.get(opt.groupCategory)!.push(opt);
    });

    return Array.from(grouped.entries());
  }, [assignments, groups, dbTemplates, subjects]);

  useEffect(() => {
    reloadScheduleData();
    const handleSync = () => reloadScheduleData();
    window.addEventListener('catalog-updated', handleSync);
    window.addEventListener('focus', handleSync);
    return () => {
      window.removeEventListener('catalog-updated', handleSync);
      window.removeEventListener('focus', handleSync);
    };
  }, []);

  useEffect(() => {
    const handleStartTour = (e: any) => {
      if (e.detail.tourId === 'horarios-tour') {
        const driverObj = driver({
          showProgress: true,
          nextBtnText: 'Siguiente →',
          prevBtnText: '← Anterior',
          doneBtnText: '¡Entendido!',
          steps: [
            { element: '#filtros-horarios', popover: { title: 'Vista Inteligente', description: 'Usa los filtros para ver solo el horario de un maestro específico o de un grupo particular.', side: "bottom", align: 'start' }},
            { element: '#vistas-horarios', popover: { title: 'Cambio de Vista', description: 'Alterna entre la Vista Semanal (tipo calendario) y la Vista de Tabla clásica.', side: "bottom", align: 'start' }}
          ]
        });
        driverObj.drive();
      }
    };
    window.addEventListener('start-tour', handleStartTour);
    return () => window.removeEventListener('start-tour', handleStartTour);
  }, []);

  const getTeacherById = (id: string) => teachers.find((t) => t.id === id);
  const getActiveTeachers = () => teachers.filter((t) => t.contractStatus === 'active');
  const activeTeachers = getActiveTeachers();

  // Estado del formulario de nueva asignación
  const [formData, setFormData] = useState({
    teacherId: '',
    templateSlotId: '',
    scheduleDay: '',
    startTime: '',
    endTime: '',
  });

  // Filtrar asignaciones
  const filteredAssignments = useMemo(() => {
    return assignments.filter((a) => {
      if (filterTeacher && a.teacherId !== filterTeacher) return false;
      if (filterGroup && a.groupId !== filterGroup) return false;
      return true;
    });
  }, [assignments, filterTeacher, filterGroup]);

  // Verificar conflictos de horario
  const checkConflict = (newAssignment: Omit<MockScheduleAssignment, 'id'>, checkList = assignments): string | null => {
    // 1. Validar que el maestro marcó este horario como disponible
    const isAvailable = teacherAvailability.some(av => 
      av.teacherId === newAssignment.teacherId &&
      av.dayOfWeek === newAssignment.scheduleDay &&
      av.startTime <= newAssignment.startTime &&
      av.endTime >= newAssignment.endTime
    );

    if (!isAvailable) {
      return 'El docente no está disponible en este horario completo o no ha marcado disponibilidad.';
    }

    for (const existing of checkList) {
      // Si ya hay otra materia asignada al mismo maestro en esa hora
      if (
        existing.teacherId === newAssignment.teacherId &&
        existing.scheduleDay === newAssignment.scheduleDay
      ) {
        if (newAssignment.startTime < existing.endTime && newAssignment.endTime > existing.startTime) {
          const teacher = getTeacherById(existing.teacherId);
          return `Conflicto: ${teacher?.firstName} ${teacher?.lastName} ya tiene una clase asignada de ${existing.startTime} a ${existing.endTime} el ${DAYS_OF_WEEK[existing.scheduleDay]}`;
        }
      }
      
      // Verificar conflicto de grupo
      if (
        existing.groupId === newAssignment.groupId &&
        existing.scheduleDay === newAssignment.scheduleDay
      ) {
        if (newAssignment.startTime < existing.endTime && newAssignment.endTime > existing.startTime) {
          const group = getGroupById(existing.groupId);
          return `Conflicto: El grupo ${group?.name} ya tiene clase de ${existing.startTime} a ${existing.endTime} el ${DAYS_OF_WEEK[existing.scheduleDay]}`;
        }
      }

      // Verificar conflicto de aula (Control Físico de Aulas)
      if (
        newAssignment.classroom &&
        existing.classroom === newAssignment.classroom &&
        existing.scheduleDay === newAssignment.scheduleDay
      ) {
        if (newAssignment.startTime < existing.endTime && newAssignment.endTime > existing.startTime) {
          return `Conflicto de Aula: El ${newAssignment.classroom} ya está ocupado de ${existing.startTime} a ${existing.endTime} el ${DAYS_OF_WEEK[existing.scheduleDay]}.`;
        }
      }
    }
    return null;
  };

  
  const handleAutoAssign = () => {
    let currentList = [...assignments];
    let newAssignedCount = 0;
    
    // Obtener materias pendientes
    const pending = availableTemplateSlots.flatMap(opt => opt[1]);
    
    for (const slot of pending) {
      const availabilitiesOnly = currentList.filter(a => a.isAvailable === true);
      let assigned = false;
      
      for (const av of availabilitiesOnly) {
        const testA = {
          teacherId: av.teacherId,
          subjectId: slot.subjectId,
          groupId: slot.tpl.groupId,
          scheduleDay: av.scheduleDay,
          startTime: av.startTime,
          endTime: av.endTime,
          classroom: slot.tpl.classroom,
          modulo: slot.tpl.modulo
        };
        
        if (!checkConflict(testA, currentList)) {
          currentList.push({
            ...testA,
            id: `mock-auto-${Date.now()}-${Math.random()}`
          });
          newAssignedCount++;
          assigned = true;
          break;
        }
      }
    }
    
    if (newAssignedCount > 0) {
      setAssignments(currentList);
      
      const affectedTeacherIds = [...new Set(currentList.filter(a => !a.isAvailable).map(a => a.teacherId))];
      Promise.all(
        affectedTeacherIds.map(tid => {
          const teacherAssignments = currentList.filter(a => a.teacherId === tid && !a.isAvailable);
          return fetch('/api/assignments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ teacherId: tid, assignments: teacherAssignments })
          });
        })
      ).then(() => {
        alert(`Asignación completada: Se asignaron y guardaron ${newAssignedCount} materias a los horarios disponibles.`);
      }).catch(err => {
        console.error(err);
        alert('Se asignaron localmente pero hubo un error al guardar en la base de datos.');
      });
    } else {
      alert('No se encontraron horarios compatibles para asignar automáticamente.');
    }
  };

  const handleSubmit = () => {
    setFormError(null);

    // Validar campos
    if (!formData.teacherId || !formData.templateSlotId || 
        formData.scheduleDay === '' || !formData.startTime || !formData.endTime) {
      setFormError('Todos los campos marcados con * son obligatorios');
      return;
    }

    if (formData.startTime >= formData.endTime) {
      setFormError('La hora de inicio debe ser anterior a la hora de fin');
      return;
    }

    const [tplId, subjectId] = formData.templateSlotId.split('_');
    const sourceTemplates = dbTemplates.length > 0 ? dbTemplates : MOCK_GROUP_TEMPLATES;
    const tpl = sourceTemplates.find(t => t.id === tplId);
    
    if (!tpl) {
      setFormError('Plantilla inválida');
      return;
    }

    const newAssignment: MockScheduleAssignment = {
      id: `mock-a${Date.now()}`,
      teacherId: formData.teacherId,
      subjectId: subjectId,
      groupId: tpl.groupId,
      scheduleDay: parseInt(formData.scheduleDay),
      startTime: formData.startTime,
      endTime: formData.endTime,
      classroom: tpl.classroom,
      modulo: tpl.modulo
    };

    const conflict = checkConflict(newAssignment);
    if (conflict) {
      setFormError(conflict);
      return;
    }

    setAssignPreview(newAssignment);
  };

  const confirmAssignment = () => {
    if (!assignPreview) return;
    
    const preview = assignPreview as any;
    let newAsg = [...assignments];
    
    if (preview.fusionGroupId) {
      // Actualizar todos los que compartan el fusionGroupId
      newAsg = newAsg.map(a => 
        a.fusionGroupId === preview.fusionGroupId 
          ? { ...a, teacherId: preview.teacherId, scheduleDay: preview.scheduleDay, startTime: preview.startTime, endTime: preview.endTime, classroom: preview.classroom }
          : a
      );
      if (!newAsg.find(a => a.id === preview.id)) {
        newAsg.push(preview);
      }
    } else {
      newAsg = newAsg.filter(a => a.id !== preview.id);
      newAsg.push(preview);
    }
    
    setAssignments(newAsg);
    setIsFormOpen(false);
    setAssignPreview(null);
    setFormData({
      teacherId: '',
      templateSlotId: '',
      scheduleDay: '',
      startTime: '',
      endTime: '',
    });

    // Guardar en la base de datos (usamos la ruta de single update para preservar fusiones correctamente en backend)
    fetch('/api/assignments/single', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(preview)
    })
    .catch(console.error)
    .finally(() => reloadScheduleData());
  };

  const getSuggestedTeachers = () => {
    if (formData.scheduleDay === '' || !formData.startTime || !formData.endTime) return [];
    
    return activeTeachers.filter(t => {
      // 1. Check if teacher marked this time as available
      const hasAvailability = assignments.some(a => 
        a.teacherId === t.id && 
        a.isAvailable && 
        a.scheduleDay === parseInt(formData.scheduleDay) &&
        a.startTime <= formData.startTime && 
        a.endTime >= formData.endTime
      );
      if (!hasAvailability) return false;

      // 2. Check if teacher is already booked
      const isBooked = assignments.some(a => 
        a.teacherId === t.id && 
        !a.isAvailable && 
        a.scheduleDay === parseInt(formData.scheduleDay) &&
        a.subjectId !== 'mock-s1' && // ignore mock-s1 availability slots
        !(formData.endTime <= a.startTime || formData.startTime >= a.endTime)
      );
      if (isBooked) return false;

      return true;
    });
  };

  const suggestedTeachers = getSuggestedTeachers();

  const handleDelete = (id: string) => {
    const newAsg = assignments.filter(a => a.id !== id);
    setAssignments(newAsg);
    
    // Save to server if we have teacherId
    const asg = assignments.find(a => a.id === id);
    if (asg) {
      fetch(`/api/assignments/${asg.teacherId}`, {
        method: 'DELETE',
        body: JSON.stringify({ assignmentId: id })
      }).catch(console.error);
    }
  };

  // Vista semanal: agrupar asignaciones por día y hora
  const weekHours = ['07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00'];

  const getAssignmentForSlot = (day: number, hour: string) => {
    return filteredAssignments.filter((a) => {
      return a.scheduleDay === day && a.startTime <= hour && a.endTime > hour;
    });
  };



  // Handlers para la Matriz Inteligente de Asignación (1-Click)
  const handleMatrixAssign = async (assignmentData: any) => {
    try {
      const res = await fetch('/api/assignments/single', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(assignmentData),
      });
      const data = await res.json();
      if (data.success) {
        const resAsg = await fetch(`/api/assignments?t=${Date.now()}`, { cache: 'no-store' }).then(r => r.json());
        if (resAsg.success) {
          setAssignments(resAsg.data);
        }
        return true;
      } else {
        showToast('Error al asignar: ' + (data.error || 'Ocurrió un error'), 'error');
        return false;
      }
    } catch (err) {
      console.error('Error in handleMatrixAssign:', err);
      showToast('Error de conexión al asignar materia.', 'error');
      return false;
    }
  };

  const handleMatrixUnassign = async (assignment: any) => {
    try {
      const preview = { ...assignment, teacherId: null };
      const res = await fetch('/api/assignments/single', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(preview),
      });
      const data = await res.json();
      if (data.success) {
        const resAsg = await fetch(`/api/assignments?t=${Date.now()}`, { cache: 'no-store' }).then(r => r.json());
        if (resAsg.success) {
          setAssignments(resAsg.data);
        }
        showToast('Docente desasignado de la materia.', 'info');
        return true;
      } else {
        showToast('Error al desasignar: ' + (data.error || 'Ocurrió un error'), 'error');
        return false;
      }
    } catch (err) {
      console.error('Error in handleMatrixUnassign:', err);
      showToast('Error de conexión al desasignar materia.', 'error');
      return false;
    }
  };

  // Resumen en tiempo real de estado de publicación de horarios
  const publishSummary = useMemo(() => {
    const teacherIdsWithClasses = new Set(
      assignments.filter(a => a.teacherId && !a.isAvailable).map(a => a.teacherId)
    );
    const activeWithClasses = teachers.filter(
      t => t.contractStatus !== 'inactive' && teacherIdsWithClasses.has(t.id)
    );
    const publishedCount = activeWithClasses.filter(t => Boolean(t.schedulesPublishedAt)).length;
    const pendingCount = activeWithClasses.length - publishedCount;
    const selectedTeacher = filterTeacher ? teachers.find(t => t.id === filterTeacher) : null;
    return {
      totalWithClasses: activeWithClasses.length,
      publishedCount,
      pendingCount,
      selectedTeacherPublished: Boolean(selectedTeacher?.schedulesPublishedAt),
    };
  }, [teachers, assignments, filterTeacher]);

  const handlePublishSchedules = () => {
    setIsPublishModalOpen(true);
  };

  const handlePrint = (mode: 'groups' | 'teachers', targetId: string | null = null) => {
    setPrintMode(mode);
    setPrintTargetId(targetId);
    setTimeout(() => {
      window.print();
      setPrintTargetId(null);
    }, 300);
  };

  const handleDownloadPNG = (mode: 'groups' | 'teachers', targetId: string | null = null) => {
    setIsCapturing(true);
    setPrintMode(mode);
    setPrintTargetId(targetId);
    // Le damos tiempo a que React actualice el DOM quitando la clase hidden
    setTimeout(async () => {
      try {
        const html2canvas = (await import('html2canvas')).default;
        const containerId = mode === 'groups' ? 'print-container' : 'print-container-teachers';
        const element = document.getElementById(containerId);
        if (element) {
          const canvas = await html2canvas(element, { scale: 2 });
          const dataURL = canvas.toDataURL('image/png');
          const link = document.createElement('a');
          link.href = dataURL;
          link.download = `Horario_${mode === 'groups' ? 'Alumnos' : 'Docente'}_${targetId ? targetId.substring(0,6) : 'Todos'}.png`;
          link.click();
        }
      } catch (error) {
        console.error("Error al generar el PNG", error);
      } finally {
        setIsCapturing(false);
        setPrintTargetId(null);
      }
    }, 300);
  };

  return (
    <>
    <div className="max-w-[1380px] mx-auto px-5 sm:px-7 py-5 print:hidden">
      <PageHeader
        section="Planeación"
        title="Horarios"
        subtitle="Asignación de carga académica por grupo, día, horario y aula con verificación de empalmes."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsClassroomsModalOpen(true)}
              title="Administrar catálogo de aulas sin salir de Horarios"
            >
              <Settings2 className="w-3.5 h-3.5" />
              Aulas ({classrooms.length})
            </Button>
            <Button
              size="sm"
              onClick={() => handlePublishSchedules()}
            >
              <Send className="w-3.5 h-3.5" />
              {filterTeacher
                ? publishSummary.selectedTeacherPublished
                  ? 'Validar envío (docente)'
                  : 'Validar y enviar a docente'
                : publishSummary.pendingCount > 0
                  ? `Validar y enviar (${publishSummary.pendingCount})`
                  : 'Validar y enviar horarios'}
            </Button>
          </>
        }
      />

      {/* Barra compacta de vista, filtros y resumen */}
      <div id="filtros-horarios" className="bg-white rounded-[6px] border border-[#e2e0da] p-3.5 mb-5">
        <div className="flex flex-wrap items-center gap-3">
          {/* Selector de vista */}
          <div id="vistas-horarios" className="inline-flex rounded-[5px] border border-[#dcd9d0] bg-[#f8f7f4] p-0.5 gap-0.5">
            <button
              onClick={() => setViewMode('matrix')}
              className={cn(
                'px-3 py-1.5 text-[12px] font-medium rounded-[4px] transition-colors flex items-center gap-1.5 cursor-pointer',
                viewMode === 'matrix'
                  ? 'bg-[#061266] text-white'
                  : 'text-[#5b6270] hover:text-[#181b20] hover:bg-white'
              )}
            >
              <TableIcon className="w-3.5 h-3.5" />
              Asignación
            </button>
            <button
              onClick={() => setViewMode('week')}
              className={cn(
                'px-3 py-1.5 text-[12px] font-medium rounded-[4px] transition-colors flex items-center gap-1.5 cursor-pointer',
                viewMode === 'week'
                  ? 'bg-[#061266] text-white'
                  : 'text-[#5b6270] hover:text-[#181b20] hover:bg-white'
              )}
            >
              <Calendar className="w-3.5 h-3.5" />
              Semanal
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={cn(
                'px-3 py-1.5 text-[12px] font-medium rounded-[4px] transition-colors flex items-center gap-1.5 cursor-pointer',
                viewMode === 'table'
                  ? 'bg-[#061266] text-white'
                  : 'text-[#5b6270] hover:text-[#181b20] hover:bg-white'
              )}
            >
              <UserCheck className="w-3.5 h-3.5" />
              Por docente
            </button>
          </div>

          <div className="h-5 w-px bg-[#e2e0da] hidden sm:block" />

          {/* Filtro por docente */}
          <div className="flex items-center gap-1.5">
            <select
              value={filterTeacher}
              onChange={(e) => setFilterTeacher(e.target.value)}
              className="px-2.5 py-1.5 border border-[#cfccc4] rounded-[5px] text-[12px] text-[#181b20] bg-white focus:outline-none focus:border-[#061266]"
            >
              <option value="">Todos los docentes</option>
              {teachers.filter(t => t.contractStatus !== 'inactive').map((t) => (
                <option key={t.id} value={t.id}>
                  {t.firstName} {t.lastName}
                </option>
              ))}
            </select>
            {filterTeacher && (
              <div className="flex gap-1">
                <Button size="sm" variant="outline" onClick={() => handlePrint('teachers', filterTeacher)} className="h-7 px-2 text-[11px]" title="Imprimir PDF docente">PDF</Button>
                <Button size="sm" variant="outline" onClick={() => handleDownloadPNG('teachers', filterTeacher)} disabled={isCapturing} className="h-7 px-2 text-[11px]" title="Descargar PNG docente">{isCapturing && printMode === 'teachers' && printTargetId === filterTeacher ? '...' : 'PNG'}</Button>
              </div>
            )}
          </div>

          {/* Filtro por grupo */}
          <div className="flex items-center gap-1.5">
            <select
              value={filterGroup}
              onChange={(e) => setFilterGroup(e.target.value)}
              className="px-2.5 py-1.5 border border-[#cfccc4] rounded-[5px] text-[12px] text-[#181b20] bg-white focus:outline-none focus:border-[#061266]"
            >
              <option value="">Todos los grupos</option>
              {groupedGroups.map(([groupName, grpList]) => (
                <optgroup key={groupName} label={groupName}>
                  {grpList.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            {filterGroup && (
              <div className="flex gap-1">
                <Button size="sm" variant="outline" onClick={() => handlePrint('groups', filterGroup)} className="h-7 px-2 text-[11px]" title="Imprimir PDF grupo">PDF</Button>
                <Button size="sm" variant="outline" onClick={() => handleDownloadPNG('groups', filterGroup)} disabled={isCapturing} className="h-7 px-2 text-[11px]" title="Descargar PNG grupo">{isCapturing && printMode === 'groups' && printTargetId === filterGroup ? '...' : 'PNG'}</Button>
              </div>
            )}
          </div>

          {(filterTeacher || filterGroup) && (
            <button
              onClick={() => { setFilterTeacher(''); setFilterGroup(''); }}
              className="text-[12px] text-[#b91c1c] hover:underline font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Limpiar
            </button>
          )}

          {/* Indicadores de estado en línea */}
          <div className="ml-auto flex flex-wrap items-center gap-4 text-[12px] text-[#5b6270] tabular-nums">
            <span>
              Docentes con carga: <strong className="text-[#181b20]">{publishSummary.totalWithClasses}</strong>
            </span>
            <span>
              Publicados: <strong className="text-[#166534]">{publishSummary.publishedCount}</strong>
              {publishSummary.pendingCount > 0 && (
                <span className="text-[#b45309] ml-1">({publishSummary.pendingCount} en borrador)</span>
              )}
            </span>
            <span>
              Aulas en uso:{' '}
              <strong className="text-[#181b20]">
                {new Set(assignments.filter(a => a.teacherId && !a.isAvailable && a.classroom).map(a => a.classroom)).size}
              </strong>
              /{classrooms.length}
            </span>
            <span className="text-[#7c8290]">
              {filteredAssignments.length} registro{filteredAssignments.length !== 1 ? 's' : ''}
            </span>
          </div>
        </div>
      </div>

        {/* ============ VISTA MATRIZ INTELIGENTE (Opción 1) ============ */}
        {viewMode === 'matrix' && (
          <AssignmentMatrixTable
            templates={dbTemplates}
            groups={groups}
            subjects={subjects}
            teachers={teachers}
            assignments={assignments}
            teacherAvailability={teacherAvailability}
            classrooms={classrooms}
            careers={careers}
            bimestres={bimestres}
            academicYear={activeAcademicYear}
            onAssign={handleMatrixAssign}
            onUnassign={handleMatrixUnassign}
            onRefreshData={reloadScheduleData}
          />
        )}

        {/* ============ VISTA SEMANAL ============ */}
        {viewMode === 'week' && (
          <div className="bg-white rounded-[6px] border border-[#e2e0da] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]">
                <thead>
                  <tr className="bg-[#f8f7f4] border-b border-[#e2e0da]">
                    <th className="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5b6270] w-20 sticky left-0 bg-[#f8f7f4]">
                      Hora
                    </th>
                    {DAYS_OF_WEEK.map((day, i) => (
                      <th key={i} className="px-3 py-2.5 text-center text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5b6270] min-w-[155px]">
                        {day}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {weekHours.map((hour) => (
                    <tr key={hour} className="border-b border-gray-100 hover:bg-gray-50/50">
                      <td className="px-3 py-3 text-gray-500 font-mono text-xs font-semibold sticky left-0 bg-white border-r border-gray-100">
                        {hour}
                      </td>
                      {DAYS_OF_WEEK.map((_, dayIndex) => {
                        const slotAssignments = getAssignmentForSlot(dayIndex, hour);
                        return (
                          <td key={dayIndex} className="px-1 py-1 align-top">
                            {slotAssignments.map((a) => {
                              const teacher = getTeacherById(a.teacherId);
                              const subject = getSubjectById(a.subjectId);
                              const group = getGroupById(a.groupId);
                              const colors = getTeacherColor(a.teacherId);
                              // Solo mostrar en la primera hora del bloque
                              if (a.startTime !== hour) return null;
                              return (
                                <div
                                  key={a.id}
                                  className={cn(
                                    'rounded-lg border-l-4 px-2 py-1.5 mb-1 cursor-default',
                                    colors.bg, colors.border
                                  )}
                                  title={`${teacher?.firstName} ${teacher?.lastName} — ${subject?.name} — ${group?.name}\n${a.startTime} - ${a.endTime}${a.classroom ? `\nAula: ${a.classroom}` : ''}`}
                                >
                                  <p className={cn('font-semibold text-xs leading-tight', colors.text)}>
                                    {subject?.name}
                                  </p>
                                  <p className="text-[11px] text-gray-600 leading-tight mt-0.5">
                                    {teacher?.firstName} {teacher?.lastName?.charAt(0)}.
                                  </p>
                                  <p className="text-[11px] text-gray-500 leading-tight">
                                    {group?.name} · {a.startTime}-{a.endTime}
                                  </p>
                                  {a.classroom && (
                                    <p className="text-[10px] text-gray-400 leading-tight flex items-center gap-0.5">
                                      <MapPin className="w-2.5 h-2.5 inline text-gray-400 flex-shrink-0" />
                                      {a.classroom}
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Leyenda de colores */}
            <div className="flex flex-wrap items-center gap-4 p-4 bg-gray-50 border-t border-gray-200">
              <span className="text-xs font-semibold text-gray-500 uppercase">Maestros:</span>
              {teachers.filter(t => t.contractStatus !== 'inactive').map((t) => {
                const colors = getTeacherColor(t.id);
                return (
                  <div key={t.id} className="flex items-center gap-1.5">
                    <span className={cn('w-3 h-3 rounded-sm border-l-2', colors.bg, colors.border)} />
                    <span className="text-xs text-gray-600">{t.firstName} {t.lastName}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ============ VISTA TABLA ============ */}
        {viewMode === 'table' && (
          <div className="bg-transparent space-y-8">
            {(() => {
              const allTeacherIds = new Set([
                ...filteredAssignments.map(a => a.teacherId),
                ...teacherAvailability.map(av => av.teacherId)
              ]);
              const teachersInView = Array.from(allTeacherIds).filter(tid => {
                if (!tid) return false;
                if (filterTeacher && tid !== filterTeacher) return false;
                if (filterGroup) {
                  return filteredAssignments.some(a => a.teacherId === tid && a.groupId === filterGroup);
                }
                return true;
              });
              if (teachersInView.length === 0) {
                return (
                  <div className="bg-white rounded-xl shadow-md p-16 text-center border border-gray-100">
                    <div className="w-16 h-16 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
                      <CalendarX2 className="w-8 h-8" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-800 mb-2">No hay horarios disponibles</h3>
                    <p className="text-sm text-gray-500">
                      {filterTeacher ? 'Este docente no ha enviado su disponibilidad o no tienes grupos seleccionados.' : 'No hay docentes con disponibilidad o clases que coincidan con los filtros.'}
                    </p>
                  </div>
                );
              }

              return teachersInView.map(tid => {
                const teacher = getTeacherById(tid);
                if (!teacher) return null;

                const tAssignments = filteredAssignments
                  .filter(a => a.teacherId === tid)
                  .sort((a, b) => (a.scheduleDay || -1) - (b.scheduleDay || -1) || (a.startTime || '').localeCompare(b.startTime || ''));

                return (
                  <div key={tid} className="bg-white rounded-[6px] border border-[#e2e0da] overflow-hidden">
                    {/* Header del Docente */}
                    <div className="bg-[#061266] text-white px-5 py-3 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-white/15 rounded-[4px] flex items-center justify-center font-semibold text-[12px]">
                          {teacher.firstName?.charAt(0)}{teacher.lastName?.charAt(0)}
                        </div>
                        <h3 className="font-semibold text-[14px] tracking-wide uppercase">{teacher.firstName} {teacher.lastName}</h3>
                      </div>
                      <div className="flex items-center gap-2">
                        {tAssignments.length > 0 && (
                          <div className="flex gap-1">
                            <Button size="sm" variant="outline" onClick={() => handlePrint('teachers', teacher.id)} className="h-6 px-2 text-[11px] text-white border-white/25 hover:bg-white/15 hover:text-white bg-transparent" title="Imprimir PDF">PDF</Button>
                            <Button size="sm" variant="outline" onClick={() => handleDownloadPNG('teachers', teacher.id)} disabled={isCapturing} className="h-6 px-2 text-[11px] text-white border-white/25 hover:bg-white/15 hover:text-white bg-transparent" title="Descargar PNG">{isCapturing && printMode === 'teachers' && printTargetId === teacher.id ? '...' : 'PNG'}</Button>
                          </div>
                        )}
                        <span className="text-[11px] font-medium bg-white/15 text-white px-2.5 py-0.5 rounded-[4px] tabular-nums">
                          {tAssignments.length} registro{tAssignments.length !== 1 ? 's' : ''}
                        </span>
                      </div>
                    </div>
                    
                    {/* Tabla de Horarios */}
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-gray-50 border-b border-gray-200">
                          <tr>
                            <th className="px-6 py-3 text-left font-semibold text-gray-700 w-[15%]">Día</th>
                            <th className="px-6 py-3 text-left font-semibold text-gray-700 w-[20%]">Disponibilidad</th>
                            <th className="px-6 py-3 text-left font-semibold text-gray-700 w-[65%]">Asignación de Clase</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(() => {
                            const tAvailabilities = teacherAvailability.filter(av => av.teacherId === teacher.id);
                            const orphanedAssignments = tAssignments.filter(a => !tAvailabilities.some(av => a.scheduleDay === av.dayOfWeek && a.startTime >= av.startTime && a.endTime <= av.endTime));

                            return (
                              <>
                                {tAvailabilities.map(av => {
                                  const blockAssignments = tAssignments.filter(a => 
                                    a.scheduleDay === av.dayOfWeek &&
                                    a.startTime >= av.startTime &&
                                    a.endTime <= av.endTime
                                  );

                                  return (
                                    <React.Fragment key={av.id}>
                                      <tr className="border-b border-emerald-100 bg-emerald-50/30">
                                        <td className="px-6 py-4 font-black uppercase text-emerald-900">
                                          {DAYS_OF_WEEK[av.dayOfWeek]}
                                        </td>
                                        <td className="px-6 py-4 font-mono font-semibold text-emerald-900">
                                          {av.startTime} — {av.endTime} <span className="block text-xs text-emerald-600">Bloque Disponible</span>
                                        </td>
                                        <td className="px-6 py-3">
                                          <select
                                            className="w-full px-3 py-2 border rounded-lg text-sm font-medium focus:ring-2 outline-none transition-shadow bg-white border-emerald-300 text-emerald-800 focus:ring-emerald-500"
                                            value=""
                                            onChange={(e) => {
                                              const val = e.target.value;
                                              if (val !== "") {
                                                let defaultStartTime = av.startTime;
                                                if (blockAssignments.length > 0) {
                                                  const latestEnd = [...blockAssignments].sort((a, b) => b.endTime.localeCompare(a.endTime))[0].endTime;
                                                  defaultStartTime = latestEnd;
                                                }

                                                setFormData({
                                                  teacherId: teacher.id,
                                                  templateSlotId: val,
                                                  scheduleDay: av.dayOfWeek.toString(),
                                                  startTime: defaultStartTime,
                                                  endTime: ''
                                                });
                                                setIsFormOpen(true);
                                                e.target.value = "";
                                              }
                                            }}
                                          >
                                            <option value="">+ Asignar nueva clase en este bloque...</option>
                                            {availableTemplateSlots.map(([groupName, options]) => (
                                              <optgroup key={groupName} label={groupName}>
                                                {options.map((opt: any) => (
                                                  <option key={opt.id} value={opt.id}>{opt.label}</option>
                                                ))}
                                              </optgroup>
                                            ))}
                                          </select>
                                        </td>
                                      </tr>
                                      
                                      {blockAssignments.map(a => {
                                        const isAssigned = a.subjectId && a.subjectId !== 'mock-s1';
                                        const assignedSubject = isAssigned ? getSubjectById(a.subjectId) : null;
                                        const assignedGroup = isAssigned ? getGroupById(a.groupId) : null;
                                        
                                        return (
                                          <tr key={a.id} className="border-b border-gray-100 bg-blue-50/50 hover:bg-blue-100/70 border-l-4 border-l-blue-500">
                                            <td className="px-6 py-3 font-black uppercase text-blue-900 text-right">
                                              <span className="text-xs text-gray-500 block mr-4">Asignado:</span>
                                            </td>
                                            <td className="px-6 py-3 font-mono font-semibold text-blue-900 text-sm">
                                              ↳ {a.startTime} — {a.endTime}
                                            </td>
                                            <td className="px-6 py-2">
                                              <div className="flex items-center gap-2">
                                                <div className="flex-1 px-3 py-2 border rounded-lg text-sm font-medium bg-white border-blue-300 text-blue-900 shadow-sm truncate flex justify-between items-center">
                                      <span className="flex items-center gap-1.5"><GraduationCap className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" /> Mód {a.modulo} | {assignedGroup?.name} - {assignedSubject?.name} ({a.classroom}) {a.fusionGroupId && <span className="ml-2 inline-flex items-center text-orange-500" title="Clase Fusionada"><Link2 className="w-3.5 h-3.5" /></span>}</span>
                                                  {a.createdBy && (
                                                    <span className="text-xs text-blue-600 font-normal italic print:hidden pl-2 border-l border-blue-200">
                                                      Asignado por: {a.createdBy.firstName || a.createdBy.email.split('@')[0]}
                                                    </span>
                                                  )}
                                                </div>
                                                <button 
                                                  onClick={() => {
                                                    if (a.fusionGroupId) {
                                                      const preview = { ...a, teacherId: null };
                                                      const newAsg = assignments.map(x => x.fusionGroupId === a.fusionGroupId ? { ...x, teacherId: null } : x);
                                                      setAssignments(newAsg);
                                                      fetch('/api/assignments/single', {
                                                        method: 'POST',
                                                        headers: { 'Content-Type': 'application/json' },
                                                        body: JSON.stringify(preview)
                                                      }).catch(console.error).finally(() => reloadScheduleData());
                                                    } else {
                                                      const newAsg = assignments.filter(x => x.id !== a.id);
                                                      setAssignments(newAsg);
                                                      fetch('/api/assignments', {
                                                        method: 'POST',
                                                        headers: { 'Content-Type': 'application/json' },
                                                        body: JSON.stringify({ teacherId: teacher.id, assignments: newAsg.filter(x => x.teacherId === teacher.id) })
                                                      }).catch(console.error);
                                                    }
                                                  }}
                                                  className="px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg font-bold border border-transparent hover:border-red-200 transition-colors"
                                                  title="Eliminar Asignación"
                                                >
                                                  <X className="w-4 h-4" />
                                                </button>
                                              </div>
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </React.Fragment>
                                  );
                                })}

                                {orphanedAssignments.map(a => {
                                  const isAssigned = a.subjectId && a.subjectId !== 'mock-s1';
                                  const assignedSubject = isAssigned ? getSubjectById(a.subjectId) : null;
                                  const assignedGroup = isAssigned ? getGroupById(a.groupId) : null;
                                  
                                  return (
                                    <tr key={a.id} className="border-b border-red-100 bg-red-50/50 hover:bg-red-100/70 border-l-4 border-l-red-500">
                                      <td className="px-6 py-3 font-black uppercase text-red-900">
                                        {DAYS_OF_WEEK[a.scheduleDay]}
                                        <span className="text-[10px] text-red-500 block leading-tight">Fuera de disp.</span>
                                      </td>
                                      <td className="px-6 py-3 font-mono font-semibold text-red-900 text-sm">
                                        {a.startTime} — {a.endTime}
                                      </td>
                                      <td className="px-6 py-2">
                                        <div className="flex items-center gap-2">
                                          <div className="flex-1 px-3 py-2 border rounded-lg text-sm font-medium bg-white border-red-300 text-red-900 shadow-sm truncate flex justify-between items-center">
                                            <span className="flex items-center gap-1.5"><GraduationCap className="w-3.5 h-3.5 text-red-600 flex-shrink-0" /> Mód {a.modulo} | {assignedGroup?.name} - {assignedSubject?.name} ({a.classroom}) {a.fusionGroupId && <span className="ml-2 inline-flex items-center text-orange-500" title="Clase Fusionada"><Link2 className="w-3.5 h-3.5" /></span>}</span>
                                            {a.createdBy && (
                                              <span className="text-xs text-red-600 font-normal italic print:hidden pl-2 border-l border-red-200">
                                                Asignado por: {a.createdBy.firstName || a.createdBy.email.split('@')[0]}
                                              </span>
                                            )}
                                          </div>
                                          <button 
                                            onClick={() => {
                                              if (a.fusionGroupId) {
                                                const preview = { ...a, teacherId: null };
                                                const newAsg = assignments.map(x => x.fusionGroupId === a.fusionGroupId ? { ...x, teacherId: null } : x);
                                                setAssignments(newAsg);
                                                fetch('/api/assignments/single', {
                                                  method: 'POST',
                                                  headers: { 'Content-Type': 'application/json' },
                                                  body: JSON.stringify(preview)
                                                }).catch(console.error).finally(() => reloadScheduleData());
                                              } else {
                                                const newAsg = assignments.filter(x => x.id !== a.id);
                                                setAssignments(newAsg);
                                                fetch('/api/assignments', {
                                                  method: 'POST',
                                                  headers: { 'Content-Type': 'application/json' },
                                                  body: JSON.stringify({ teacherId: teacher.id, assignments: newAsg.filter(x => x.teacherId === teacher.id) })
                                                }).catch(console.error);
                                              }
                                            }}
                                            className="px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg font-bold border border-transparent hover:border-red-200 transition-colors"
                                            title="Eliminar Asignación"
                                          >
                                            <X className="w-4 h-4" />
                                          </button>
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </>
                            );
                          })()}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        )}
      {/* ============ MODAL: Nueva Asignación ============ */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => { setIsFormOpen(false); setFormError(null); }}
        title="Nueva Asignación de Horario"
        size="lg"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => { setIsFormOpen(false); setFormError(null); }}>
              Cancelar
            </Button>
            <Button onClick={handleSubmit}>
              Crear Asignación
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {formError && (
            <div className="p-3 bg-red-50 border border-red-300 rounded-lg text-red-700 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Maestro */}
          <div>
            <div className="flex justify-between items-end mb-1">
              <label className="block text-sm font-medium text-gray-700">Maestro *</label>
              {formData.scheduleDay !== '' && formData.startTime && formData.endTime && (
                <button
                  type="button"
                  onClick={() => {
                    if (suggestedTeachers.length > 0) {
                      setFormData(prev => ({ ...prev, teacherId: suggestedTeachers[0].id }));
                    } else {
                      setFormError('No hay maestros disponibles para este horario.');
                    }
                  }}
                  className="text-[11px] font-medium text-[#061266] hover:underline px-2 py-0.5 rounded-[4px] bg-[#f1efe9]"
                >
                  Sugerir docente disponible
                </button>
              )}
            </div>
            <select
              value={formData.teacherId}
              onChange={(e) => setFormData({ ...formData, teacherId: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">Seleccionar maestro...</option>
              {suggestedTeachers.length > 0 && formData.scheduleDay !== '' && (
                <optgroup label="Maestros Disponibles (Sugeridos)">
                  {suggestedTeachers.map(t => (
                    <option key={`sug-${t.id}`} value={t.id}>
                      {t.firstName} {t.lastName}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Todos los maestros">
                {activeTeachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.firstName} {t.lastName}
                  </option>
                ))}
              </optgroup>
            </select>
            {activeTeachers.length === 0 && (
              <p className="text-xs text-amber-600 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                No hay maestros activos. Ve a la sección de Maestros para activar alguno.
              </p>
            )}
          </div>

          {/* Plantilla */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Materia desde Plantilla *</label>
            <select
              value={formData.templateSlotId}
              onChange={(e) => setFormData({ ...formData, templateSlotId: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">Seleccionar materia de plantilla...</option>
              {availableTemplateSlots.map(([groupName, options]) => (
                <optgroup key={groupName} label={groupName}>
                  {options.map((opt: any) => (
                    <option key={opt.id} value={opt.id}>{opt.label}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          {/* Día */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Día de la semana *</label>
            <select
              value={formData.scheduleDay}
              onChange={(e) => setFormData({ ...formData, scheduleDay: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">Seleccionar día...</option>
              {DAYS_OF_WEEK.map((day, i) => (
                <option key={i} value={i}>
                  {day}
                </option>
              ))}
            </select>
          </div>

          {/* Horario */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Hora inicio *</label>
              <select
                value={formData.startTime}
                onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Inicio...</option>
                {TIME_SLOTS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Hora fin *</label>
              <select
                value={formData.endTime}
                onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Fin...</option>
                {TIME_SLOTS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </Modal>

      {/* Modal de Vista Previa de Asignación */}
      {assignPreview && (
        <Modal 
          isOpen={!!assignPreview} 
          onClose={() => setAssignPreview(null)} 
          title="Vista Previa de Asignación"
        >
          <div className="p-2">
            <div className="bg-[#f8f7f4] border-l-2 border-[#166534] p-3.5 mb-5 rounded-r-[4px]">
              <h3 className="text-[#166534] font-semibold text-[13px] mb-0.5">Sin conflictos detectados</h3>
              <p className="text-[12px] text-[#5b6270]">
                El docente, grupo y aula están libres en el horario seleccionado.
              </p>
            </div>

            <div className="space-y-4 mb-8 bg-gray-50 p-4 rounded-xl border border-gray-100">
              <div className="flex justify-between border-b pb-2">
                <span className="text-gray-500 text-sm">Maestro:</span>
                <span className="font-bold">{getTeacherById(assignPreview.teacherId)?.firstName} {getTeacherById(assignPreview.teacherId)?.lastName}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-gray-500 text-sm">Materia:</span>
                <span className="font-bold">{getSubjectById(assignPreview.subjectId)?.name}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-gray-500 text-sm">Grupo:</span>
                <span className="font-bold">{getGroupById(assignPreview.groupId)?.name}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-gray-500 text-sm">Horario:</span>
                <span className="font-bold text-blue-600 uppercase">
                  {DAYS_OF_WEEK[assignPreview.scheduleDay]} de {assignPreview.startTime} a {assignPreview.endTime}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 text-sm">Aula:</span>
                <span className="font-bold">{assignPreview.classroom || 'No especificada'}</span>
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setAssignPreview(null)}>
                Modificar
              </Button>
              <Button onClick={confirmAssignment}>
                Confirmar y asignar
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal de Validación Previa y Envío de Horarios al Portal Docente */}
      <PublishSchedulesModal
        isOpen={isPublishModalOpen}
        onClose={() => setIsPublishModalOpen(false)}
        teachers={teachers}
        assignments={assignments}
        teacherAvailability={teacherAvailability}
        subjects={subjects.length > 0 ? subjects : MOCK_SUBJECTS}
        groups={groups}
        filterTeacherId={filterTeacher || undefined}
        onPublished={reloadScheduleData}
      />

      {/* Acceso Rápido: Catálogo de Aulas sin salir de Horarios */}
      <QuickClassroomsModal
        isOpen={isClassroomsModalOpen}
        onClose={() => setIsClassroomsModalOpen(false)}
        classrooms={classrooms}
        onUpdated={reloadScheduleData}
      />
    </div>
    
    {printMode === 'groups' && (
      <PrintGroups 
        assignments={assignments.filter(a => printTargetId ? a.groupId === printTargetId : (filterGroup ? a.groupId === filterGroup : true))} 
        teachers={teachers}
        subjects={subjects.length > 0 ? subjects : MOCK_SUBJECTS}
        groups={groups}
        isCapturing={isCapturing && printMode === 'groups'} 
      />
    )}
    {printMode === 'teachers' && (
      <PrintTeachers 
        assignments={assignments.filter(a => printTargetId ? a.teacherId === printTargetId : (filterTeacher ? a.teacherId === filterTeacher : true))} 
        teachers={teachers}
        subjects={subjects.length > 0 ? subjects : MOCK_SUBJECTS}
        groups={groups}
        isCapturing={isCapturing && printMode === 'teachers'} 
      />
    )}
    </>
  );
}

export default function HorariosPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-gray-500">Cargando gestión de horarios...</div>}>
      <HorariosContent />
    </Suspense>
  );
}
