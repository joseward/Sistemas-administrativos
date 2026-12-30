'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import Link from 'next/link';
import { Button, Modal } from '@/components/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import { MOCK_ASSIGNMENTS, MockGroupTemplate, DAYS_OF_WEEK } from '@/lib/mockData';
import { CatalogManagerModal } from '@/components/grupos/CatalogManagerModal';
import { AssignmentEditModal } from '@/components/grupos/AssignmentEditModal';
import { TemplateCreatorModal } from '@/components/grupos/TemplateCreatorModal';
import { CloneTemplateModal } from '@/components/grupos/CloneTemplateModal';
import { QuickAddGroupModal } from '@/components/grupos/QuickAddGroupModal';
import { AcademicManagerGroupPanel } from '@/components/grupos/AcademicManagerGroupPanel';
import { useCurriculum } from '@/context/CurriculumContext';
import {
  Plus,
  ArrowRight,
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  Search,
  ChevronDown,
  Settings,
  LayoutList,
  Columns,
} from 'lucide-react';

const GRADES_LIST = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export default function GruposPage() {
  const [teachers, setTeachers] = useState<any[]>([]);
  const [filters, setFilters] = useState({
    academicYear: 'Todos los años',
    modulo: '',
    cuatrimestre: '', // '' = Todos los grados, o '1'..'10'
    nivelAcademico: '',
    careerId: '',
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [isCatalogModalOpen, setIsCatalogModalOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<any>(null);
  const [assignmentSubjectName] = useState('');
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [isQuickAddGroupOpen, setIsQuickAddGroupOpen] = useState(false);

  // Selector desplegable de Plan de Estudios con buscador interno (Foto 3)
  const [isCareerDropdownOpen, setIsCareerDropdownOpen] = useState(false);
  const [careerSearchQuery, setCareerSearchQuery] = useState('');
  const careerDropdownRef = useRef<HTMLDivElement>(null);

  // Grupo seleccionado en la Columna 2 para mostrar en el panel derecho (Foto 4)
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [showAllExpanded, setShowAllExpanded] = useState<boolean>(false);

  // Estado para gestión rápida de módulos y clonación
  const [activeModules, setActiveModules] = useState<Record<string, number>>({});
  const [cloningData, setCloningData] = useState<{ template: any; group: any } | null>(null);
  const [addingSubjectToTemplateId, setAddingSubjectToTemplateId] = useState<string | null>(null);

  // Promote Preview State (Individual y Masiva)
  const [promotePreview, setPromotePreview] = useState<{
    group: any;
    template: MockGroupTemplate;
    nextCuatri: number;
    nextModulo: number;
    nextSubjects: any[];
    isNextCuatri: boolean;
  } | null>(null);
  const [bulkPromoteList, setBulkPromoteList] = useState<Array<{
    group: any;
    careerName: string;
    template: MockGroupTemplate;
    nextCuatri: number;
    nextModulo: number;
    nextSubjects: any[];
    isNextCuatri: boolean;
  }> | null>(null);
  const [isBulkPromoting, setIsBulkPromoting] = useState(false);
  const [templateToEdit, setTemplateToEdit] = useState<MockGroupTemplate | null>(null);

  const [assignments, setAssignments] = useState<any[]>([]);
  const [teacherAvailability, setTeacherAvailability] = useState<any[]>([]);
  const {
    careers = [],
    subjects = [],
    groups = [],
    templates = [],
    academicYears = [],
    bimestres = [],
    cuatrimestres = [],
    classrooms = [],
    refreshData = () => {},
  } = useCurriculum() || {};

  const reloadAllAssignmentsAndData = () => {
    refreshData();
    const ts = Date.now();
    const opts: RequestInit = { cache: 'no-store' };
    fetch(`/api/assignments?t=${ts}`, opts)
      .then(r => r.json())
      .then(data => {
        setAssignments(data.data || data.assignments || (Array.isArray(data) ? data : []));
      })
      .catch(console.error);
  };

  useEffect(() => {
    const loadAuxData = () => {
      const ts = Date.now();
      const opts: RequestInit = { cache: 'no-store' };
      fetch(`/api/assignments?t=${ts}`, opts)
        .then(r => r.json())
        .then(data => {
          setAssignments(data.data || data.assignments || (Array.isArray(data) ? data : []));
        })
        .catch(console.error);

      fetch(`/api/teachers?t=${ts}`, opts)
        .then(res => res.json())
        .then(data => {
          setTeachers(data.data || data.teachers || (Array.isArray(data) ? data : []));
        })
        .catch(err => console.error('Error fetching teachers', err));

      fetch(`/api/availability?t=${ts}`, opts)
        .then(r => r.json())
        .then(data => {
          if (Array.isArray(data)) setTeacherAvailability(data);
          else if (data.data && Array.isArray(data.data)) setTeacherAvailability(data.data);
        })
        .catch(() => {});
    };

    loadAuxData();
    if (typeof window !== 'undefined') {
      const savedYear = localStorage.getItem('aztlan_active_year');
      const savedMod = localStorage.getItem('aztlan_active_modulo_val');
      if (savedYear || savedMod) {
        setFilters(prev => ({
          ...prev,
          academicYear: savedYear || 'Todos los años',
          modulo: savedMod || '',
        }));
      }
    }
    const onCycleChanged = (e: Event) => {
      const detail = (e as CustomEvent).detail || {};
      setFilters(prev => ({
        ...prev,
        academicYear: detail.year || 'Todos los años',
        modulo: detail.modulo ? String(detail.modulo) : '',
      }));
    };
    window.addEventListener('catalog-updated', loadAuxData);
    window.addEventListener('cycle-changed', onCycleChanged);
    return () => {
      window.removeEventListener('catalog-updated', loadAuxData);
      window.removeEventListener('cycle-changed', onCycleChanged);
    };
  }, []);

  // Cerrar el dropdown de Plan de Estudios al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (careerDropdownRef.current && !careerDropdownRef.current.contains(e.target as Node)) {
        setIsCareerDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const handleStartTour = (e: any) => {
      if (e.detail.tourId === 'grupos-tour') {
        const driverObj = driver({
          showProgress: true,
          nextBtnText: 'Siguiente →',
          prevBtnText: '← Anterior',
          doneBtnText: '¡Entendido!',
          steps: [
            {
              element: '#filtros-grupos',
              popover: {
                title: '1. Selecciona Plan de Estudios y Periodo',
                description:
                  'Elige el plantel, busca la carrera con la lupa integrada y selecciona el periodo escolar.',
                side: 'bottom',
                align: 'start',
              },
            },
            {
              element: '#columna-grados',
              popover: {
                title: '2. Columna de Grados (1° a 10°)',
                description:
                  'Selecciona el grado o cuatrimestre a la izquierda para filtrar sus grupos.',
                side: 'right',
                align: 'start',
              },
            },
            {
              element: '#btn-agregar-grupo',
              popover: {
                title: '3. Agregar Grupo Rápido',
                description:
                  'Haz clic en "+ Agregar" para abrir la ventana compacta con nombre de grupo, capacidad y turno.',
                side: 'right',
                align: 'start',
              },
            },
          ],
        });
        driverObj.drive();
      }
    };
    window.addEventListener('start-tour', handleStartTour);
    return () => window.removeEventListener('start-tour', handleStartTour);
  }, []);

  // Lista de carreras filtradas por el buscador del dropdown (Foto 3)
  const searchableCareers = useMemo(() => {
    const q = careerSearchQuery.trim().toLowerCase();
    if (!q) return careers;
    return careers.filter(
      (c: any) =>
        c.name?.toLowerCase().includes(q) || c.code?.toLowerCase().includes(q)
    );
  }, [careers, careerSearchQuery]);

  const selectedCareerObj = useMemo(() => {
    return careers.find((c: any) => c.id === filters.careerId) || null;
  }, [careers, filters.careerId]);

  // Lista dinámica de módulos sincronizada con Gestión de Catálogos
  const availableModules = useMemo(() => {
    const map = new Map<number, string>();
    bimestres.forEach((b: any) => {
      const v = Number(b.value);
      if (!Number.isNaN(v) && v > 0) map.set(v, b.label || `Módulo ${v}`);
    });
    templates.forEach((t: any) => {
      const v = Number(t.modulo);
      if (!Number.isNaN(v) && v > 0 && !map.has(v)) map.set(v, `Módulo ${v}`);
    });
    if (map.size === 0) {
      map.set(1, 'Módulo 1');
      map.set(2, 'Módulo 2');
    }
    return Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.value - b.value);
  }, [bimestres, templates]);

  // Construir todos los grupos del Plan de Estudios seleccionado (antes de filtrar por grado)
  const allCareerGroups = useMemo(() => {
    const grouped = new Map<string, any>();

    groups.forEach((group: any) => {
      const career = careers.find((c: any) => c.id === group.careerId);
      const carreraName = career?.name || group.carrera || 'Carrera';

      if (
        filters.academicYear &&
        filters.academicYear !== 'Todos los años' &&
        group.academicYear &&
        group.academicYear !== filters.academicYear
      ) {
        return;
      }
      if (filters.careerId && group.careerId !== filters.careerId) return;

      const cuatriLabel =
        cuatrimestres.find((c: any) => c.value === group.cuatrimestre)?.label ||
        `${group.cuatrimestre}° Grado`;
      const label = `${carreraName} - ${cuatriLabel} - Grupo ${group.name}`;

      const modulesRecord: Record<number, { template: any; assignments: any[] }> = {};
      availableModules.forEach(m => {
        modulesRecord[m.value] = { template: null, assignments: [] };
      });

      grouped.set(group.id, {
        groupId: group.id,
        group,
        careerName: carreraName,
        cuatriLabel,
        label,
        modules: modulesRecord,
      });
    });

    // Asociar plantillas a cada grupo por módulo (soporta 1..N módulos)
    templates.forEach((tpl: any) => {
      const groupData = grouped.get(tpl.groupId);
      if (!groupData) return;

      const mod = Number(tpl.modulo) || 1;
      if (!groupData.modules[mod]) {
        groupData.modules[mod] = { template: null, assignments: [] };
      }
      const modEntry = groupData.modules[mod];

      if (
        !modEntry.template ||
        (tpl.subjectIds?.length || 0) > (modEntry.template.subjectIds?.length || 0)
      ) {
        modEntry.template = tpl;
      }
    });

    // Poblar asignaciones de cada módulo (con respaldo automático de materias de la carrera si el grupo aún no tenía plantilla)
    grouped.forEach(groupData => {
      const modKeys = Object.keys(groupData.modules).map(Number).sort((a, b) => a - b);
      const hasAnyTemplate = modKeys.some(k => Boolean(groupData.modules[k]?.template));

      if (!hasAnyTemplate) {
        const firstMod = modKeys[0] || 1;
        const careerSubjs = subjects.filter(
          (s: any) => s.careerId === groupData.group.careerId
        );
        const gradeSubjs = careerSubjs.filter(
          (s: any) => s.cuatrimestre === groupData.group.cuatrimestre
        );
        const fallbackIds = (
          gradeSubjs.length > 0 ? gradeSubjs : careerSubjs
        )
          .slice(0, 4)
          .map((s: any) => s.id);

        if (!groupData.modules[firstMod]) {
          groupData.modules[firstMod] = { template: null, assignments: [] };
        }
        groupData.modules[firstMod].template = {
          id: '',
          groupId: groupData.groupId,
          modulo: firstMod,
          turno: groupData.group.modality || 'MATUTINO',
          classroom: classrooms[0]?.name || '',
          subjectIds: fallbackIds,
        };
      }

      modKeys.forEach(modNum => {
        const modEntry = groupData.modules[modNum];
        if (!modEntry || !modEntry.template) return;

        const tpl = modEntry.template;
        const subjectIds = tpl.subjectIds || [];

        subjectIds.forEach((subjectId: string) => {
          const assignment = assignments.find(
            (a: any) =>
              a.groupId === tpl.groupId &&
              Number(a.modulo || 1) === Number(tpl.modulo || 1) &&
              a.subjectId === subjectId
          );

          if (assignment) {
            modEntry.assignments.push(assignment);
          } else {
            modEntry.assignments.push({
              id: `unassigned-${tpl.id || groupData.groupId}-${subjectId}`,
              subjectId,
              teacherId: null,
              groupId: tpl.groupId,
              modulo: tpl.modulo,
              cuatrimestre: groupData.group.cuatrimestre,
              academicYear: groupData.group.academicYear || '2026-2027',
              classroom: tpl.classroom,
              scheduleDay: -1,
              startTime: tpl.startTime || '',
              endTime: tpl.endTime || '',
            });
          }
        });
      });
    });

    let result = Array.from(grouped.values());

    if (filters.modulo && filters.modulo !== 'Todos los módulos') {
      const targetMod = Number(filters.modulo);
      result = result.filter(g => g.modules[targetMod]?.template !== null && g.modules[targetMod]?.template !== undefined);
    }

    return result;
  }, [templates, assignments, filters.academicYear, filters.careerId, filters.modulo, groups, careers, cuatrimestres, subjects, availableModules, classrooms]);

  // Lista dinámica de grados / cuatrimestres sincronizada con Gestión de Catálogos
  const gradesList = useMemo(() => {
    if (cuatrimestres.length > 0) {
      return cuatrimestres
        .map((c: any) => Number(c.value))
        .filter((n: number) => !Number.isNaN(n) && n > 0)
        .sort((a: number, b: number) => a - b);
    }
    return GRADES_LIST;
  }, [cuatrimestres]);

  // Conteo de grupos por Grado para la Columna 1
  const groupCountByGrade = useMemo(() => {
    const counts: Record<number, number> = {};
    gradesList.forEach(g => (counts[g] = 0));
    allCareerGroups.forEach(item => {
      const gradeNum = Number(item.group.cuatrimestre) || 1;
      counts[gradeNum] = (counts[gradeNum] || 0) + 1;
    });
    return counts;
  }, [allCareerGroups, gradesList]);

  // Filtrar por Grado seleccionado (Columna 1) y búsqueda por texto
  const filteredGroups = useMemo(() => {
    let list = allCareerGroups;

    if (filters.cuatrimestre) {
      const targetGrade = Number(filters.cuatrimestre);
      list = list.filter(g => Number(g.group.cuatrimestre) === targetGrade);
    }

    if (!searchTerm.trim()) return list;
    const search = searchTerm.toLowerCase();

    return list.filter(g => {
      const groupMatch =
        g.group?.name?.toLowerCase().includes(search) ||
        g.label?.toLowerCase().includes(search);
      if (groupMatch) return true;

      return Object.values(g.modules || {}).some((modEntry: any) =>
        (modEntry?.assignments || []).some((a: any) => {
          const subject = subjects.find((s: any) => s.id === a.subjectId);
          const teacher = teachers.find((t: any) => t.id === a.teacherId);
          return (
            subject?.name?.toLowerCase().includes(search) ||
            (teacher &&
              `${teacher.firstName} ${teacher.lastName}`.toLowerCase().includes(search))
          );
        })
      );
    });
  }, [allCareerGroups, filters.cuatrimestre, searchTerm, subjects, teachers]);

  // Si el grupo seleccionado ya no está en la lista filtrada, deseleccionar o mantener coherencia
  const activeSelectedGroup = useMemo(() => {
    if (!selectedGroupId) return null;
    return (
      filteredGroups.find(g => g.groupId === selectedGroupId) ||
      allCareerGroups.find(g => g.groupId === selectedGroupId) ||
      null
    );
  }, [selectedGroupId, filteredGroups, allCareerGroups]);

  // Función auxiliar para calcular el siguiente paso de promoción de un grupo
  const calculateGroupPromotion = (group: any, template: MockGroupTemplate) => {
    const currentCuatri = group.cuatrimestre;
    const currentModulo = template.modulo;

    const currentCuatriSubjects = subjects.filter(
      (s: any) => s.careerId === group.careerId && s.cuatrimestre === currentCuatri
    );

    const assignedSubjectIds = new Set(
      templates.filter((t: any) => t.groupId === group.id).flatMap((t: any) => t.subjectIds)
    );

    const missingSubjectsCurrentCuatri = currentCuatriSubjects.filter(
      (s: any) => !assignedSubjectIds.has(s.id)
    );

    let nextCuatri = currentCuatri;
    let nextModulo = currentModulo + 1;
    let nextSubjects: any[] = [];
    let isNextCuatri = false;

    if (missingSubjectsCurrentCuatri.length > 0 && currentModulo === 1) {
      nextSubjects = missingSubjectsCurrentCuatri.slice(0, 3);
    } else {
      nextCuatri = currentCuatri + 1;
      nextModulo = 1;
      isNextCuatri = true;
      nextSubjects = subjects
        .filter((s: any) => s.careerId === group.careerId && s.cuatrimestre === nextCuatri)
        .slice(0, 3);
    }

    return { group, template, nextCuatri, nextModulo, nextSubjects, isNextCuatri };
  };

  const handlePromoteClick = (group: any, template: MockGroupTemplate) => {
    const promo = calculateGroupPromotion(group, template);
    setPromotePreview(promo);
  };

  const handleBulkPromoteClick = () => {
    const items: Array<{
      group: any;
      careerName: string;
      template: MockGroupTemplate;
      nextCuatri: number;
      nextModulo: number;
      nextSubjects: any[];
      isNextCuatri: boolean;
    }> = [];

    filteredGroups.forEach(g => {
      const modEntries = Object.entries(g.modules || {})
        .map(([k, v]: [string, any]) => ({ mod: Number(k), tpl: v?.template }))
        .filter(x => Boolean(x.tpl))
        .sort((a, b) => b.mod - a.mod);
      const latestTpl = modEntries[0]?.tpl || null;
      if (!latestTpl) return;

      const promo = calculateGroupPromotion(g.group, latestTpl);
      items.push({
        ...promo,
        careerName: g.careerName,
      });
    });

    setBulkPromoteList(items);
  };

  const confirmBulkPromote = async () => {
    if (!bulkPromoteList) return;
    const validItems = bulkPromoteList.filter(item => item.nextSubjects.length > 0);
    if (validItems.length === 0) {
      setBulkPromoteList(null);
      return;
    }

    setIsBulkPromoting(true);
    try {
      for (const item of validItems) {
        let targetGroupId = item.group.id;

        if (item.isNextCuatri) {
          const resGroup = await fetch('/api/groups', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: item.group.name,
              careerId: item.group.careerId,
              cuatrimestre: item.nextCuatri,
              academicYear: item.group.academicYear,
              schoolId: item.group.schoolId,
              modality: item.group.modality,
            }),
          });
          const createdGroup = await resGroup.json();
          if (!createdGroup.error && createdGroup.id) {
            targetGroupId = createdGroup.id;
          }
        }

        await fetch('/api/templates', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            groupId: targetGroupId,
            modulo: item.nextModulo,
            turno: item.template.turno,
            classroom: item.template.classroom,
            subjectIds: item.nextSubjects.map(s => s.id),
          }),
        });
      }

      setBulkPromoteList(null);
      refreshData();
    } catch (err) {
      console.error(err);
      alert('Ocurrió un error durante la promoción masiva.');
    } finally {
      setIsBulkPromoting(false);
    }
  };

  const confirmPromote = async () => {
    if (!promotePreview) return;
    const { group, template, nextCuatri, nextModulo, nextSubjects, isNextCuatri } =
      promotePreview;

    if (nextSubjects.length === 0) {
      alert(
        `No se puede promover: No hay materias registradas en el catálogo para el Cuatrimestre ${nextCuatri}.`
      );
      setPromotePreview(null);
      return;
    }

    let newGroupId = group.id;

    try {
      if (isNextCuatri) {
        const newGroupName = window.prompt(
          `¡Promoción a nuevo cuatrimestre!\n\nPor favor, ingresa el nombre para el NUEVO grupo del Cuatrimestre ${nextCuatri}:`,
          group.name
        );

        if (!newGroupName) {
          setPromotePreview(null);
          return;
        }

        const res = await fetch('/api/groups', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: newGroupName,
            careerId: group.careerId,
            cuatrimestre: nextCuatri,
            academicYear: group.academicYear,
            schoolId: group.schoolId,
            modality: group.modality,
          }),
        });
        const createdGroup = await res.json();
        if (createdGroup.error) {
          alert('Error creando el grupo para el nuevo cuatrimestre: ' + createdGroup.error);
          return;
        }
        newGroupId = createdGroup.id;
      }

      const newTemplate = {
        groupId: newGroupId,
        modulo: nextModulo,
        turno: template.turno,
        classroom: template.classroom,
        subjectIds: nextSubjects.map(s => s.id),
      };

      const resTpl = await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newTemplate),
      });
      const createdTpl = await resTpl.json();

      if (createdTpl.error) {
        alert('Error creando la plantilla: ' + createdTpl.error);
        return;
      }

      setPromotePreview(null);
      refreshData();
      setSelectedGroupId(newGroupId);
    } catch (err) {
      console.error(err);
      alert('Hubo un error al promover el ciclo.');
    }
  };

  const handleEditTemplate = (template: MockGroupTemplate) => {
    setTemplateToEdit(template);
    setIsTemplateModalOpen(true);
  };

  const handleRemoveTemplate = (templateId: string) => {
    if (!window.confirm('¿Estás seguro de eliminar la plantilla de este módulo?')) return;
    fetch(`/api/templates?id=${templateId}`, { method: 'DELETE' })
      .then(() => {
        refreshData();
      })
      .catch(err => console.error('Error al eliminar plantilla:', err));
  };

  const handleDeleteEntireGroup = async (groupId: string, groupName: string) => {
    if (!window.confirm(`¿Deseas eliminar el grupo "${groupName}"?`)) return;
    try {
      await fetch(`/api/groups?id=${groupId}`, { method: 'DELETE' });
      if (selectedGroupId === groupId) setSelectedGroupId(null);
      refreshData();
    } catch (err) {
      console.error('Error al eliminar grupo:', err);
    }
  };

  const handleSaveAssignment = async (updatedAssignment: any) => {
    try {
      const res = await fetch('/api/assignments/single', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedAssignment),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        alert('Error al guardar la asignación: ' + (data.error || 'Desconocido'));
        return;
      }

      refreshData();
    } catch (err) {
      console.error('Error saving assignment:', err);
      alert('Error de conexión al guardar la asignación');
    }
    setEditingAssignment(null);
  };

  const handleRemoveAssignment = async (
    assignmentId: string,
    templateId: string,
    subjectId: string
  ) => {
    try {
      if (assignmentId && !assignmentId.startsWith('unassigned-')) {
        setAssignments(prev => prev.filter(a => a.id !== assignmentId));
      }

      if (
        assignmentId &&
        !assignmentId.startsWith('pending-') &&
        !assignmentId.startsWith('unassigned-')
      ) {
        await fetch(`/api/assignments?id=${assignmentId}`, { method: 'DELETE' });
      }
      await fetch(`/api/templates/remove-subject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateId, subjectId }),
      });
      refreshData();
    } catch (err) {
      console.error('Error al eliminar asignación:', err);
    }
  };

  const handleAddSubjectToTemplate = async (templateId: string, subjectId: string) => {
    try {
      const res = await fetch('/api/templates/add-subject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateId, subjectId }),
      });
      const data = await res.json();
      if (data.success) {
        refreshData();
      } else {
        alert('Error al agregar materia: ' + (data.error || 'Desconocido'));
      }
    } catch (err) {
      console.error('Error adding subject to template:', err);
      alert('Error de conexión al agregar materia.');
    }
  };

  // Renderizador del panel derecho estilo Academic Manager (Fotos 2, 3 y 4)
  const renderGroupDetailCard = (g: any) => {
    return (
      <AcademicManagerGroupPanel
        key={g.groupId}
        groupData={g}
        teachers={teachers}
        subjects={subjects}
        classrooms={classrooms}
        bimestres={availableModules}
        teacherAvailability={teacherAvailability}
        allAssignments={assignments}
        onRefresh={reloadAllAssignmentsAndData}
        onCloneTemplate={(tpl, grp) => setCloningData({ template: tpl, group: grp })}
        onEditTemplate={tpl => handleEditTemplate(tpl)}
        onPromoteGroup={(grp, tpl) => handlePromoteClick(grp, tpl)}
        onRemoveTemplate={tplId => handleRemoveTemplate(tplId)}
        onDeleteGroup={(grpId, grpName) => handleDeleteEntireGroup(grpId, grpName)}
        onAddSubjectToTemplate={(tplId, subjId) => handleAddSubjectToTemplate(tplId, subjId)}
        onRemoveSubjectFromTemplate={(assignId, tplId, subjId) =>
          handleRemoveAssignment(assignId, tplId, subjId)
        }
      />
    );
  };

  return (
    <div className="max-w-[1380px] mx-auto px-5 sm:px-7 py-5">
      <PageHeader
        section="Planeación"
        title="Grupos"
        subtitle="Configuración de grupos por plan de estudios, grado, módulo y materias asignadas."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAllExpanded(!showAllExpanded)}
              title="Alternar entre vista de 3 columnas y lista desplegada"
            >
              {showAllExpanded ? (
                <>
                  <Columns className="w-3.5 h-3.5" />
                  Vista 3 columnas
                </>
              ) : (
                <>
                  <LayoutList className="w-3.5 h-3.5" />
                  Desplegar todos ({filteredGroups.length})
                </>
              )}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleBulkPromoteClick}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              Promover ciclo
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsCatalogModalOpen(true)}
            >
              <Settings className="w-3.5 h-3.5" />
              Catálogos
            </Button>
            <Button
              size="sm"
              onClick={() => setIsQuickAddGroupOpen(true)}
            >
              <Plus className="w-3.5 h-3.5" />
              Nuevo grupo
            </Button>
          </>
        }
      />

      <div className="bg-white rounded-[6px] border border-[#e2e0da] p-4 sm:p-5">
        {/* =================================================================== */}
        {/* BARRA SUPERIOR DE FILTROS CON BUSCADOR EN PLAN DE ESTUDIOS          */}
        {/* =================================================================== */}
        <div
          id="filtros-grupos"
          className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end pb-4 mb-5 border-b border-[#eceae4]"
        >
          {/* 1. Plantel */}
          <div className="md:col-span-3 min-w-0">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5b6270] mb-1">
              Plantel
            </label>
            <select
              className="w-full min-w-0 border border-[#cfccc4] rounded-[5px] px-3 py-2 text-[12px] text-[#181b20] bg-white focus:border-[#061266] focus:outline-none uppercase"
              defaultValue="PLAYA"
            >
              <option value="PLAYA">UNIVERSIDAD AZTLÁN PLAYA DEL CARMEN</option>
            </select>
          </div>

          {/* 2. Plan Estudios */}
          <div className="md:col-span-4 min-w-0 relative" ref={careerDropdownRef}>
            <label className="block text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5b6270] mb-1">
              Plan de estudios
            </label>
            <button
              type="button"
              onClick={() => setIsCareerDropdownOpen(!isCareerDropdownOpen)}
              className="w-full border border-[#cfccc4] rounded-[5px] px-3 py-2 text-[12px] text-left text-[#181b20] bg-white hover:border-[#9d9a90] focus:border-[#061266] focus:outline-none flex items-center justify-between cursor-pointer"
            >
              <span className="truncate uppercase font-medium">
                {selectedCareerObj
                  ? selectedCareerObj.name
                  : 'TODOS LOS PLANES DE ESTUDIO'}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#7c8290] shrink-0 ml-2" />
            </button>

            {isCareerDropdownOpen && (
              <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-[#cfccc4] rounded-[5px] shadow-lg z-50 overflow-hidden">
                <div className="p-1.5 border-b border-[#eceae4] bg-white">
                  <div className="relative">
                    <input
                      type="text"
                      value={careerSearchQuery}
                      onChange={e => setCareerSearchQuery(e.target.value)}
                      placeholder="Buscar plan de estudios..."
                      autoFocus
                      className="w-full border border-[#cfccc4] rounded-[4px] px-2.5 py-1.5 pr-8 text-[12px] text-[#181b20] focus:border-[#061266] focus:outline-none"
                    />
                    <Search className="w-3.5 h-3.5 text-[#7c8290] absolute right-2.5 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <div className="max-h-56 overflow-y-auto divide-y divide-[#f1efe9] text-[12px]">
                  <button
                    type="button"
                    onClick={() => {
                      setFilters(prev => ({ ...prev, careerId: '' }));
                      setIsCareerDropdownOpen(false);
                      setCareerSearchQuery('');
                    }}
                    className={`w-full text-left px-3 py-2 uppercase transition-colors cursor-pointer ${
                      !filters.careerId
                        ? 'bg-[#061266] text-white font-medium'
                        : 'text-[#181b20] hover:bg-[#f8f7f4]'
                    }`}
                  >
                    TODOS LOS PLANES DE ESTUDIO
                  </button>
                  {searchableCareers.map((c: any) => {
                    const isSelected = filters.careerId === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setFilters(prev => ({ ...prev, careerId: c.id }));
                          setIsCareerDropdownOpen(false);
                          setCareerSearchQuery('');
                        }}
                        className={`w-full text-left px-3 py-2 uppercase transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#061266] text-white font-medium'
                            : 'text-[#181b20] hover:bg-[#f8f7f4]'
                        }`}
                      >
                        {c.name}
                      </button>
                    );
                  })}
                  {searchableCareers.length === 0 && (
                    <div className="px-3 py-3 text-[#7c8290] text-center">
                      No se encontraron planes con &ldquo;{careerSearchQuery}&rdquo;
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 3. Periodo */}
          <div className="md:col-span-3 min-w-0">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5b6270] mb-1">
              Periodo
            </label>
            <select
              value={`${filters.academicYear}|${filters.modulo || 'ALL'}`}
              onChange={e => {
                const [yearVal, modVal] = e.target.value.split('|');
                setFilters(prev => ({
                  ...prev,
                  academicYear: yearVal,
                  modulo: modVal === 'ALL' ? '' : modVal,
                }));
              }}
              className="w-full min-w-0 border border-[#cfccc4] rounded-[5px] px-3 py-2 text-[12px] text-[#181b20] bg-white focus:border-[#061266] focus:outline-none uppercase"
            >
              <option value="Todos los años|ALL">TODOS LOS PERIODOS</option>
              {availableModules.map(m => (
                <option key={`mod-${m.value}`} value={`Todos los años|${m.value}`}>
                  {m.label.toUpperCase()}
                </option>
              ))}
              {academicYears.map((y: any) => (
                <option key={y.value} value={`${y.value}|ALL`}>
                  CICLO {y.value} · COMPLETO
                </option>
              ))}
            </select>
          </div>

          {/* 4. Actualizar */}
          <div className="md:col-span-2 flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => refreshData()}
              className="w-full h-[35px]"
            >
              Actualizar
            </Button>
          </div>
        </div>

        {/* =================================================================== */}
        {/* PANEL PRINCIPAL DE 3 COLUMNAS: GRADOS | GRUPOS (+Agregar) | DETALLE */}
        {/* =================================================================== */}
        {!showAllExpanded ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[500px]">
            {/* COLUMNA 1: GRADOS */}
            <div id="columna-grados" className="lg:col-span-2">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#eceae4]">
                <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5b6270]">Grados</span>
              </div>

              <div className="border border-[#e2e0da] rounded-[5px] bg-[#f8f7f4] divide-y divide-[#eceae4] overflow-hidden">
                {/* Opción: Todos los grados */}
                <button
                  type="button"
                  onClick={() => setFilters(prev => ({ ...prev, cuatrimestre: '' }))}
                  className={`w-full px-3 py-2 text-left text-[12px] flex items-center justify-between transition-colors cursor-pointer tabular-nums ${
                    filters.cuatrimestre === ''
                      ? 'bg-[#061266] text-white font-medium'
                      : 'text-[#5b6270] hover:bg-[#f1efe9] hover:text-[#181b20]'
                  }`}
                >
                  <span>Todos</span>
                  <span className={`text-[11px] ${filters.cuatrimestre === '' ? 'text-white/80' : 'text-[#7c8290]'}`}>
                    {allCareerGroups.length}
                  </span>
                </button>

                {/* Grados / Cuatrimestres sincronizados con Catálogo */}
                {gradesList.map(gradeNum => {
                  const isSelected = Number(filters.cuatrimestre) === gradeNum;
                  const count = groupCountByGrade[gradeNum] || 0;

                  return (
                    <button
                      key={gradeNum}
                      type="button"
                      onClick={() =>
                        setFilters(prev => ({
                          ...prev,
                          cuatrimestre: String(gradeNum),
                        }))
                      }
                      className={`w-full px-3 py-2 text-left text-[12px] flex items-center justify-between transition-colors cursor-pointer tabular-nums ${
                        isSelected
                          ? 'bg-[#061266] text-white font-medium'
                          : 'text-[#5b6270] hover:bg-[#f1efe9] hover:text-[#181b20]'
                      }`}
                    >
                      <span>{gradeNum}° cuatrimestre</span>
                      {count > 0 && (
                        <span
                          className={`text-[11px] font-medium ${
                            isSelected ? 'text-[#fdb515]' : 'text-[#7c8290]'
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* COLUMNA 2: GRUPOS */}
            <div className="lg:col-span-3">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#eceae4]">
                <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5b6270]">Grupos</span>
                <button
                  id="btn-agregar-grupo"
                  type="button"
                  onClick={() => setIsQuickAddGroupOpen(true)}
                  className="text-[12px] font-medium text-[#061266] hover:underline flex items-center gap-0.5 cursor-pointer"
                >
                  <span>+ Agregar</span>
                </button>
              </div>

              <div className="mb-2.5">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder="Filtrar grupo o materia..."
                  className="w-full border border-[#cfccc4] rounded-[5px] px-2.5 py-1.5 text-[12px] text-[#181b20] bg-white focus:border-[#061266] focus:outline-none"
                />
              </div>

              {filteredGroups.length === 0 ? (
                <div className="border border-[#e2e0da] rounded-[5px] bg-[#f8f7f4] p-5 text-center">
                  <p className="text-[12px] text-[#5b6270] mb-3">
                    Sin grupos en este grado
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setIsQuickAddGroupOpen(true)}
                  >
                    + Agregar grupo
                  </Button>
                </div>
              ) : (
                <div className="space-y-1.5 max-h-[540px] overflow-y-auto pr-1">
                  {filteredGroups.map(g => {
                    const isSelected = activeSelectedGroup?.groupId === g.groupId;
                    const firstModWithTpl = Object.values(g.modules || {}).find((m: any) => Boolean(m?.template)) as any;
                    const tpl = firstModWithTpl?.template || null;
                    const turnoLabel = (
                      tpl?.turno ||
                      g.group.modality ||
                      'MATUTINO'
                    ).toUpperCase();
                    const aulaLabel = tpl?.classroom || 'Por asignar';

                    let minCap = 1;
                    let maxCap = g.group.totalStudents || 50;
                    if (g.group.section && g.group.section.includes('-')) {
                      const [minStr, maxStr] = g.group.section.split('-');
                      if (!isNaN(Number(minStr))) minCap = Number(minStr);
                      if (!isNaN(Number(maxStr))) maxCap = Number(maxStr);
                    }

                    const totalSubjectsCount = Object.values(g.modules || {}).reduce(
                      (acc: number, m: any) => acc + (m?.assignments?.length || 0),
                      0
                    );

                    return (
                      <div
                        key={g.groupId}
                        onClick={() => setSelectedGroupId(g.groupId)}
                        className={`p-2.5 rounded-[5px] border transition-colors cursor-pointer select-none ${
                          isSelected
                            ? 'bg-[#f4f3ef] border-[#061266]'
                            : 'bg-white hover:bg-[#f8f7f4] border-[#eceae4]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-[#181b20] truncate">
                            {g.group.name}
                          </span>
                          <span className="text-[10px] font-medium text-[#5b6270] uppercase shrink-0">
                            {turnoLabel}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#5b6270] mt-1 tabular-nums">
                          {g.group.cuatrimestre}° grado · Cap. {minCap}–{maxCap}
                        </div>
                        <div className="text-[11px] text-[#7c8290] mt-0.5 truncate tabular-nums">
                          Materias: <strong className="text-[#181b20] font-medium">{totalSubjectsCount}</strong> · Aula: <strong className="text-[#181b20] font-medium">{aulaLabel}</strong>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* COLUMNA 3: DETALLE DEL GRUPO */}
            <div className="lg:col-span-7 flex flex-col">
              {activeSelectedGroup ? (
                <div>
                  <div className="flex items-center justify-between pb-2 mb-3 border-b border-[#eceae4]">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#5b6270]">
                      Detalle y materias del grupo
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedGroupId(null)}
                      className="text-[12px] text-[#5b6270] hover:text-[#181b20] cursor-pointer"
                    >
                      Cerrar detalle
                    </button>
                  </div>
                  {renderGroupDetailCard(activeSelectedGroup)}
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-8 border border-dashed border-[#dcd9d0] rounded-[6px] bg-[#f8f7f4]/60 min-h-[380px]">
                  <p className="text-[15px] text-[#5b6270] max-w-md leading-relaxed">
                    Selecciona un grupo en la columna izquierda para administrar sus módulos, materias y docentes, o ve directamente a{' '}
                    <Link
                      href="/horarios"
                      className="text-[#061266] font-medium hover:underline"
                    >
                      Horarios
                    </Link>
                    .
                  </p>

                  <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setIsQuickAddGroupOpen(true)}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Nuevo grupo
                    </Button>
                    {filteredGroups.length > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedGroupId(filteredGroups[0].groupId)}
                      >
                        Abrir {filteredGroups[0].group.name}
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* MODO OPCIONAL: TODOS LOS GRUPOS DESPLEGADOS */
          <div className="space-y-5">
            {filteredGroups.length === 0 ? (
              <div className="p-10 text-center border border-dashed border-[#dcd9d0] rounded-[6px]">
                <p className="text-[13px] text-[#5b6270] mb-3">
                  No hay grupos registrados con los filtros actuales.
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setIsQuickAddGroupOpen(true)}
                >
                  + Agregar primer grupo
                </Button>
              </div>
            ) : (
              filteredGroups.map(g => renderGroupDetailCard(g))
            )}
          </div>
        )}
      </div>

      {/* =================================================================== */}
      {/* MODAL ESTILO ACADEMIC MANAGER: "Agregar grupo" (FOTOS 2 Y 6)        */}
      {/* =================================================================== */}
      <QuickAddGroupModal
        isOpen={isQuickAddGroupOpen}
        onClose={() => setIsQuickAddGroupOpen(false)}
        selectedCareerId={filters.careerId}
        selectedGrade={filters.cuatrimestre ? Number(filters.cuatrimestre) : 1}
        selectedAcademicYear={filters.academicYear}
        careers={careers}
        subjects={subjects}
        classrooms={classrooms}
        cuatrimestres={cuatrimestres}
        bimestres={availableModules}
        existingGroups={groups}
        onSuccess={createdGroupId => {
          refreshData();
          setSelectedGroupId(createdGroupId);
        }}
      />

      <CatalogManagerModal
        isOpen={isCatalogModalOpen}
        onClose={() => setIsCatalogModalOpen(false)}
        onSuccess={() => {
          refreshData();
        }}
      />

      <AssignmentEditModal
        isOpen={!!editingAssignment}
        onClose={() => setEditingAssignment(null)}
        assignment={editingAssignment}
        subjectName={assignmentSubjectName}
        teachers={teachers}
        onSave={handleSaveAssignment}
      />

      <TemplateCreatorModal
        isOpen={isTemplateModalOpen}
        initialData={templateToEdit}
        onClose={() => {
          setIsTemplateModalOpen(false);
          setTimeout(() => setTemplateToEdit(null), 300);
        }}
        onSave={newTemplate => {
          const url = '/api/templates';
          const method = templateToEdit && templateToEdit.id ? 'PUT' : 'POST';
          const body =
            templateToEdit && templateToEdit.id
              ? { id: templateToEdit.id, ...newTemplate }
              : newTemplate;

          fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          })
            .then(res => res.json())
            .then(data => {
              if (data.error) {
                alert('Error al guardar la plantilla: ' + data.error);
              } else {
                refreshData();
              }
            })
            .catch(err => {
              console.error(err);
              alert('Ocurrió un error inesperado al guardar la plantilla.');
            });
        }}
      />

      <CloneTemplateModal
        isOpen={!!cloningData}
        onClose={() => setCloningData(null)}
        sourceTemplate={cloningData?.template}
        sourceGroup={cloningData?.group}
        allGroups={groups}
        classrooms={classrooms}
        onCloneSuccess={() => {
          refreshData();
        }}
      />

      {/* Modal de Vista Previa de Promoción Individual */}
      {promotePreview && (
        <Modal
          isOpen={!!promotePreview}
          onClose={() => setPromotePreview(null)}
          title="Vista Previa de Promoción"
        >
          <div className="p-4">
            <div className="bg-amber-50 border-l-4 border-amber-500 p-4 mb-6 rounded-r-lg">
              <h3 className="text-amber-800 font-bold mb-1">
                Confirmación de Acción Automática
              </h3>
              <p className="text-sm text-amber-700">
                Estás a punto de promover este grupo. Se creará una{' '}
                <strong>nueva plantilla</strong> para el período siguiente sin afectar los datos actuales.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="bg-gray-50 p-4 rounded-lg border">
                <p className="text-xs text-gray-500 uppercase font-bold mb-1">
                  De (Actual)
                </p>
                <p className="font-semibold text-gray-900">
                  {promotePreview.group.career?.name || promotePreview.group.name}
                </p>
                <p className="text-blue-600 text-xs">
                  Cuatrimestre {promotePreview.group.cuatrimestre} - Módulo{' '}
                  {promotePreview.template.modulo}
                </p>
              </div>
              <div className="bg-blue-50 p-4 rounded-lg border border-blue-200 shadow-sm relative">
                <div className="absolute -left-4 top-1/2 -translate-y-1/2 bg-white rounded-full p-1 shadow-sm border text-blue-500">
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
                <p className="text-xs text-blue-600 uppercase font-bold mb-1">
                  {promotePreview.isNextCuatri ? 'A Sig. Cuatrimestre' : 'A Sig. Módulo'}
                </p>
                <p className="font-semibold text-gray-900">
                  {promotePreview.group.career?.name || promotePreview.group.name}
                </p>
                <p className="text-emerald-600 font-bold text-xs">
                  Cuatrimestre {promotePreview.nextCuatri} - Módulo{' '}
                  {promotePreview.nextModulo}
                </p>
              </div>
            </div>

            <div>
              <p className="font-bold text-gray-900 mb-2 border-b pb-2 text-sm">
                Nuevas materias a cargar ({promotePreview.nextSubjects.length}):
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3">
                {promotePreview.nextSubjects.length > 0 ? (
                  promotePreview.nextSubjects.map(sub => (
                    <li
                      key={sub.id}
                      className="text-xs bg-gray-50 p-2 rounded flex items-center gap-2"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />{' '}
                      {sub.name}
                    </li>
                  ))
                ) : (
                  <li className="text-red-500 text-xs col-span-2">
                    No se encontraron materias para este cuatrimestre en el catálogo. Se requiere dar de alta materias primero.
                  </li>
                )}
              </ul>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <Button variant="outline" onClick={() => setPromotePreview(null)}>
                Cancelar
              </Button>
              <Button
                onClick={confirmPromote}
                disabled={promotePreview.nextSubjects.length === 0}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                Confirmar y Clonar Plantilla
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal de Promoción Masiva de Ciclo */}
      {bulkPromoteList && (
        <Modal
          isOpen={!!bulkPromoteList}
          onClose={() => !isBulkPromoting && setBulkPromoteList(null)}
          title="Reutilizar Configuración — Promoción Masiva de Ciclo"
        >
          <div className="p-4">
            <div className="bg-indigo-50 border-l-4 border-indigo-600 p-4 mb-6 rounded-r-xl">
              <h3 className="text-indigo-900 font-bold mb-1 flex items-center gap-2 text-sm">
                <TrendingUp className="w-4 h-4 text-indigo-600" />
                Avance Automático de Todos los Grupos
              </h3>
              <p className="text-xs text-indigo-700">
                El sistema generará automáticamente las plantillas del siguiente módulo o cuatrimestre para todos los grupos listados con sus materias oficiales de catálogo, conservando aula y turno.
              </p>
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-gray-100 border border-gray-200 rounded-xl mb-6">
              {bulkPromoteList.map((item, idx) => {
                const hasSubjects = item.nextSubjects.length > 0;
                return (
                  <div
                    key={idx}
                    className="p-3 bg-white hover:bg-gray-50 flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-900 text-xs">
                          Grupo {item.group.name}
                        </span>
                        <span className="text-[11px] text-gray-500">
                          ({item.careerName})
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs mt-1">
                        <span className="text-gray-500">
                          {item.group.cuatrimestre}° Grado · Mód {item.template.modulo}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-indigo-500" />
                        <span className="font-bold text-indigo-700">
                          {item.nextCuatri}° Grado · Mód {item.nextModulo}
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      {hasSubjects ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {item.nextSubjects.length} materias listas
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                          <AlertCircle className="w-3.5 h-3.5" />
                          Sin materias en catálogo
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs text-gray-500 font-medium">
                {bulkPromoteList.filter(i => i.nextSubjects.length > 0).length} de{' '}
                {bulkPromoteList.length} grupos listos
              </span>
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={() => setBulkPromoteList(null)}
                  disabled={isBulkPromoting}
                >
                  Cancelar
                </Button>
                <Button
                  onClick={confirmBulkPromote}
                  disabled={
                    isBulkPromoting ||
                    bulkPromoteList.filter(i => i.nextSubjects.length > 0).length === 0
                  }
                  className="bg-indigo-600 hover:bg-indigo-700 text-white"
                >
                  {isBulkPromoting ? 'Promoviendo...' : 'Confirmar Promoción'}
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
