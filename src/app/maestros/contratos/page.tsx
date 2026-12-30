'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Button, Badge } from '@/components/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { DAYS_OF_WEEK } from '@/lib/mockData';
import { Printer, Files, Settings2, Search, Check, ChevronUp } from 'lucide-react';
import { showToast } from '@/components/ui/ToastProvider';
import { cn } from '@/lib/utils';

interface ContractSignatureSummary {
  teacherId: string;
  isSigned: boolean;
  signedDate: string | null;
}

export default function ContratosPage() {
  const [teachers, setTeachers] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [contractSummaries, setContractSummaries] = useState<Record<string, ContractSignatureSummary>>({});
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('');
  const [searchTeacher, setSearchTeacher] = useState('');
  const [showConfigEditor, setShowConfigEditor] = useState(false);
  const [printMode, setPrintMode] = useState<'single' | 'all' | null>(null);
  const [academicYear, setAcademicYear] = useState<string>('2026-2027');
  const [savingConfig, setSavingConfig] = useState(false);
  const [togglingSign, setTogglingSign] = useState(false);

  const [contractConfig, setContractConfig] = useState({
    cuatrimestre: '2DO CUATRIMESTRE (MAY-AGO)',
    mod1Title: 'MÓDULO 1',
    mod1Start: '05, 06 Y 07 DE MAYO - ENTRE SEMANA\n09 DE MAYO - SÁBADOS\n10 DE MAYO - DOMINGOS',
    mod1End: '23, 24 Y 25 DE JUNIO - ENTRE SEMANA\n27 DE JUNIO - SÁBADOS\n28 DE JUNIO - DOMINGOS',
    mod2Title: 'MÓDULO 2',
    mod2Start: '30 DE JUNIO, 01 Y 02 DE JULIO - ENTRE SEMANA\n04 DE JULIO - SÁBADOS\n05 DE JULIO - DOMINGOS',
    mod2End: '18, 19 Y 20 DE AGOSTO - ENTRE SEMANA\n22 DE AGOSTO - SÁBADOS\n23 DE AGOSTO - DOMINGOS',
  });

  useEffect(() => {
    const loadData = () => {
      const ts = Date.now();
      const opts: RequestInit = { cache: 'no-store' };

      fetch(`/api/teachers?t=${ts}`, opts)
        .then(res => res.json())
        .then(data => {
          if (data.success) setTeachers(data.data || []);
        })
        .catch(console.error);

      fetch(`/api/assignments?t=${ts}`, opts)
        .then(res => res.json())
        .then(data => {
          if (data.success) setAssignments(data.data || []);
        })
        .catch(console.error);

      fetch(`/api/academic-years?t=${ts}`, opts)
        .then(res => res.json())
        .then(data => {
          const list = Array.isArray(data) ? data : data?.data || [];
          const sorted = [...list].sort((a: any, b: any) =>
            String(b?.value || '').localeCompare(String(a?.value || ''), 'es', { numeric: true })
          );
          const savedYear =
            typeof window !== 'undefined' ? localStorage.getItem('aztlan_active_year') : null;
          if (savedYear && sorted.some((y: any) => y.value === savedYear)) {
            setAcademicYear(savedYear);
          } else {
            const active = sorted.find((y: any) => y.isActive) || sorted[0];
            if (active?.value) setAcademicYear(active.value);
          }
        })
        .catch(console.error);

      fetch(`/api/contracts?summary=all&t=${ts}`, opts)
        .then(res => res.json())
        .then(data => {
          if (data.success && Array.isArray(data.data)) {
            const map: Record<string, ContractSignatureSummary> = {};
            data.data.forEach((c: any) => {
              if (!map[c.teacherId]) {
                map[c.teacherId] = {
                  teacherId: c.teacherId,
                  isSigned: Boolean(c.isSigned),
                  signedDate: c.signedDate || null,
                };
              }
            });
            setContractSummaries(map);
          }
        })
        .catch(console.error);

      fetch(`/api/contracts?t=${ts}`, opts)
        .then(res => res.json())
        .then(data => {
          if (data.success && data.data) {
            setContractConfig(prev => ({
              cuatrimestre: data.data.cuatrimestre || prev.cuatrimestre,
              mod1Title: data.data.mod1Title || prev.mod1Title,
              mod1Start: data.data.mod1Start || prev.mod1Start,
              mod1End: data.data.mod1End || prev.mod1End,
              mod2Title: data.data.mod2Title || prev.mod2Title,
              mod2Start: data.data.mod2Start || prev.mod2Start,
              mod2End: data.data.mod2End || prev.mod2End,
            }));
          }
        })
        .catch(console.error);
    };

    loadData();
    const onCycleChanged = (e: Event) => {
      const detail = (e as CustomEvent).detail || {};
      if (detail.year) setAcademicYear(detail.year);
    };
    window.addEventListener('catalog-updated', loadData);
    window.addEventListener('cycle-changed', onCycleChanged);
    return () => {
      window.removeEventListener('catalog-updated', loadData);
      window.removeEventListener('cycle-changed', onCycleChanged);
    };
  }, []);

  const activeAssignments = useMemo(
    () => assignments.filter(a => a.teacherId && !a.isAvailable),
    [assignments]
  );

  const teachersWithAssignments = useMemo(() => {
    const ids = new Set(activeAssignments.map(a => a.teacherId));
    return teachers.filter(t => ids.has(t.id));
  }, [teachers, activeAssignments]);

  const sidebarTeachers = useMemo(() => {
    const q = searchTeacher.trim().toLowerCase();
    const list = teachersWithAssignments.length > 0 ? teachersWithAssignments : teachers;
    if (!q) return list;
    return list.filter(t =>
      `${t.firstName} ${t.lastName} ${t.email}`.toLowerCase().includes(q)
    );
  }, [teachersWithAssignments, teachers, searchTeacher]);

  useEffect(() => {
    if (!selectedTeacherId && sidebarTeachers.length > 0) {
      setSelectedTeacherId(sidebarTeachers[0].id);
    }
  }, [sidebarTeachers, selectedTeacherId]);

  useEffect(() => {
    if (selectedTeacherId && academicYear) {
      fetch(
        `/api/contracts?teacherId=${selectedTeacherId}&academicYear=${academicYear}&t=${Date.now()}`,
        { cache: 'no-store' }
      )
        .then(res => res.json())
        .then(data => {
          if (data.success && data.data) {
            setContractSummaries(prev => ({
              ...prev,
              [selectedTeacherId]: {
                teacherId: selectedTeacherId,
                isSigned: Boolean(data.data.isSigned),
                signedDate: data.data.signedDate || null,
              },
            }));
            setContractConfig(prev => ({
              cuatrimestre: data.data.cuatrimestre || prev.cuatrimestre,
              mod1Title: data.data.mod1Title || prev.mod1Title,
              mod1Start: data.data.mod1Start || prev.mod1Start,
              mod1End: data.data.mod1End || prev.mod1End,
              mod2Title: data.data.mod2Title || prev.mod2Title,
              mod2Start: data.data.mod2Start || prev.mod2Start,
              mod2End: data.data.mod2End || prev.mod2End,
            }));
          }
        })
        .catch(console.error);
    }
  }, [selectedTeacherId, academicYear]);

  const selectedTeacher = teachers.find(t => t.id === selectedTeacherId) || null;
  const currentSummary = selectedTeacherId ? contractSummaries[selectedTeacherId] : null;
  const isSigned = Boolean(currentSummary?.isSigned);
  const signedDate = currentSummary?.signedDate || null;

  const handleToggleSigned = async () => {
    if (!selectedTeacherId || togglingSign) return;
    const nextSigned = !isSigned;
    const nextSignedDate = nextSigned ? new Date().toISOString() : null;
    setTogglingSign(true);
    try {
      const res = await fetch('/api/contracts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teacherId: selectedTeacherId,
          academicYear,
          isSigned: nextSigned,
          signedDate: nextSignedDate,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setContractSummaries(prev => ({
          ...prev,
          [selectedTeacherId]: {
            teacherId: selectedTeacherId,
            isSigned: nextSigned,
            signedDate: nextSignedDate,
          },
        }));
        showToast(
          nextSigned ? 'Anexo I marcado como firmado.' : 'Anexo I regresado a pendiente.',
          'success'
        );
      } else {
        showToast(data.error || 'No se pudo actualizar el estado de firma.', 'error');
      }
    } catch {
      showToast('Error de red al actualizar firma.', 'error');
    } finally {
      setTogglingSign(false);
    }
  };

  const handleSaveConfig = async (applyToAll = false) => {
    if (!selectedTeacherId && !applyToAll) {
      showToast('Selecciona un docente primero.', 'warning');
      return;
    }
    setSavingConfig(true);
    try {
      const res = await fetch('/api/contracts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teacherId: selectedTeacherId,
          academicYear,
          applyToAll,
          ...contractConfig,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(
          applyToAll
            ? 'Fechas aplicadas a todos los contratos.'
            : 'Configuración guardada.',
          'success'
        );
      } else {
        showToast(data.error || 'No se pudo guardar.', 'error');
      }
    } catch {
      showToast('Error de conexión al guardar.', 'error');
    } finally {
      setSavingConfig(false);
    }
  };

  useEffect(() => {
    if (printMode) {
      const timer = setTimeout(() => {
        window.print();
        setPrintMode(null);
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [printMode]);

  const applyPeriodPreset = (preset: '1' | '2' | '3') => {
    if (preset === '1') {
      setContractConfig(prev => ({
        ...prev,
        cuatrimestre: '1ER CUATRIMESTRE (ENE-ABR)',
        mod1Start: '06, 07 Y 08 DE ENERO - ENTRE SEMANA\n10 DE ENERO - SÁBADOS\n11 DE ENERO - DOMINGOS',
        mod1End: '24, 25 Y 26 DE FEBRERO - ENTRE SEMANA\n28 DE FEBRERO - SÁBADOS\n01 DE MARZO - DOMINGOS',
        mod2Start: '03, 04 Y 05 DE MARZO - ENTRE SEMANA\n07 DE MARZO - SÁBADOS\n08 DE MARZO - DOMINGOS',
        mod2End: '21, 22 Y 23 DE ABRIL - ENTRE SEMANA\n25 DE ABRIL - SÁBADOS\n26 DE ABRIL - DOMINGOS',
      }));
    } else if (preset === '2') {
      setContractConfig(prev => ({
        ...prev,
        cuatrimestre: '2DO CUATRIMESTRE (MAY-AGO)',
        mod1Start: '05, 06 Y 07 DE MAYO - ENTRE SEMANA\n09 DE MAYO - SÁBADOS\n10 DE MAYO - DOMINGOS',
        mod1End: '23, 24 Y 25 DE JUNIO - ENTRE SEMANA\n27 DE JUNIO - SÁBADOS\n28 DE JUNIO - DOMINGOS',
        mod2Start: '30 DE JUNIO, 01 Y 02 DE JULIO - ENTRE SEMANA\n04 DE JULIO - SÁBADOS\n05 DE JULIO - DOMINGOS',
        mod2End: '18, 19 Y 20 DE AGOSTO - ENTRE SEMANA\n22 DE AGOSTO - SÁBADOS\n23 DE AGOSTO - DOMINGOS',
      }));
    } else {
      setContractConfig(prev => ({
        ...prev,
        cuatrimestre: '3ER CUATRIMESTRE (SEP-DIC)',
        mod1Start: '01, 02 Y 03 DE SEPTIEMBRE - ENTRE SEMANA\n05 DE SEPTIEMBRE - SÁBADOS\n06 DE SEPTIEMBRE - DOMINGOS',
        mod1End: '20, 21 Y 22 DE OCTUBRE - ENTRE SEMANA\n24 DE OCTUBRE - SÁBADOS\n25 DE OCTUBRE - DOMINGOS',
        mod2Start: '27, 28 Y 29 DE OCTUBRE - ENTRE SEMANA\n31 DE OCTUBRE - SÁBADOS\n01 DE NOVIEMBRE - DOMINGOS',
        mod2End: '15, 16 Y 17 DE DICIEMBRE - ENTRE SEMANA\n19 DE DICIEMBRE - SÁBADOS\n20 DE DICIEMBRE - DOMINGOS',
      }));
    }
  };

  const consolidateContractItems = (rawItems: any[]) => {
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
        .map(g => `${g.group?.career?.name || ''} ${g.group?.name || ''}`.trim())
        .filter(Boolean)
        .join(' / ');
      return {
        ...first,
        combinedGroupLabel:
          groupList.length > 1
            ? `${combinedGroups} (FUSIONADA)`
            : combinedGroups || 'GRUPO',
      };
    });
  };

  const renderModuleTable = (rawItems: any[]) => {
    const items = consolidateContractItems(rawItems);
    if (items.length === 0) {
      return (
        <table className="w-full border-collapse border border-[#1a1d24] text-xs mb-3">
          <tbody>
            <tr>
              <td className="border border-[#1a1d24] p-2.5 text-center text-[#6b7280] italic">
                Sin asignaturas asignadas para este módulo
              </td>
            </tr>
          </tbody>
        </table>
      );
    }

    return (
      <table className="w-full border-collapse border border-[#1a1d24] text-xs mb-3">
        <thead>
          <tr className="bg-[#f3f2ee] font-semibold uppercase text-[10px]">
            <th className="border border-[#1a1d24] p-2 text-left w-2/5">Asignatura</th>
            <th className="border border-[#1a1d24] p-2 text-left w-2/5">Horario y aula</th>
            <th className="border border-[#1a1d24] p-2 text-left w-1/5">Grupo</th>
          </tr>
        </thead>
        <tbody>
          {items.map((a, i) => {
            const subjectName = a.subject?.name || 'MATERIA';
            const dayText =
              a.scheduleDay != null && a.scheduleDay >= 0 && DAYS_OF_WEEK[a.scheduleDay]
                ? DAYS_OF_WEEK[a.scheduleDay]
                : 'SIN DÍA';
            const timeText =
              a.startTime && a.endTime
                ? `${dayText} DE ${a.startTime} - ${a.endTime}`
                : dayText;
            const classroomText = a.classroom ? ` (AULA: ${a.classroom})` : '';

            return (
              <tr key={i}>
                <td className="border border-[#1a1d24] p-2 font-medium uppercase">{subjectName}</td>
                <td className="border border-[#1a1d24] p-2 uppercase tabular-nums">
                  {timeText}
                  {classroomText}
                </td>
                <td className="border border-[#1a1d24] p-2 uppercase">{a.combinedGroupLabel}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  };

  const renderContractSheet = (teacher: any, isLast: boolean) => {
    const teacherAsgs = activeAssignments.filter(a => a.teacherId === teacher.id);
    const mod1 = teacherAsgs.filter(a => (a.modulo || 1) === 1);
    const mod2 = teacherAsgs.filter(a => a.modulo === 2);

    return (
      <div
        key={teacher.id}
        className="bg-white border border-[#cfccc4] rounded-[4px] p-8 sm:p-10 print:border-none print:p-0 text-[#1a1d24] mb-6"
        style={{ pageBreakAfter: isLast ? 'auto' : 'always' }}
      >
        {/* Membrete institucional */}
        <div className="border-b-2 border-[#061266] pb-4 mb-6 text-center">
          <p className="font-serif-doc text-base font-bold uppercase tracking-wider text-[#061266]">
            Universidad Aztlán · Playa del Carmen
          </p>
          <h2 className="font-serif-doc text-lg font-bold uppercase mt-1 tracking-wide">
            Anexo I — Asignación de Carga Académica
          </h2>
          <p className="text-xs font-semibold uppercase text-[#474c57] mt-1">
            {contractConfig.cuatrimestre} · Ciclo {academicYear}
          </p>
          <p className="text-sm font-bold uppercase mt-3 text-[#1a1d24]">
            Prof. {teacher.firstName} {teacher.lastName}
          </p>
        </div>

        {/* Módulo 1 */}
        <div className="mb-7">
          <h5 className="text-center font-bold text-xs uppercase mb-2.5 bg-[#f3f2ee] py-1 border border-[#1a1d24]">
            {contractConfig.mod1Title}
          </h5>
          {renderModuleTable(mod1)}
          <div className="grid grid-cols-2 gap-4 text-[11px] leading-snug whitespace-pre-wrap mt-2">
            <div>
              <p className="font-bold text-[#474c57] mb-0.5">FECHA DE INICIO</p>
              <p>{contractConfig.mod1Start}</p>
            </div>
            <div className="text-right">
              <p className="font-bold text-[#474c57] mb-0.5">FECHA DE TÉRMINO</p>
              <p>{contractConfig.mod1End}</p>
            </div>
          </div>
        </div>

        {/* Módulo 2 */}
        <div className="mb-10">
          <h5 className="text-center font-bold text-xs uppercase mb-2.5 bg-[#f3f2ee] py-1 border border-[#1a1d24]">
            {contractConfig.mod2Title}
          </h5>
          {renderModuleTable(mod2)}
          <div className="grid grid-cols-2 gap-4 text-[11px] leading-snug whitespace-pre-wrap mt-2">
            <div>
              <p className="font-bold text-[#474c57] mb-0.5">FECHA DE INICIO</p>
              <p>{contractConfig.mod2Start}</p>
            </div>
            <div className="text-right">
              <p className="font-bold text-[#474c57] mb-0.5">FECHA DE TÉRMINO</p>
              <p>{contractConfig.mod2End}</p>
            </div>
          </div>
        </div>

        {/* Firmas */}
        <div className="mt-16 print:mt-24 grid grid-cols-2 gap-8 px-6">
          <div className="text-center">
            <div className="border-b border-[#1a1d24] mb-1.5" />
            <p className="text-[10px] font-bold uppercase text-[#474c57]">Coordinación Académica</p>
          </div>
          <div className="text-center">
            <div className="border-b border-[#1a1d24] mb-1.5" />
            <p className="text-[10px] font-bold uppercase text-[#474c57]">Firma del Docente</p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1380px] mx-auto px-5 sm:px-7 py-5 print:p-0 print:max-w-none">
      <PageHeader
        section="Documentación"
        title="Contratos"
        subtitle="Anexo I de asignación académica y control de firmas por ciclo escolar."
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowConfigEditor(prev => !prev)}
            >
              {showConfigEditor ? <ChevronUp className="w-3.5 h-3.5" /> : <Settings2 className="w-3.5 h-3.5" />}
              Fechas y textos
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPrintMode('all')}
              disabled={teachersWithAssignments.length === 0 || printMode !== null}
            >
              <Files className="w-3.5 h-3.5" />
              Imprimir todos ({teachersWithAssignments.length})
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => setPrintMode('single')}
              disabled={!selectedTeacherId || printMode !== null}
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir actual
            </Button>
          </>
        }
      />

      {/* Vista dividida: Lista izquierda + Hoja A4 derecha */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 print:hidden">
        {/* Lista de docentes */}
        <aside className="lg:col-span-4 xl:col-span-3 bg-white border border-[#e2e0da] rounded-[6px] flex flex-col overflow-hidden self-start lg:sticky lg:top-16 max-h-[calc(100vh-110px)]">
          <div className="p-3 border-b border-[#e2e0da]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#8b909a] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTeacher}
                onChange={e => setSearchTeacher(e.target.value)}
                placeholder="Buscar docente…"
                className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-[#cfccc4] rounded-[4px] bg-[#faf9f6] focus:bg-white focus:outline-none focus:border-[#061266]"
              />
            </div>
          </div>

          <div className="overflow-y-auto divide-y divide-[#efede8]">
            {sidebarTeachers.length === 0 ? (
              <p className="p-4 text-xs text-[#6b7280] text-center">Sin docentes disponibles.</p>
            ) : (
              sidebarTeachers.map(t => {
                const count = activeAssignments.filter(a => a.teacherId === t.id).length;
                const signed = Boolean(contractSummaries[t.id]?.isSigned);
                const active = t.id === selectedTeacherId;

                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTeacherId(t.id)}
                    className={cn(
                      'w-full text-left px-3.5 py-2.5 transition-colors cursor-pointer relative',
                      active ? 'bg-[#f4f3ef]' : 'hover:bg-[#faf9f6]'
                    )}
                  >
                    {active && (
                      <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-[#061266]" />
                    )}
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-[#1a1d24] leading-snug">
                        {t.firstName} {t.lastName}
                      </p>
                      <span className="text-[11px] text-[#6b7280] tabular-nums shrink-0">
                        {count} mat.
                      </span>
                    </div>
                    <div className="mt-1">
                      {signed ? (
                        <Badge variant="success">Firmado</Badge>
                      ) : (
                        <Badge variant="warning">Pendiente</Badge>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Panel derecho: Estado de firma + Editor colapsable + Vista previa A4 */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-4">
          {/* Barra de control de firma */}
          {selectedTeacher && (
            <div className="bg-white border border-[#e2e0da] rounded-[6px] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-xs text-[#565b66]">Estado de firma ({academicYear}):</span>
                {isSigned ? (
                  <div className="flex items-center gap-2">
                    <Badge variant="success">Firmado</Badge>
                    {signedDate && (
                      <span className="text-xs text-[#6b7280] tabular-nums">
                        {new Date(signedDate).toLocaleDateString('es-MX', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    )}
                  </div>
                ) : (
                  <Badge variant="warning">Pendiente de firma</Badge>
                )}
              </div>
              <Button
                size="sm"
                variant={isSigned ? 'outline' : 'primary'}
                onClick={handleToggleSigned}
                isLoading={togglingSign}
              >
                <Check className="w-3.5 h-3.5" />
                {isSigned ? 'Marcar como pendiente' : 'Registrar como firmado'}
              </Button>
            </div>
          )}

          {/* Editor colapsable de fechas y textos */}
          {showConfigEditor && (
            <div className="bg-white border border-[#e2e0da] rounded-[6px] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#efede8]">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#474c57]">
                  Configuración de periodo y fechas ({academicYear})
                </h3>
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => applyPeriodPreset('1')}>
                    1.º Cuatri (Ene–Abr)
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => applyPeriodPreset('2')}>
                    2.º Cuatri (May–Ago)
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => applyPeriodPreset('3')}>
                    3.º Cuatri (Sep–Dic)
                  </Button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#474c57] mb-1">
                  Encabezado del cuatrimestre
                </label>
                <input
                  type="text"
                  value={contractConfig.cuatrimestre}
                  onChange={e => setContractConfig(p => ({ ...p, cuatrimestre: e.target.value }))}
                  className="w-full px-3 py-1.5 text-xs border border-[#cfccc4] rounded-[4px] uppercase"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="space-y-2">
                  <label className="block font-semibold text-[#474c57]">Módulo 1 — Fechas de inicio</label>
                  <textarea
                    rows={3}
                    value={contractConfig.mod1Start}
                    onChange={e => setContractConfig(p => ({ ...p, mod1Start: e.target.value }))}
                    className="w-full p-2 border border-[#cfccc4] rounded-[4px] font-mono text-[11px]"
                  />
                  <label className="block font-semibold text-[#474c57]">Módulo 1 — Fechas de término</label>
                  <textarea
                    rows={3}
                    value={contractConfig.mod1End}
                    onChange={e => setContractConfig(p => ({ ...p, mod1End: e.target.value }))}
                    className="w-full p-2 border border-[#cfccc4] rounded-[4px] font-mono text-[11px]"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block font-semibold text-[#474c57]">Módulo 2 — Fechas de inicio</label>
                  <textarea
                    rows={3}
                    value={contractConfig.mod2Start}
                    onChange={e => setContractConfig(p => ({ ...p, mod2Start: e.target.value }))}
                    className="w-full p-2 border border-[#cfccc4] rounded-[4px] font-mono text-[11px]"
                  />
                  <label className="block font-semibold text-[#474c57]">Módulo 2 — Fechas de término</label>
                  <textarea
                    rows={3}
                    value={contractConfig.mod2End}
                    onChange={e => setContractConfig(p => ({ ...p, mod2End: e.target.value }))}
                    className="w-full p-2 border border-[#cfccc4] rounded-[4px] font-mono text-[11px]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#efede8]">
                <Button size="sm" variant="outline" onClick={() => handleSaveConfig(false)} isLoading={savingConfig}>
                  Guardar solo este docente
                </Button>
                <Button size="sm" variant="primary" onClick={() => handleSaveConfig(true)} isLoading={savingConfig}>
                  Aplicar a todos los docentes
                </Button>
              </div>
            </div>
          )}

          {/* Vista previa A4 en pantalla */}
          {selectedTeacher ? (
            renderContractSheet(selectedTeacher, true)
          ) : (
            <div className="bg-white border border-[#e2e0da] rounded-[6px] p-10 text-center text-xs text-[#6b7280]">
              Selecciona un docente de la lista para visualizar su Anexo I.
            </div>
          )}
        </div>
      </div>

      {/* Contenedor exclusivo para impresión A4 */}
      <div className="hidden print:block">
        {printMode === 'all'
          ? teachersWithAssignments.map((t, i) =>
              renderContractSheet(t, i === teachersWithAssignments.length - 1)
            )
          : selectedTeacher
            ? renderContractSheet(selectedTeacher, true)
            : null}
      </div>
    </div>
  );
}
