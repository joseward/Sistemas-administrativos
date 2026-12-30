'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { useCurriculum } from '@/context/CurriculumContext';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/layout/PageHeader';
import { Link2, CheckCircle2, Search } from 'lucide-react';
import { showToast } from '@/components/ui/ToastProvider';

export default function FusionGruposPage() {
  const { groups = [], subjects = [], templates = [], refreshData = () => {}, refreshTick } = useCurriculum() || {};
  
  const [assignments, setAssignments] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [selectedToFuse, setSelectedToFuse] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fusingSuggestionKey, setFusingSuggestionKey] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const fetchAssignments = useCallback(() => {
    const ts = Date.now();
    fetch(`/api/assignments?t=${ts}`, { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        setAssignments(data.data || data.assignments || (Array.isArray(data) ? data : []));
      })
      .catch(console.error);
  }, []);

  React.useEffect(() => {
    fetchAssignments();

    const ts = Date.now();
    fetch(`/api/teachers?t=${ts}`, { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        setTeachers(data.data || data.teachers || (Array.isArray(data) ? data : []));
      })
      .catch(console.error);
  }, [refreshTick, fetchAssignments]);

  // Generar la lista de todas las materias a partir de las plantillas de los grupos
  const allTemplateSubjects = useMemo(() => {
    const list: any[] = [];
    templates.forEach(tpl => {
      const group = groups.find(g => g.id === tpl.groupId);
      if (!group) return;

      (tpl.subjectIds || []).forEach((subjectId: string) => {
        const subject = subjects.find(s => s.id === subjectId);
        if (!subject) return;

        // Buscar si ya tiene una asignación (para saber su estado de fusión y docente)
        const assignment = assignments.find(a => 
          a.groupId === tpl.groupId && 
          a.modulo === tpl.modulo && 
          a.subjectId === subjectId
        );

        const teacher = assignment && assignment.teacherId ? teachers.find(t => t.id === assignment.teacherId) : null;

        // Identificador único para la vista
        const uniqueId = `${tpl.groupId}_${tpl.modulo}_${subjectId}`;

        list.push({
          uniqueId,
          groupId: tpl.groupId,
          modulo: tpl.modulo,
          subjectId: subjectId,
          groupName: group.name,
          careerName: group.career?.name || group.carrera || 'Sin Carrera',
          cuatrimestre: group.cuatrimestre,
          academicYear: group.academicYear,
          subjectName: subject.name,
          assignment: assignment || null,
          fusionGroupId: assignment?.fusionGroupId || null,
          teacherId: assignment?.teacherId || null,
          teacherName: teacher ? `${teacher.firstName} ${teacher.lastName}` : null
        });
      });
    });
    return list;
  }, [templates, groups, subjects, assignments, teachers]);

  // Detector Automático de Materias Candidatas a Fusión (mismo nombre normalizado + mismo módulo en 2+ grupos)
  const fusionSuggestions = useMemo(() => {
    const map = new Map<string, any[]>();
    allTemplateSubjects.forEach(item => {
      if (item.fusionGroupId) return; // Ya está fusionada
      const normName = item.subjectName.trim().toLowerCase();
      const key = `${normName}__mod_${item.modulo}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(item);
    });

    const suggestions: { key: string; subjectName: string; modulo: number; items: any[] }[] = [];
    map.forEach((items, key) => {
      const uniqueGroups = new Set(items.map(i => i.groupId));
      if (uniqueGroups.size >= 2) {
        suggestions.push({
          key,
          subjectName: items[0].subjectName,
          modulo: items[0].modulo,
          items,
        });
      }
    });

    return suggestions;
  }, [allTemplateSubjects]);

  const filteredSubjects = useMemo(() => {
    if (!searchTerm) return allTemplateSubjects;
    const lower = searchTerm.toLowerCase();
    return allTemplateSubjects.filter(item => 
      item.subjectName.toLowerCase().includes(lower) || 
      item.groupName.toLowerCase().includes(lower) || 
      item.careerName.toLowerCase().includes(lower) ||
      (item.teacherName && item.teacherName.toLowerCase().includes(lower))
    );
  }, [allTemplateSubjects, searchTerm]);

  const handleToggleSelect = (uniqueId: string) => {
    setSelectedToFuse(prev => 
      prev.includes(uniqueId) 
        ? prev.filter(id => id !== uniqueId) 
        : [...prev, uniqueId]
    );
  };

  // Fusión en 1 clic desde sugerencia automática
  const handleQuickFuse = async (suggestionKey: string, items: any[]) => {
    setFusingSuggestionKey(suggestionKey);
    const itemsToFuse = items.map(item => ({
      groupId: item.groupId,
      modulo: item.modulo,
      subjectId: item.subjectId,
      academicYear: item.academicYear,
      cuatrimestre: item.cuatrimestre
    }));

    try {
      const res = await fetch('/api/fusion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: itemsToFuse })
      });
      const data = await res.json();
      if (data.error) {
        showToast('Error al fusionar: ' + data.error, 'error');
      } else {
        showToast('Materias fusionadas correctamente.', 'success');
        fetchAssignments();
        refreshData();
      }
    } catch (error) {
      console.error(error);
      showToast('Error inesperado al fusionar.', 'error');
    } finally {
      setFusingSuggestionKey(null);
    }
  };

  const handleFuse = async () => {
    if (selectedToFuse.length < 2) {
      showToast('Debes seleccionar al menos 2 materias para fusionar.', 'warning');
      return;
    }

    if (!confirm(`¿Estás seguro de fusionar estas ${selectedToFuse.length} materias? Compartirán el mismo maestro, horario y aula.`)) {
      return;
    }

    setIsSubmitting(true);
    
    // Preparar el payload
    const itemsToFuse = selectedToFuse.map(id => {
      const item = allTemplateSubjects.find(s => s.uniqueId === id);
      return {
        groupId: item.groupId,
        modulo: item.modulo,
        subjectId: item.subjectId,
        academicYear: item.academicYear,
        cuatrimestre: item.cuatrimestre
      };
    });

    try {
      const res = await fetch('/api/fusion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: itemsToFuse })
      });
      const data = await res.json();
      
      if (data.error) {
        showToast('Error al fusionar: ' + data.error, 'error');
      } else {
        setSelectedToFuse([]);
        showToast('Fusión creada correctamente.', 'success');
        fetchAssignments();
        refreshData();
      }
    } catch (error) {
      console.error(error);
      showToast('Error inesperado al fusionar.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnfuse = async (fusionGroupId: string) => {
    if (!confirm('¿Estás seguro de separar estas materias? Dejarán de compartir el mismo maestro y horario.')) {
      return;
    }
    
    try {
      const res = await fetch('/api/fusion', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fusionGroupId })
      });
      const data = await res.json();
      
      if (data.error) {
        alert('Error al separar: ' + data.error);
      } else {
        fetchAssignments();
        refreshData();
      }
    } catch (error) {
      console.error(error);
      alert('Error inesperado al separar.');
    }
  };

  return (
    <div className="max-w-[1380px] mx-auto px-5 sm:px-7 py-5 space-y-5">
      <PageHeader
        section="Planeación"
        title="Fusión de grupos"
        subtitle="Agrupa materias compartidas entre distintas carreras para asignar un mismo docente, horario y aula."
      />

      {/* COINCIDENCIAS DETECTADAS EN TABLA COMPACTA */}
      <div className="bg-white rounded-[6px] border border-[#e2e0da] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#eceae4] bg-[#f8f7f4] flex items-center justify-between">
          <div>
            <h2 className="text-[13px] font-semibold text-[#181b20]">
              Coincidencias detectadas ({fusionSuggestions.length})
            </h2>
            <p className="text-[12px] text-[#5b6270]">
              Materias con el mismo nombre y módulo en dos o más grupos aún sin fusionar.
            </p>
          </div>
        </div>

        {fusionSuggestions.length === 0 ? (
          <div className="px-4 py-4 flex items-center gap-2.5 text-[13px] text-[#5b6270]">
            <CheckCircle2 className="w-4 h-4 text-[#166534] shrink-0" />
            <span>No hay materias repetidas pendientes de fusionar entre grupos.</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] text-left">
              <thead className="bg-white text-[11px] uppercase tracking-[0.04em] text-[#5b6270] border-b border-[#eceae4]">
                <tr>
                  <th className="px-4 py-2 font-semibold">Materia</th>
                  <th className="px-4 py-2 font-semibold w-28">Módulo</th>
                  <th className="px-4 py-2 font-semibold">Grupos involucrados</th>
                  <th className="px-4 py-2 font-semibold text-right w-40">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eceae4]">
                {fusionSuggestions.map(suggestion => {
                  const isFusingThis = fusingSuggestionKey === suggestion.key;
                  return (
                    <tr key={suggestion.key} className="hover:bg-[#f8f7f4]">
                      <td className="px-4 py-2.5 font-medium text-[#181b20]">
                        {suggestion.subjectName}
                      </td>
                      <td className="px-4 py-2.5 text-[#5b6270] tabular-nums">
                        Módulo {suggestion.modulo}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex flex-wrap gap-1.5">
                          {suggestion.items.map(item => (
                            <span
                              key={item.uniqueId}
                              className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-[4px] bg-[#f8f7f4] text-[#181b20] border border-[#dcd9d0]"
                            >
                              <strong className="font-semibold text-[#061266]">{item.groupName}</strong>
                              <span className="text-[#5b6270]">· {item.careerName}</span>
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleQuickFuse(suggestion.key, suggestion.items)}
                          disabled={isFusingThis}
                        >
                          <Link2 className="w-3.5 h-3.5" />
                          {isFusingThis ? 'Fusionando...' : `Fusionar (${suggestion.items.length})`}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* TABLA MANUAL DE TODAS LAS MATERIAS */}
      <div className="bg-white rounded-[6px] border border-[#e2e0da] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#eceae4] bg-[#f8f7f4] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <h2 className="text-[13px] font-semibold text-[#181b20]">
            Todas las materias en plantillas ({filteredSubjects.length})
          </h2>
          <div className="flex items-center gap-2.5 flex-wrap w-full sm:w-auto">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="w-3.5 h-3.5 text-[#7c8290] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar por materia, carrera, grupo o docente..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1.5 border border-[#cfccc4] rounded-[5px] text-[12px] bg-white w-full sm:w-72 focus:outline-none focus:border-[#061266]"
              />
            </div>
            <Button
              size="sm"
              onClick={handleFuse}
              disabled={selectedToFuse.length < 2 || isSubmitting}
            >
              <Link2 className="w-3.5 h-3.5" />
              {isSubmitting ? 'Fusionando...' : `Fusionar seleccionadas (${selectedToFuse.length})`}
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[13px] text-left">
            <thead className="bg-white text-[11px] uppercase tracking-[0.04em] text-[#5b6270] border-b border-[#eceae4]">
              <tr>
                <th className="px-4 py-2.5 font-semibold w-10"></th>
                <th className="px-4 py-2.5 font-semibold">Asignatura</th>
                <th className="px-4 py-2.5 font-semibold">Carrera</th>
                <th className="px-4 py-2.5 font-semibold">Grupo</th>
                <th className="px-4 py-2.5 font-semibold">Docente</th>
                <th className="px-4 py-2.5 font-semibold">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eceae4]">
              {filteredSubjects.map(item => {
                const isSelected = selectedToFuse.includes(item.uniqueId);
                const isFused = !!item.fusionGroupId;

                return (
                  <tr
                    key={item.uniqueId}
                    className={`transition-colors ${isSelected ? 'bg-[#f4f3ef]' : 'hover:bg-[#f8f7f4]'}`}
                  >
                    <td className="px-4 py-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggleSelect(item.uniqueId)}
                        className="w-4 h-4 rounded-[3px] border-[#cfccc4] text-[#061266] focus:ring-[#061266] cursor-pointer"
                      />
                    </td>
                    <td className="px-4 py-2.5 font-medium text-[#181b20]">
                      {item.subjectName}
                    </td>
                    <td className="px-4 py-2.5 text-[#5b6270]">
                      {item.careerName}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums">
                      <span className="font-semibold text-[#061266]">{item.groupName}</span>
                      <span className="text-[11px] text-[#7c8290] ml-1.5">
                        ({item.cuatrimestre}° · Mód {item.modulo})
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-[#181b20]">
                      {item.teacherName ? (
                        <span className="font-medium uppercase text-[12px]">{item.teacherName}</span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[12px] text-[#b45309]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#b45309]" />
                          Sin docente
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      {isFused ? (
                        <div className="flex items-center gap-2.5">
                          <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#061266]">
                            <Link2 className="w-3.5 h-3.5" />
                            Fusionada
                          </span>
                          <button
                            onClick={() => handleUnfuse(item.fusionGroupId)}
                            className="text-[11px] text-[#7c8290] hover:text-[#b91c1c] underline cursor-pointer"
                          >
                            Separar
                          </button>
                        </div>
                      ) : (
                        <span className="text-[#7c8290] text-[12px]">Independiente</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filteredSubjects.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#5b6270]">
                    No se encontraron materias que coincidan con la búsqueda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
