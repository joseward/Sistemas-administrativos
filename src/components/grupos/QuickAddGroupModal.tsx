'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { X, CheckCheck, Plus } from 'lucide-react';

export const ACADEMIC_MANAGER_TURNOS = [
  'MATUTINO',
  'SABAT. VESPERTI',
  'VESPERTINO',
  'NOCTURNO',
  'SABAT. MATUTINO',
  'DOMINGO MAT',
  'VIERNES-NOCHES',
  'VIRTUAL',
];

interface QuickAddGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedCareerId: string;
  selectedGrade: number;
  selectedAcademicYear: string;
  careers: any[];
  subjects: any[];
  classrooms: any[];
  cuatrimestres?: any[];
  bimestres?: any[];
  existingGroups: any[];
  onSuccess: (createdGroupId: string) => void;
}

export function QuickAddGroupModal({
  isOpen,
  onClose,
  selectedCareerId,
  selectedGrade,
  selectedAcademicYear,
  careers,
  subjects,
  classrooms,
  cuatrimestres = [],
  bimestres = [],
  existingGroups,
  onSuccess,
}: QuickAddGroupModalProps) {
  const [careerId, setCareerId] = useState(selectedCareerId || '');
  const [cuatrimestre, setCuatrimestre] = useState<number>(selectedGrade || 1);
  const [groupName, setGroupName] = useState('');
  const [minCapacity, setMinCapacity] = useState<number>(1);
  const [maxCapacity, setMaxCapacity] = useState<number>(50);
  const [turno, setTurno] = useState<string>('MATUTINO');
  const [classroom, setClassroom] = useState<string>('');
  const [modulo, setModulo] = useState<number>(1);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  // Sincronizar con la carrera y grado seleccionados en las columnas principales
  useEffect(() => {
    if (isOpen) {
      const initialCareer = selectedCareerId || (careers[0]?.id ?? '');
      const initialGrade = selectedGrade > 0 ? selectedGrade : 1;
      setCareerId(initialCareer);
      setCuatrimestre(initialGrade);
      setMinCapacity(1);
      setMaxCapacity(50);
      setTurno('MATUTINO');
      setModulo(1);
      setClassroom(classrooms[0]?.name || '');

      // Sugerir un nombre de grupo estilo Academic Manager (ej. "1° ISC - MAT")
      const careerObj = careers.find((c: any) => c.id === initialCareer);
      if (careerObj) {
        const initials = careerObj.name
          .split(' ')
          .filter((w: string) => w.length > 2 && !['DEL', 'LAS', 'LOS', 'PARA', 'CON'].includes(w.toUpperCase()))
          .map((w: string) => w[0].toUpperCase())
          .join('')
          .slice(0, 4);
        setGroupName(`${initialGrade}° ${initials || 'GRP'}`);
      } else {
        setGroupName('');
      }
    }
  }, [isOpen, selectedCareerId, selectedGrade, careers, classrooms]);

  // Materias disponibles para la carrera seleccionada
  const careerSubjects = useMemo(() => {
    if (!careerId) return [];
    const byCareer = subjects.filter((s: any) => s.careerId === careerId);
    // Priorizar las del grado seleccionado si tienen cuatrimestre asignado
    const byGrade = byCareer.filter((s: any) => !s.cuatrimestre || s.cuatrimestre === cuatrimestre);
    return byGrade.length > 0 ? byGrade : byCareer;
  }, [careerId, cuatrimestre, subjects]);

  // Preseleccionar automáticamente las primeras materias del grado para ahorrar clics
  useEffect(() => {
    if (isOpen && careerSubjects.length > 0) {
      setSelectedSubjectIds(careerSubjects.slice(0, 4).map((s: any) => s.id));
    } else if (isOpen) {
      setSelectedSubjectIds([]);
    }
  }, [isOpen, careerId, cuatrimestre, careerSubjects.length]);

  if (!isOpen) return null;

  const handleToggleSubject = (id: string) => {
    setSelectedSubjectIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedSubjectIds.length === careerSubjects.length) {
      setSelectedSubjectIds([]);
    } else {
      setSelectedSubjectIds(careerSubjects.map((s: any) => s.id));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = groupName.trim();
    if (!careerId) {
      alert('Por favor selecciona un Plan de Estudios (Carrera).');
      return;
    }
    if (!trimmedName) {
      alert('Por favor escribe el Nombre del grupo.');
      return;
    }

    setIsSaving(true);
    try {
      // 1. Verificar si ya existe un grupo con ese mismo nombre y carrera en ese grado
      let targetGroup = existingGroups.find(
        (g: any) =>
          g.careerId === careerId &&
          Number(g.cuatrimestre) === Number(cuatrimestre) &&
          g.name?.trim().toLowerCase() === trimmedName.toLowerCase()
      );

      const yearToUse =
        selectedAcademicYear && selectedAcademicYear !== 'Todos los años'
          ? selectedAcademicYear
          : '2026-2027';

      if (!targetGroup) {
        const resGroup = await fetch('/api/groups', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: trimmedName,
            careerId,
            cuatrimestre: Number(cuatrimestre),
            academicYear: yearToUse,
            modality: turno,
            totalStudents: Number(maxCapacity) || 50,
            section: `${minCapacity}-${maxCapacity}`,
          }),
        });
        const createdGroup = await resGroup.json();
        if (!resGroup.ok || createdGroup.error) {
          alert('Error al crear el grupo: ' + (createdGroup.error || 'Verifica los datos.'));
          setIsSaving(false);
          return;
        }
        targetGroup = createdGroup;
      }

      // 2. Crear o actualizar la plantilla del grupo para el módulo indicado
      const resTpl = await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          groupId: targetGroup.id,
          modulo: Number(modulo),
          turno,
          classroom: classroom || 'Sin Aula',
          subjectIds: selectedSubjectIds,
        }),
      });

      const createdTpl = await resTpl.json();
      if (!resTpl.ok || createdTpl.error) {
        alert('Error al configurar la plantilla del grupo: ' + (createdTpl.error || ''));
        setIsSaving(false);
        return;
      }

      onSuccess(targetGroup.id);
      onClose();
    } catch (error) {
      console.error('Error saving group:', error);
      alert('Error de conexión al guardar el grupo.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-md shadow-2xl w-full max-w-xl overflow-hidden border border-gray-300">
        {/* Barra Superior Azul estilo Academic Manager (Fotos 2 y 6) */}
        <div className="bg-[#007bff] text-white px-5 py-3.5 flex items-center justify-between">
          <h3 className="font-bold text-base tracking-wide">Agregar grupo</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white transition-colors p-1 cursor-pointer"
            title="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulario Compacto */}
        <form onSubmit={handleSave} className="p-6 space-y-5 text-gray-700">
          {/* Selección de Plan de Estudios y Grado (prellenados pero editables) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-3 border-b border-gray-100">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-gray-500 mb-1">
                *Plan de Estudios
              </label>
              <select
                value={careerId}
                onChange={e => setCareerId(e.target.value)}
                className="w-full border border-gray-300 rounded px-3 py-2 text-xs text-gray-800 bg-white focus:border-[#007bff] focus:outline-none"
                required
              >
                <option value="">Seleccionar plan de estudios...</option>
                {careers.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                *Grado / Cuatrimestre
              </label>
              <select
                value={cuatrimestre}
                onChange={e => setCuatrimestre(Number(e.target.value))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-xs text-gray-800 bg-white focus:border-[#007bff] focus:outline-none"
              >
                {(cuatrimestres.length > 0
                  ? cuatrimestres.map((c: any) => ({ value: Number(c.value), label: c.label }))
                  : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(g => ({ value: g, label: `${g}° Grado` }))
                ).map(opt => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Fila Principal 1: *Nombre del grupo, Aula y Módulo */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-gray-500 mb-1">
                *Nombre del grupo
              </label>
              <input
                type="text"
                value={groupName}
                onChange={e => setGroupName(e.target.value)}
                placeholder="Ej. 1° ISC - DOM"
                required
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm text-gray-800 focus:border-[#007bff] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                Aula Base
              </label>
              <select
                value={classroom}
                onChange={e => setClassroom(e.target.value)}
                className="w-full border border-gray-300 rounded px-3 py-2 text-xs text-gray-800 bg-white focus:border-[#007bff] focus:outline-none"
              >
                <option value="Por asignar">Por asignar</option>
                {classrooms.map((c: any) => (
                  <option key={c.id || c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                Módulo Inicial
              </label>
              <select
                value={modulo}
                onChange={e => setModulo(Number(e.target.value))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-xs text-gray-800 bg-white focus:border-[#007bff] focus:outline-none"
              >
                {(bimestres.length > 0
                  ? bimestres.map((b: any) => ({
                      value: Number(b.value),
                      label: b.label || `Módulo ${b.value}`,
                    }))
                  : [
                      { value: 1, label: 'Módulo 1' },
                      { value: 2, label: 'Módulo 2' },
                    ]
                ).map(opt => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Fila Principal 2 (Idéntica a Fotos 2 y 6): *Capacidad mínima, *Capacidad máxima, Turno */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                *Capacidad mínima
              </label>
              <input
                type="number"
                min={1}
                value={minCapacity}
                onChange={e => setMinCapacity(Number(e.target.value))}
                required
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm text-gray-800 focus:border-[#007bff] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                *Capacidad máxima
              </label>
              <input
                type="number"
                min={1}
                value={maxCapacity}
                onChange={e => setMaxCapacity(Number(e.target.value))}
                required
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm text-gray-800 focus:border-[#007bff] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                Turno
              </label>
              <select
                value={turno}
                onChange={e => setTurno(e.target.value)}
                className="w-full border border-gray-300 rounded px-3 py-2 text-xs font-medium text-gray-800 bg-white focus:border-[#007bff] focus:outline-none"
              >
                {ACADEMIC_MANAGER_TURNOS.map(t => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Selección rápida de materias del plan para este grupo */}
          {careerId && (
            <div className="pt-2 border-t border-gray-100">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-gray-600">
                  Materias a cargar en el grupo ({selectedSubjectIds.length} seleccionadas)
                </span>
                {careerSubjects.length > 0 && (
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    className="text-[11px] font-bold text-[#007bff] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    {selectedSubjectIds.length === careerSubjects.length
                      ? 'Desmarcar todas'
                      : 'Seleccionar todas'}
                  </button>
                )}
              </div>

              {careerSubjects.length === 0 ? (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded p-2.5">
                  Este plan de estudios aún no tiene materias en el catálogo. El grupo se creará vacío y podrás agregarle materias después.
                </p>
              ) : (
                <div className="max-h-36 overflow-y-auto border border-gray-200 rounded divide-y divide-gray-100 bg-gray-50/50">
                  {careerSubjects.map((sub: any) => (
                    <label
                      key={sub.id}
                      className="flex items-center gap-2.5 px-3 py-1.5 hover:bg-blue-50/50 cursor-pointer text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={selectedSubjectIds.includes(sub.id)}
                        onChange={() => handleToggleSubject(sub.id)}
                        className="rounded border-gray-300 text-[#007bff] focus:ring-[#007bff]"
                      />
                      <span className="font-medium text-gray-800 flex-1 truncate">
                        {sub.name}
                      </span>
                      {sub.code && (
                        <span className="text-[10px] text-gray-400 font-mono">
                          {sub.code}
                        </span>
                      )}
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Pie con Botón Guardar color Verde Agua idéntico a la Foto 2 */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2 rounded bg-[#5bc0be] hover:bg-[#46a8a6] text-white font-bold text-xs shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isSaving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
