'use client';

import React, { useState, useMemo } from 'react';
import { Modal, Button, Input } from '@/components/ui';
import { Select } from '@/components/ui/Select';
import { useCurriculum } from '@/context/CurriculumContext';
import { Trash2, Plus, Search, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

interface CatalogManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

type CatalogTab =
  | 'carreras'
  | 'materias'
  | 'grupos'
  | 'aulas'
  | 'cuatrimestres'
  | 'bimestres'
  | 'años';

const TAB_CONFIG: Array<{ key: CatalogTab; label: string; singular: string; placeholder: string }> = [
  { key: 'carreras', label: 'Carreras', singular: 'carrera', placeholder: 'Ej. Licenciatura en Derecho' },
  { key: 'materias', label: 'Materias', singular: 'materia', placeholder: 'Ej. Contabilidad Avanzada' },
  { key: 'grupos', label: 'Grupos', singular: 'grupo', placeholder: 'Ej. 1° ISC - MAT' },
  { key: 'aulas', label: 'Aulas', singular: 'aula', placeholder: 'Ej. B4, LAB 2, VIRTUAL' },
  { key: 'cuatrimestres', label: 'Cuatrimestres', singular: 'cuatrimestre', placeholder: 'Ej. 11° Cuatrimestre' },
  { key: 'bimestres', label: 'Módulos', singular: 'módulo', placeholder: 'Ej. Módulo 3' },
  { key: 'años', label: 'Años', singular: 'ciclo escolar', placeholder: 'Ej. 2027-2028' },
];

export function CatalogManagerModal({ isOpen, onClose, onSuccess }: CatalogManagerModalProps) {
  const [activeTab, setActiveTab] = useState<CatalogTab>('carreras');
  const [selectedCarreraId, setSelectedCarreraId] = useState('');
  const [selectedCuatri, setSelectedCuatri] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [newValue, setNewValue] = useState('');
  const [newSubjectCode, setNewSubjectCode] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const {
    careers = [],
    subjects = [],
    groups = [],
    academicYears = [],
    bimestres = [],
    cuatrimestres = [],
    classrooms = [],
    refreshData = () => {},
  } = useCurriculum() || {};

  const notifyAll = () => {
    refreshData();
    onSuccess();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('catalog-updated'));
    }
  };

  const tabCounts: Record<CatalogTab, number> = {
    carreras: careers.length,
    materias: subjects.length,
    grupos: groups.length,
    aulas: classrooms.length,
    cuatrimestres: cuatrimestres.length,
    bimestres: bimestres.length,
    años: academicYears.length,
  };

  const handleAdd = async () => {
    const trimmed = newValue.trim();
    if (!trimmed || isSaving) return;

    setFeedback(null);

    if (activeTab === 'materias' && !selectedCarreraId) {
      setFeedback({ type: 'error', message: 'Selecciona una Carrera antes de agregar la materia.' });
      return;
    }
    if (activeTab === 'grupos' && (!selectedCarreraId || !selectedCuatri)) {
      setFeedback({ type: 'error', message: 'Selecciona Carrera y Cuatrimestre para crear el grupo.' });
      return;
    }

    setIsSaving(true);
    try {
      let res: Response;

      if (activeTab === 'carreras') {
        res = await fetch('/api/careers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: trimmed }),
        });
      } else if (activeTab === 'aulas') {
        res = await fetch('/api/classrooms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: trimmed }),
        });
      } else if (activeTab === 'años') {
        res = await fetch('/api/academic-years', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ value: trimmed }),
        });
      } else if (activeTab === 'bimestres') {
        const nextVal = bimestres.reduce((m: number, b: any) => Math.max(m, Number(b.value) || 0), 0) + 1;
        res = await fetch('/api/bimestres', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ value: nextVal, label: trimmed }),
        });
      } else if (activeTab === 'cuatrimestres') {
        const nextVal = cuatrimestres.reduce((m: number, c: any) => Math.max(m, Number(c.value) || 0), 0) + 1;
        res = await fetch('/api/cuatrimestres', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ value: nextVal, label: trimmed }),
        });
      } else if (activeTab === 'materias') {
        res = await fetch('/api/subjects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: trimmed,
            code: newSubjectCode.trim() || undefined,
            careerId: selectedCarreraId,
            cuatrimestre: selectedCuatri ? Number(selectedCuatri) : 1,
          }),
        });
      } else {
        const sortedYears = [...academicYears]
          .map((y: any) => y.value)
          .filter(Boolean)
          .sort((a: string, b: string) => b.localeCompare(a, 'es', { numeric: true }));
        const defaultYear = selectedYear || sortedYears[0] || '2026-2027';
        res = await fetch('/api/groups', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: trimmed,
            careerId: selectedCarreraId,
            cuatrimestre: Number(selectedCuatri),
            section: 'A',
            modality: 'SMART',
            academicYear: defaultYear,
          }),
        });
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) {
        setFeedback({ type: 'error', message: data.error || 'No se pudo agregar el elemento.' });
        return;
      }

      setNewValue('');
      setNewSubjectCode('');
      setFeedback({ type: 'success', message: `"${trimmed}" agregado y sincronizado en todo el sistema.` });
      notifyAll();
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', message: 'Error de conexión al guardar en el catálogo.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemove = async (id: string, displayLabel: string) => {
    if (!id || deletingId) return;

    if (activeTab === 'carreras' || activeTab === 'grupos' || activeTab === 'materias') {
      const confirmed = window.confirm(
        `¿Seguro que deseas eliminar "${displayLabel}"? Esto también lo retirará de los módulos donde se utilice.`
      );
      if (!confirmed) return;
    }

    let endpoint = '';
    if (activeTab === 'carreras') endpoint = `/api/careers?id=${id}`;
    else if (activeTab === 'aulas') endpoint = `/api/classrooms?id=${id}`;
    else if (activeTab === 'años') endpoint = `/api/academic-years?id=${id}`;
    else if (activeTab === 'bimestres') endpoint = `/api/bimestres?id=${id}`;
    else if (activeTab === 'cuatrimestres') endpoint = `/api/cuatrimestres?id=${id}`;
    else if (activeTab === 'materias') endpoint = `/api/subjects?id=${id}`;
    else if (activeTab === 'grupos') endpoint = `/api/groups?id=${id}`;

    setDeletingId(id);
    setFeedback(null);
    try {
      const res = await fetch(endpoint, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) {
        setFeedback({ type: 'error', message: data.error || 'No se pudo eliminar el elemento.' });
        return;
      }
      setFeedback({ type: 'success', message: `"${displayLabel}" eliminado del catálogo.` });
      notifyAll();
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', message: 'Error de conexión al eliminar.' });
    } finally {
      setDeletingId(null);
    }
  };

  const careerMap = useMemo(() => {
    const map = new Map<string, string>();
    careers.forEach((c: any) => map.set(c.id, c.name));
    return map;
  }, [careers]);

  const items = useMemo(() => {
    let list: Array<{ id: string; display: string; meta?: string }> = [];

    if (activeTab === 'carreras') {
      list = careers.map((c: any) => ({ id: c.id, display: c.name }));
    } else if (activeTab === 'aulas') {
      list = classrooms.map((c: any) => ({ id: c.id, display: c.name }));
    } else if (activeTab === 'años') {
      list = academicYears.map((y: any) => ({ id: y.id, display: y.value }));
    } else if (activeTab === 'bimestres') {
      list = bimestres.map((b: any) => ({ id: b.id, display: b.label }));
    } else if (activeTab === 'cuatrimestres') {
      list = cuatrimestres.map((c: any) => ({ id: c.id, display: c.label }));
    } else if (activeTab === 'materias') {
      list = subjects
        .filter((s: any) => {
          if (selectedCarreraId && s.careerId !== selectedCarreraId) return false;
          if (selectedCuatri && String(s.cuatrimestre || '') !== selectedCuatri) return false;
          return true;
        })
        .map((s: any) => ({
          id: s.id,
          display: s.name,
          meta: [
            s.career?.name || careerMap.get(s.careerId) || 'General',
            s.cuatrimestre ? `${s.cuatrimestre}° Cuatri` : null,
            s.code || null,
          ]
            .filter(Boolean)
            .join(' · '),
        }));
    } else if (activeTab === 'grupos') {
      list = groups
        .filter((g: any) => {
          if (selectedCarreraId && g.careerId !== selectedCarreraId) return false;
          if (selectedCuatri && String(g.cuatrimestre || '') !== selectedCuatri) return false;
          return true;
        })
        .map((g: any) => ({
          id: g.id,
          display: g.name,
          meta: [
            g.career?.name || careerMap.get(g.careerId) || 'Sin carrera',
            g.cuatrimestre ? `${g.cuatrimestre}° Grado` : null,
            g.modality || null,
          ]
            .filter(Boolean)
            .join(' · '),
        }));
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      item =>
        item.display.toLowerCase().includes(q) ||
        (item.meta && item.meta.toLowerCase().includes(q))
    );
  }, [
    activeTab,
    careers,
    classrooms,
    academicYears,
    bimestres,
    cuatrimestres,
    subjects,
    groups,
    selectedCarreraId,
    selectedCuatri,
    searchQuery,
    careerMap,
  ]);

  const activeConfig = TAB_CONFIG.find(t => t.key === activeTab) || TAB_CONFIG[0];

  const cuatriOptions = useMemo(() => {
    if (cuatrimestres.length > 0) {
      return cuatrimestres.map((c: any) => ({ value: String(c.value), label: c.label }));
    }
    return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => ({ value: String(n), label: `${n}° Cuatrimestre` }));
  }, [cuatrimestres]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Gestión de Catálogos" size="xl">
      <div className="space-y-4">
        <p className="text-xs text-[#565b66]">
          Agrega o elimina elementos de los catálogos institucionales. Los cambios se sincronizan
          automáticamente en <strong>Grupos</strong>, <strong>Fusión</strong>,{' '}
          <strong>Horarios</strong>, <strong>Contratos</strong>, <strong>Asistencia</strong> y la
          barra superior de ciclo.
        </p>

        {/* Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-[#e2e0da] pb-2.5">
          {TAB_CONFIG.map(tab => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActiveTab(tab.key);
                setFeedback(null);
                setSearchQuery('');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-[4px] transition-colors inline-flex items-center gap-1.5 cursor-pointer tabular-nums ${
                activeTab === tab.key
                  ? 'bg-[#061266] text-white'
                  : 'bg-[#f6f5f2] text-[#474c57] border border-[#e2e0da] hover:bg-[#efede8]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-[3px] ${
                  activeTab === tab.key ? 'bg-white/20 text-white' : 'bg-white text-[#565b66]'
                }`}
              >
                {tabCounts[tab.key]}
              </span>
            </button>
          ))}
        </div>

        {/* Feedback */}
        {feedback && (
          <div
            className={`p-2.5 rounded-[5px] border text-xs font-medium flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-[#f0fdf4] border-[#bbf7d0] text-[#166534]'
                : 'bg-[#fef2f2] border-[#fecaca] text-[#991b1b]'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-[#166534] flex-shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-[#b91c1c] flex-shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Filtros / Asociación para Materias y Grupos */}
        {(activeTab === 'materias' || activeTab === 'grupos') && (
          <div
            className={`grid grid-cols-1 ${
              activeTab === 'grupos' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
            } gap-2.5 bg-[#f8f7f4] p-3 rounded-[5px] border border-[#e2e0da]`}
          >
            <Select
              label="Carrera (requerida para agregar)"
              value={selectedCarreraId}
              onChange={e => setSelectedCarreraId(e.target.value)}
              options={[
                { value: '', label: 'Todas las carreras' },
                ...careers.map((c: any) => ({ value: c.id, label: c.name })),
              ]}
            />
            <Select
              label={activeTab === 'grupos' ? 'Cuatrimestre (requerido)' : 'Cuatrimestre / Grado'}
              value={selectedCuatri}
              onChange={e => setSelectedCuatri(e.target.value)}
              options={[{ value: '', label: 'Todos los cuatrimestres' }, ...cuatriOptions]}
            />
            {activeTab === 'grupos' && (
              <Select
                label="Ciclo escolar"
                value={selectedYear}
                onChange={e => setSelectedYear(e.target.value)}
                options={[
                  { value: '', label: 'Ciclo más reciente' },
                  ...academicYears.map((y: any) => ({ value: y.value, label: y.value })),
                ]}
              />
            )}
          </div>
        )}

        {/* Buscador interno */}
        <div className="relative">
          <Search className="w-4 h-4 text-[#8b909a] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder={`Buscar en ${activeConfig.label.toLowerCase()}...`}
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#cfccc4] rounded-[5px] bg-white focus:outline-none focus:border-[#061266]"
          />
        </div>

        {/* Lista */}
        <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
          {items.map(item => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 px-3 py-2 bg-[#faf9f6] hover:bg-[#f4f3ef] border border-[#e2e0da] rounded-[5px] text-sm transition-colors"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium text-[#1a1d24] truncate text-[13px]">{item.display}</p>
                {item.meta && <p className="text-[11px] text-[#6b7280] truncate">{item.meta}</p>}
              </div>
              <button
                type="button"
                onClick={() => handleRemove(item.id, item.display)}
                disabled={deletingId === item.id}
                className="text-[#b91c1c] hover:bg-[#fef2f2] p-1.5 rounded-[4px] transition-colors cursor-pointer disabled:opacity-40"
                title="Eliminar"
              >
                {deletingId === item.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
              </button>
            </div>
          ))}
          {items.length === 0 && (
            <p className="text-[#6b7280] text-center py-6 text-xs bg-[#faf9f6] rounded-[5px] border border-dashed border-[#dcd9d0]">
              No hay elementos registrados para esta selección.
            </p>
          )}
        </div>

        {/* Formulario Agregar Nuevo */}
        <div className="pt-3 border-t border-[#e2e0da] space-y-2">
          <div className="flex flex-wrap sm:flex-nowrap gap-2">
            <Input
              placeholder={activeConfig.placeholder}
              value={newValue}
              onChange={e => setNewValue(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleAdd()}
              className="flex-1"
            />
            {activeTab === 'materias' && (
              <Input
                placeholder="Clave (opcional)"
                value={newSubjectCode}
                onChange={e => setNewSubjectCode(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleAdd()}
                className="w-full sm:w-36"
              />
            )}
            <Button
              onClick={handleAdd}
              disabled={isSaving || !newValue.trim()}
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Agregar
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
