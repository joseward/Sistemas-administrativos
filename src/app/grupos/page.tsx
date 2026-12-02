'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import Link from 'next/link';
import { Button, Modal } from '@/components/ui';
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
  Copy,
  Plus,
  Trash2,
  Edit3,
  ArrowRight,
  Layers,
  Building2,
  Clock,
  TrendingUp,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Search,
  ChevronDown,
  Info,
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
    window.addEventListener('catalog-updated', loadAuxData);
    return () => window.removeEventListener('catalog-updated', loadAuxData);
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

      grouped.set(group.id, {
        groupId: group.id,
        group,
        careerName: carreraName,
        cuatriLabel,
        label,
        modules: {
          1: { template: null as any, assignments: [] as any[] },
          2: { template: null as any, assignments: [] as any[] },
        },
      });
    });

    // Asociar plantillas a cada grupo por módulo
    templates.forEach((tpl: any) => {
      const groupData = grouped.get(tpl.groupId);
      if (!groupData) return;

      const mod = tpl.modulo === 2 ? 2 : 1;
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
      if (!groupData.modules[1].template && !groupData.modules[2].template) {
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

        groupData.modules[1].template = {
          id: '',
          groupId: groupData.groupId,
          modulo: 1,
          turno: groupData.group.modality || 'MATUTINO',
          classroom: classrooms[0]?.name || '',
          subjectIds: fallbackIds,
        };
      }

      [1, 2].forEach(modNum => {
        const modEntry = groupData.modules[modNum as 1 | 2];
        if (!modEntry.template) return;

        const tpl = modEntry.template;
        const subjectIds = tpl.subjectIds || [];

        subjectIds.forEach((subjectId: string) => {
          const assignment = assignments.find(
            (a: any) =>
              a.groupId === tpl.groupId &&
              a.modulo === tpl.modulo &&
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
      const targetMod = Number(filters.modulo) as 1 | 2;
      result = result.filter(g => g.modules[targetMod]?.template !== null);
    }

    return result;
  }, [templates, assignments, filters.academicYear, filters.careerId, filters.modulo, groups, careers, cuatrimestres, subjects]);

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

      const matchM1 = g.modules[1].assignments.some((a: any) => {
        const subject = subjects.find((s: any) => s.id === a.subjectId);
        const teacher = teachers.find((t: any) => t.id === a.teacherId);
        return (
          subject?.name?.toLowerCase().includes(search) ||
          (teacher &&
            `${teacher.firstName} ${teacher.lastName}`.toLowerCase().includes(search))
        );
      });

      const matchM2 = g.modules[2].assignments.some((a: any) => {
        const subject = subjects.find((s: any) => s.id === a.subjectId);
        const teacher = teachers.find((t: any) => t.id === a.teacherId);
        return (
          subject?.name?.toLowerCase().includes(search) ||
          (teacher &&
            `${teacher.firstName} ${teacher.lastName}`.toLowerCase().includes(search))
        );
      });

      return matchM1 || matchM2;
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
      const latestTpl = g.modules[2].template || g.modules[1].template;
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
    <div className="min-h-screen bg-[#f4f6f9] p-4 sm:p-6 font-sans">
      <div className="max-w-[1440px] mx-auto bg-white rounded-lg shadow-xs border border-gray-200 p-5 sm:p-7">
        {/* Navegación superior */}
        <div className="flex items-center justify-between mb-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-[#1e5a99] font-medium transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Regresar al panel principal
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAllExpanded(!showAllExpanded)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-700 text-xs font-semibold transition-colors cursor-pointer"
              title="Alternar entre vista por columnas (Academic Manager) o vista de todas las tablas desplegadas"
            >
              {showAllExpanded ? (
                <>
                  <Columns className="w-3.5 h-3.5 text-[#1e5a99]" />
                  Vista por Columnas (Grados / Grupos)
                </>
              ) : (
                <>
                  <LayoutList className="w-3.5 h-3.5 text-gray-500" />
                  Desplegar Todos ({filteredGroups.length})
                </>
              )}
            </button>
          </div>
        </div>

        {/* =================================================================== */}
        {/* ENCABEZADO ESTILO ACADEMIC MANAGER (FOTOS 3 Y 5)                    */}
        {/* =================================================================== */}
        <div className="mb-6">
          <h1 className="text-2xl sm:text-[26px] font-normal text-[#1e5a99] tracking-tight mb-2">
            Configuración de grupos
          </h1>
          <p className="text-xs sm:text-[13px] text-gray-600 leading-relaxed">
            Esta herramienta te ayudará a configurar los grupos de cada ciclo/periodo escolar. Para comenzar selecciona el plantel, plan de estudios y periodo/ciclo de los cuales deseas consultar o administrar sus grupos.
          </p>
          <p className="text-xs sm:text-[13px] text-gray-600 leading-relaxed mt-0.5">
            O bien puedes acceder a{' '}
            <button
              type="button"
              onClick={handleBulkPromoteClick}
              className="text-[#e67e22] hover:underline font-medium cursor-pointer"
            >
              reutilizar la configuración de grupos (promover ciclo)
            </button>
            , a la{' '}
            <button
              type="button"
              onClick={() => setIsCatalogModalOpen(true)}
              className="text-[#e67e22] hover:underline font-medium cursor-pointer"
            >
              configuración rápida de grupos y catálogos
            </button>{' '}
            o a la{' '}
            <Link
              href="/horarios"
              className="text-[#e67e22] hover:underline font-medium"
            >
              configuración de grupos por profesor
            </Link>
            .
          </p>
        </div>

        {/* =================================================================== */}
        {/* BARRA SUPERIOR DE FILTROS CON BUSCADOR EN PLAN DE ESTUDIOS          */}
        {/* =================================================================== */}
        <div
          id="filtros-grupos"
          className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end pb-6 mb-6 border-b border-gray-200"
        >
          {/* 1. Plantel */}
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Plantel
            </label>
            <select
              className="w-full border border-gray-300 rounded px-3 py-2 text-xs text-gray-700 bg-white focus:border-[#007bff] focus:outline-none uppercase"
              defaultValue="PLAYA"
            >
              <option value="PLAYA">UNIVERSIDAD AZTLÁN PLAYA DEL CARMEN</option>
            </select>
          </div>

          {/* 2. Plan Estudios (Dropdown con Lupa y Buscador Interno idéntico a Foto 3) */}
          <div className="md:col-span-4 relative" ref={careerDropdownRef}>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Plan Estudios
            </label>
            <button
              type="button"
              onClick={() => setIsCareerDropdownOpen(!isCareerDropdownOpen)}
              className="w-full border border-gray-300 rounded px-3 py-2 text-xs text-left text-gray-700 bg-white hover:border-gray-400 focus:border-[#007bff] focus:outline-none flex items-center justify-between cursor-pointer"
            >
              <span className="truncate uppercase font-medium">
                {selectedCareerObj
                  ? selectedCareerObj.name
                  : 'TODOS LOS PLANES DE ESTUDIO'}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-500 shrink-0 ml-2" />
            </button>

            {isCareerDropdownOpen && (
              <div className="absolute left-0 right-0 top-full mt-0.5 bg-white border border-gray-300 rounded shadow-xl z-50 overflow-hidden">
                {/* Input de búsqueda con lupa (Foto 3) */}
                <div className="p-1.5 border-b border-gray-200 bg-white">
                  <div className="relative">
                    <input
                      type="text"
                      value={careerSearchQuery}
                      onChange={e => setCareerSearchQuery(e.target.value)}
                      placeholder="Buscar plan de estudios..."
                      autoFocus
                      className="w-full border border-gray-300 rounded px-2.5 py-1.5 pr-8 text-xs text-gray-800 focus:border-[#007bff] focus:outline-none"
                    />
                    <Search className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                {/* Lista desplegable con selección azul estilo Academic Manager */}
                <div className="max-h-56 overflow-y-auto divide-y divide-gray-50 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setFilters(prev => ({ ...prev, careerId: '' }));
                      setIsCareerDropdownOpen(false);
                      setCareerSearchQuery('');
                    }}
                    className={`w-full text-left px-3 py-2 uppercase transition-colors cursor-pointer ${
                      !filters.careerId
                        ? 'bg-[#0088cc] text-white font-semibold'
                        : 'text-gray-700 hover:bg-[#0088cc] hover:text-white'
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
                            ? 'bg-[#0088cc] text-white font-semibold'
                            : 'text-gray-700 hover:bg-[#0088cc] hover:text-white'
                        }`}
                      >
                        {c.name}
                      </button>
                    );
                  })}
                  {searchableCareers.length === 0 && (
                    <div className="px-3 py-3 text-gray-400 text-center">
                      No se encontraron planes con &ldquo;{careerSearchQuery}&rdquo;
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 3. Periodo (Ciclo + Módulo estilo Foto 5) */}
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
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
              className="w-full border border-gray-300 rounded px-3 py-2 text-xs text-gray-700 bg-white focus:border-[#007bff] focus:outline-none uppercase"
            >
              <option value="Todos los años|ALL">
                (CUAT) {academicYears[0]?.value || '2026-2027'} · TODOS LOS PERIODOS
              </option>
              <option value="Todos los años|1">
                (CUAT) {academicYears[0]?.value || '2026-2027'} · MÓDULO 1 ({bimestres[0]?.label?.toUpperCase() || 'BIMESTRE 1'})
              </option>
              <option value="Todos los años|2">
                (CUAT) {academicYears[0]?.value || '2026-2027'} · MÓDULO 2 ({bimestres[1]?.label?.toUpperCase() || 'BIMESTRE 2'})
              </option>
              {academicYears.map((y: any) => (
                <option key={y.value} value={`${y.value}|ALL`}>
                  (CUAT) {y.value} · CICLO COMPLETO
                </option>
              ))}
            </select>
          </div>

          {/* 4. Botones Azules y Verdes a la derecha (Fotos 3 y 5) */}
          <div className="md:col-span-2 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => refreshData()}
              className="w-full py-2 px-4 rounded bg-[#007bff] hover:bg-blue-600 text-white font-semibold text-xs shadow-2xs transition-colors cursor-pointer text-center"
            >
              Buscar
            </button>
            <button
              type="button"
              onClick={() => setIsCatalogModalOpen(true)}
              className="w-full py-2 px-3 rounded bg-[#38a169] hover:bg-emerald-700 text-white font-semibold text-xs shadow-2xs transition-colors cursor-pointer text-center flex items-center justify-center gap-1.5"
              title="Abrir catálogo de carreras, materias, aulas y grupos"
            >
              <Settings className="w-3.5 h-3.5" />
              Configuración rápida
            </button>
          </div>
        </div>

        {/* =================================================================== */}
        {/* PANEL PRINCIPAL DE 3 COLUMNAS: GRADOS | GRUPOS (+Agregar) | DETALLE */}
        {/* =================================================================== */}
        {!showAllExpanded ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[500px]">
            {/* COLUMNA 1: GRADOS (1° a 10°) — Foto 4 */}
            <div id="columna-grados" className="lg:col-span-2">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-200">
                <span className="text-xs font-semibold text-[#3b82f6]">Grados</span>
                <span
                  className="w-4 h-4 rounded-full bg-[#e67e22] text-white text-[10px] font-bold flex items-center justify-center"
                  title="Selecciona un grado para ver o agregar sus grupos"
                >
                  i
                </span>
              </div>

              <div className="border border-gray-200 rounded bg-gray-50/60 divide-y divide-gray-200/70 overflow-hidden">
                {/* Opción: Todos los grados */}
                <button
                  type="button"
                  onClick={() => setFilters(prev => ({ ...prev, cuatrimestre: '' }))}
                  className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                    filters.cuatrimestre === ''
                      ? 'bg-[#f0d5c8] text-gray-900 font-bold border-l-4 border-[#e67e22]'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <span>Todos</span>
                  <span className="text-[10px] font-semibold text-gray-500">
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
                      className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#f0d5c8] text-gray-900 font-bold border-l-4 border-[#e67e22]'
                          : 'text-gray-600 hover:bg-gray-100'
                      }`}
                    >
                      <span>{gradeNum} °</span>
                      {count > 0 && (
                        <span
                          className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                            isSelected
                              ? 'bg-[#e67e22] text-white'
                              : 'bg-gray-200 text-gray-700'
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

            {/* COLUMNA 2: GRUPOS + BOTÓN "+ Agregar" EN NARANJA — Foto 4 */}
            <div className="lg:col-span-3">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-200">
                <span className="text-xs font-semibold text-[#3b82f6]">Grupos</span>
                <button
                  id="btn-agregar-grupo"
                  type="button"
                  onClick={() => setIsQuickAddGroupOpen(true)}
                  className="text-xs font-semibold text-[#e67e22] hover:text-[#d35400] flex items-center gap-0.5 transition-colors cursor-pointer"
                >
                  <span>+ Agregar</span>
                </button>
              </div>

              {/* Buscador rápido dentro de la columna de grupos */}
              <div className="mb-2.5">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder="Filtrar grupo o materia..."
                  className="w-full border border-gray-200 rounded px-2.5 py-1.5 text-xs text-gray-700 bg-gray-50 focus:bg-white focus:border-[#007bff] focus:outline-none"
                />
              </div>

              {/* Lista de Tarjetas Compactas de Grupos (Foto 4) */}
              {filteredGroups.length === 0 ? (
                <div className="border border-gray-200 rounded bg-gray-50/70 p-5 text-center">
                  <p className="text-xs text-gray-500 font-medium mb-3">
                    Sin Grupos en este grado
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsQuickAddGroupOpen(true)}
                    className="px-3 py-1.5 rounded bg-[#007bff] hover:bg-blue-600 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    + Agregar grupo
                  </button>
                </div>
              ) : (
                <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                  {filteredGroups.map(g => {
                    const isSelected = activeSelectedGroup?.groupId === g.groupId;
                    const tpl = g.modules[1].template || g.modules[2].template;
                    const turnoLabel = (
                      tpl?.turno ||
                      g.group.modality ||
                      'MATUTINO'
                    ).toUpperCase();
                    const aulaLabel = tpl?.classroom || 'Por asignar';

                    // Extraer capacidad mínima y máxima (si se guardó en section "1-50")
                    let minCap = 1;
                    let maxCap = g.group.totalStudents || 50;
                    if (g.group.section && g.group.section.includes('-')) {
                      const [minStr, maxStr] = g.group.section.split('-');
                      if (!isNaN(Number(minStr))) minCap = Number(minStr);
                      if (!isNaN(Number(maxStr))) maxCap = Number(maxStr);
                    }

                    const totalSubjectsCount =
                      (g.modules[1].assignments?.length || 0) +
                      (g.modules[2].assignments?.length || 0);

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
                        <div className="text-xs font-extrabold text-[#1e6bb8] uppercase tracking-tight">
                          Turno: {turnoLabel}
                        </div>
                        <div
                          className={`text-xs mt-1 flex items-center justify-between ${
                            isSelected
                              ? 'font-extrabold text-gray-900'
                              : 'font-semibold text-[#c07a58]'
                          }`}
                        >
                          <span>{g.group.name}</span>
                          <span className="text-[10px] font-bold text-gray-500">
                            {g.group.cuatrimestre}° Grado
                          </span>
                        </div>
                        <div className="text-[11px] font-bold text-gray-700 mt-1.5 leading-snug">
                          Cap. Mín: {minCap} · Alu. Ins: 0 · Cap. Máx: {maxCap}
                        </div>
                        <div className="text-[10px] text-gray-600 mt-0.5 truncate">
                          Mat: <strong>{totalSubjectsCount}</strong> · Aula: <strong>{aulaLabel}</strong>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* COLUMNA 3: DETALLE DEL GRUPO O MARCA DE AGUA ACADEMIC MANAGER — Fotos 3, 4 y 5 */}
            <div className="lg:col-span-7 flex flex-col">
              {activeSelectedGroup ? (
                <div>
                  <div className="flex items-center justify-between pb-2 mb-3 border-b border-gray-200">
                    <span className="text-xs font-semibold text-[#3b82f6]">
                      Información y Materias del Grupo Seleccionado
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedGroupId(null)}
                      className="text-xs text-gray-400 hover:text-gray-600 cursor-pointer"
                    >
                      Cerrar detalle
                    </button>
                  </div>
                  {renderGroupDetailCard(activeSelectedGroup, 0)}
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-8 border border-dashed border-gray-200 rounded-xl bg-gray-50/30 min-h-[380px]">
                  <p className="text-xl sm:text-2xl font-light text-gray-300 max-w-lg leading-relaxed">
                    Selecciona un grupo para mostrar la información o bien accede a la{' '}
                    <Link
                      href="/horarios"
                      className="text-[#d98c5f] hover:text-[#e67e22] font-normal hover:underline transition-colors"
                    >
                      configuración de grupos por profesor
                    </Link>
                  </p>

                  <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setIsQuickAddGroupOpen(true)}
                      className="px-4 py-2 rounded bg-[#007bff] hover:bg-blue-600 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                    >
                      + Agregar nuevo grupo
                    </button>
                    {filteredGroups.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedGroupId(filteredGroups[0].groupId)}
                        className="px-4 py-2 rounded bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Ver primer grupo ({filteredGroups[0].group.name})
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* MODO OPCIONAL: TODOS LOS GRUPOS DESPLEGADOS EN LISTA COMPLETA */
          <div className="space-y-6">
            {filteredGroups.length === 0 ? (
              <div className="p-12 text-center border border-dashed border-gray-300 rounded-xl">
                <p className="text-sm text-gray-500 mb-3">
                  No hay grupos registrados con los filtros actuales.
                </p>
                <button
                  type="button"
                  onClick={() => setIsQuickAddGroupOpen(true)}
                  className="px-4 py-2 rounded bg-[#007bff] text-white text-xs font-bold cursor-pointer"
                >
                  + Agregar primer grupo
                </button>
              </div>
            ) : (
              filteredGroups.map((g, idx) => renderGroupDetailCard(g, idx))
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
