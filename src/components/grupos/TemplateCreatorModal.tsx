'use client';

import React, { useState, useMemo } from 'react';
import { Modal, Button, Input } from '@/components/ui';
import { Select } from '@/components/ui/Select';
import { CheckCheck } from 'lucide-react';
import { MockGroupTemplate } from '@/lib/mockData';
import { useCurriculum } from '@/context/CurriculumContext';

interface TemplateCreatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (template: Omit<MockGroupTemplate, 'id'>) => void;
  initialData?: MockGroupTemplate | null;
}

export function TemplateCreatorModal({ isOpen, onClose, onSave, initialData }: TemplateCreatorModalProps) {
  const [nivelAcademico, setNivelAcademico] = useState('');
  const [carreraId, setCarreraId] = useState('');
  const [cuatrimestre, setCuatrimestre] = useState('');
  const [modulo, setModulo] = useState('');
  const [groupId, setGroupId] = useState('');
  const [turno, setTurno] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [classroom, setClassroom] = useState('');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const { academicLevels = [], careers = [], subjects = [], groups = [], bimestres = [], cuatrimestres = [], classrooms = [], templates = [], refreshData = () => {} } = useCurriculum() || {};

  // Detectar si el grupo ya tiene plantilla para este módulo
  const existingTemplateForGroup = useMemo(() => {
    if (!groupId || !modulo) return null;
    return templates.find((t: any) => t.groupId === groupId && t.modulo === Number(modulo)) || null;
  }, [groupId, modulo, templates]);

  React.useEffect(() => {
    if (existingTemplateForGroup && !initialData) {
      if (existingTemplateForGroup.classroom) setClassroom(existingTemplateForGroup.classroom);
      if (existingTemplateForGroup.turno) setTurno(existingTemplateForGroup.turno);
      if (existingTemplateForGroup.startTime) setStartTime(existingTemplateForGroup.startTime);
      if (existingTemplateForGroup.endTime) setEndTime(existingTemplateForGroup.endTime);
      if (existingTemplateForGroup.subjectIds) setSelectedSubjects(existingTemplateForGroup.subjectIds);
    }
  }, [existingTemplateForGroup, initialData]);

  React.useEffect(() => {
    if (isOpen && initialData) {
      const group = groups.find((g: any) => g.id === initialData.groupId);
      if (group) {
        const career = careers.find((c: any) => c.id === group.careerId);
        if (career) {
          setNivelAcademico(career.academicLevelId);
        }
        setCarreraId(group.careerId);
        setCuatrimestre(group.cuatrimestre.toString());
        setGroupId(initialData.groupId);
        setModulo(initialData.modulo.toString());
        setTurno(initialData.turno || '');
        setStartTime(initialData.startTime || '');
        setEndTime(initialData.endTime || '');
        setClassroom(initialData.classroom);
        setSelectedSubjects(initialData.subjectIds);
      }
    } else if (isOpen && !initialData) {
      setNivelAcademico('');
      setCarreraId('');
      setCuatrimestre('');
      setModulo('');
      setTurno('');
      setStartTime('');
      setEndTime('');
      setGroupId('');
      setClassroom('');
      setSelectedSubjects([]);
    }
  }, [isOpen, initialData]);

  // Filtrar carreras por nivel
  const filteredCareers = useMemo(() => {
    return careers.filter((c: any) => !nivelAcademico || c.academicLevelId === nivelAcademico);
  }, [nivelAcademico, careers]);

  // Filtrar grupos por carrera y cuatrimestre
  const filteredGroups = useMemo(() => {
    return groups.filter((g: any) => 
      (!carreraId || g.careerId === carreraId) && 
      (!cuatrimestre || g.cuatrimestre === Number(cuatrimestre))
    );
  }, [carreraId, cuatrimestre, groups]);

  // Materias de la carrera seleccionada
  const availableSubjects = useMemo(() => {
    if (!carreraId) return [];
    return subjects.filter((s: any) => 
      s.careerId === carreraId
    );
  }, [carreraId, subjects]);

  const handleToggleSubject = (subjectId: string) => {
    setSelectedSubjects(prev => 
      prev.includes(subjectId) 
        ? prev.filter(id => id !== subjectId)
        : [...prev, subjectId]
    );
  };

  const handleSelectAllSubjects = () => {
    if (selectedSubjects.length === availableSubjects.length) {
      setSelectedSubjects([]);
    } else {
      setSelectedSubjects(availableSubjects.map((s: any) => s.id));
    }
  };

  const handleSave = () => {
    if (!groupId || !modulo || !classroom || !turno || selectedSubjects.length === 0) {
      alert("Por favor completa todos los campos requeridos (incluyendo Turno, Grupo, y Aula) y selecciona al menos una materia.");
      return;
    }
    
    onSave({
      groupId,
      modulo: Number(modulo),
      turno,
      startTime: startTime || null,
      endTime: endTime || null,
      classroom,
      subjectIds: selectedSubjects
    });

    // Reset y cerrar
    setNivelAcademico('');
    setCarreraId('');
    setCuatrimestre('');
    setModulo('');
    setTurno('');
    setStartTime('');
    setEndTime('');
    setGroupId('');
    setClassroom('');
    setSelectedSubjects([]);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={initialData ? "Editar Plantilla de Grupo" : "Crear Plantilla de Grupo"}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Select
            label="Nivel Académico"
            value={nivelAcademico}
            onChange={(e) => {
              setNivelAcademico(e.target.value);
              setCarreraId('');
              setGroupId('');
              setSelectedSubjects([]);
            }}
            options={[
              { value: '', label: 'Seleccionar...' },
              ...academicLevels.map((al: any) => ({ value: al.id, label: al.name }))
            ]}
          />
          <Select
            label="Carrera / Programa"
            value={carreraId}
            onChange={(e) => {
              setCarreraId(e.target.value);
              setGroupId('');
              setSelectedSubjects([]);
            }}
            options={[
              { value: '', label: 'Seleccionar...' },
              ...filteredCareers.map(c => ({ value: c.id, label: c.name }))
            ]}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Select
            label="Cuatrimestre"
            value={cuatrimestre}
            onChange={(e) => {
              setCuatrimestre(e.target.value);
              setGroupId('');
              setSelectedSubjects([]);
            }}
            options={[
              { value: '', label: 'Seleccionar...' },
              ...cuatrimestres.map((c: any) => ({ value: c.value.toString(), label: c.label }))
            ]}
          />
          <Select
            label="Bimestre (Módulo)"
            value={modulo}
            onChange={(e) => setModulo(e.target.value)}
            options={[
              { value: '', label: 'Seleccionar...' },
              ...bimestres.map((b: any) => ({ value: b.value.toString(), label: b.label }))
            ]}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Select
            label="Grupo Existente"
            value={groupId}
            onChange={(e) => setGroupId(e.target.value)}
            options={[
              { value: '', label: 'Seleccionar...' },
              ...filteredGroups.map(g => ({ value: g.id, label: g.name }))
            ]}
          />
          <Select
            label="Turno / Horario"
            value={turno}
            onChange={(e) => setTurno(e.target.value)}
            options={[
              { value: '', label: 'Seleccionar...' },
              { value: 'MATUTINO', label: 'MATUTINO' },
              { value: 'SABAT. VESPERTI', label: 'SABAT. VESPERTI' },
              { value: 'VESPERTINO', label: 'VESPERTINO' },
              { value: 'NOCTURNO', label: 'NOCTURNO' },
              { value: 'SABAT. MATUTINO', label: 'SABAT. MATUTINO' },
              { value: 'DOMINGO MAT', label: 'DOMINGO MAT' },
              { value: 'VIERNES-NOCHES', label: 'VIERNES-NOCHES' },
              { value: 'VIRTUAL', label: 'VIRTUAL' },
              { value: 'Matutino', label: 'Matutino' },
              { value: 'Vespertino', label: 'Vespertino' },
              { value: 'Sabatino', label: 'Sabatino' },
            ]}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Select
            label="Aula"
            value={classroom}
            onChange={(e) => setClassroom(e.target.value)}
            options={[
              { value: '', label: 'Seleccionar...' },
              ...classrooms.map(c => ({ value: c.name, label: c.name }))
            ]}
          />
          <div></div>
        </div>



        {existingTemplateForGroup && !initialData && (
          <div className="p-3 bg-blue-50 border border-blue-200 text-blue-800 rounded-xl text-xs flex items-center gap-2">
            <span className="font-bold text-sm">ℹ️</span>
            <span>Este grupo ya cuenta con una plantilla para el Módulo {modulo}. Al guardar, se actualizarán las materias y datos sin duplicar el grupo.</span>
          </div>
        )}

        {availableSubjects.length > 0 && (
          <div className="mt-4 border-t pt-4">
            <div className="flex items-center justify-between mb-2">
              <div>
                <h3 className="text-sm font-semibold text-gray-700">Materias de la Carrera</h3>
                <p className="text-xs text-gray-500">Selecciona las materias que se impartirán en este Módulo a este Grupo.</p>
              </div>
              <button
                type="button"
                onClick={handleSelectAllSubjects}
                className="text-xs font-bold text-blue-600 hover:text-blue-800 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors inline-flex items-center gap-1.5"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                {selectedSubjects.length === availableSubjects.length ? 'Desmarcar Todas' : 'Seleccionar Todas'}
              </button>
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-2">
              {availableSubjects.map(subject => (
                <label key={subject.id} className="flex items-center gap-3 p-2 border rounded-md hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                    checked={selectedSubjects.includes(subject.id)}
                    onChange={() => handleToggleSubject(subject.id)}
                  />
                  <div className="flex flex-col">
                    <span className="text-sm font-medium text-gray-900">{subject.name}</span>
                    <span className="text-xs text-gray-500">{subject.code}</span>
                  </div>
                </label>
              ))}
            </div>
          </div>
        )}

        {availableSubjects.length === 0 && carreraId && (
          <div className="mt-4 p-3 bg-yellow-50 text-yellow-800 rounded-md text-sm">
            No hay materias registradas para esta carrera. Puede agregar materias en el Catálogo de Materias.
          </div>
        )}

        <div className="flex justify-end gap-3 mt-6">
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button 
            onClick={handleSave} 
            disabled={!carreraId || !cuatrimestre || !groupId || !modulo || !classroom || !turno || selectedSubjects.length === 0}
          >
            {initialData ? "Guardar Cambios" : "Crear Plantilla"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
