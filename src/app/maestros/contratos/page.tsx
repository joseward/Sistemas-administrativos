'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui';
import { DAYS_OF_WEEK } from '@/lib/mockData';
import { FileText, Printer, Files, ArrowLeft, CheckCircle2, Clock } from 'lucide-react';
import { showToast } from '@/components/ui/ToastProvider';

export default function ContratosPage() {
  const [teachers, setTeachers] = useState<any[]>([]);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('');
  const [printMode, setPrintMode] = useState<'single' | 'all' | null>(null);
  const [academicYear, setAcademicYear] = useState<string>('2026-2027');
  const [savingConfig, setSavingConfig] = useState(false);
  const [isSigned, setIsSigned] = useState<boolean>(false);
  const [signedDate, setSignedDate] = useState<string | null>(null);
  const [togglingSign, setTogglingSign] = useState(false);

  // Textos por defecto
  const defaultCuatrimestre = '2DO CUATRIMESTRE (MAY-AGO)';
  const defaultMod1 = 'MÓDULO 1';
  const defaultMod2 = 'MÓDULO 2';

  const [contractConfig, setContractConfig] = useState({
    cuatrimestre: defaultCuatrimestre,
    mod1Title: defaultMod1,
    mod1Start: '05, 06 Y 07 DE MAYO - ENTRE SEMANA\n09 DE MAYO - SÁBADOS\n10 DE MAYO - DOMINGOS',
    mod1End: '23, 24 Y 25 DE JUNIO - ENTRE SEMANA\n27 DE JUNIO - SÁBADOS\n28 DE JUNIO - DOMINGOS',
    mod2Title: defaultMod2,
    mod2Start: '30 DE JUNIO, 01 Y 02 DE JULIO - ENTRE SEMANA\n04 DE JULIO - SÁBADOS\n05 DE JULIO - DOMINGOS',
    mod2End: '18, 19 Y 20 DE AGOSTO - ENTRE SEMANA\n22 DE AGOSTO - SÁBADOS\n23 DE AGOSTO - DOMINGOS'
  });

  const [assignments, setAssignments] = useState<any[]>([]);

  useEffect(() => {
    const loadData = () => {
      const ts = Date.now();
      const opts: RequestInit = { cache: 'no-store' };

      // 1. Cargar maestros
      fetch(`/api/teachers?t=${ts}`, opts)
        .then(res => res.json())
        .then(data => {
          if (data.success) {
            setTeachers(data.data);
          }
        })
        .catch(err => console.error("Error fetching teachers", err));

      // 2. Cargar asignaciones
      fetch(`/api/assignments?t=${ts}`, opts)
        .then(res => res.json())
        .then(data => {
          if (data.success) {
            setAssignments(data.data);
          }
        })
        .catch(err => console.error("Error fetching assignments", err));

      // 3. Cargar ciclo escolar activo
      fetch(`/api/academic-years?t=${ts}`, opts)
        .then(res => res.json())
        .then(data => {
          const list = Array.isArray(data) ? data : (data?.data || []);
          const active = list.find((y: any) => y.isActive) || list[0];
          if (active?.value) setAcademicYear(active.value);
        })
        .catch(err => console.error("Error fetching academic years", err));

      // 4. Cargar configuración global de contrato inicial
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
    window.addEventListener('catalog-updated', loadData);
    window.addEventListener('focus', loadData);
    return () => {
      window.removeEventListener('catalog-updated', loadData);
      window.removeEventListener('focus', loadData);
    };
  }, []);

  // Maestros con al menos una asignación
  const teachersWithAssignments = useMemo(() => {
    const activeTeacherIds = new Set(assignments.map(a => a.teacherId));
    return teachers.filter(t => activeTeacherIds.has(t.id));
  }, [teachers, assignments]);

  // Preseleccionar automáticamente el primer maestro disponible
  useEffect(() => {
    if (!selectedTeacherId && teachersWithAssignments.length > 0) {
      setSelectedTeacherId(teachersWithAssignments[0].id);
    }
  }, [teachersWithAssignments, selectedTeacherId]);

  // Cargar configuración de contrato desde la BD al seleccionar un docente específico
  useEffect(() => {
    if (selectedTeacherId && academicYear) {
      fetch(`/api/contracts?teacherId=${selectedTeacherId}&academicYear=${academicYear}&t=${Date.now()}`, {
        cache: 'no-store',
      })
        .then(res => res.json())
        .then(data => {
          if (data.success && data.data) {
            setIsSigned(Boolean(data.data.isSigned));
            setSignedDate(data.data.signedDate || null);
            setContractConfig(prev => ({
              cuatrimestre: data.data.cuatrimestre || prev.cuatrimestre,
              mod1Title: data.data.mod1Title || prev.mod1Title,
              mod1Start: data.data.mod1Start || prev.mod1Start,
              mod1End: data.data.mod1End || prev.mod1End,
              mod2Title: data.data.mod2Title || prev.mod2Title,
              mod2Start: data.data.mod2Start || prev.mod2Start,
              mod2End: data.data.mod2End || prev.mod2End,
            }));
          } else {
            setIsSigned(false);
            setSignedDate(null);
          }
        })
        .catch(console.error);
    } else {
      setIsSigned(false);
      setSignedDate(null);
    }
  }, [selectedTeacherId, academicYear]);

  const selectedTeacher = teachers.find(t => t.id === selectedTeacherId);

  const handleConfigChange = (field: string, value: string) => {
    setContractConfig(prev => ({ ...prev, [field]: value }));
  };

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
        setIsSigned(nextSigned);
        setSignedDate(nextSignedDate);
        showToast(
          nextSigned
            ? 'Contrato marcado como Firmado correctamente.'
            : 'Contrato regresado a Pendiente de firma.',
          'success'
        );
      } else {
        showToast(data.error || 'No se pudo actualizar el estado de firma.', 'error');
      }
    } catch {
      showToast('Error de red al actualizar estado de firma.', 'error');
    } finally {
      setTogglingSign(false);
    }
  };

  const handleSaveConfig = async (applyToAll: boolean = false) => {
    if (!selectedTeacherId && !applyToAll) {
      showToast('Seleccione un docente primero.', 'warning');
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
            ? 'Textos y fechas guardados y aplicados a todos los maestros correctamente.'
            : 'Configuración guardada para el docente actual.',
          'success'
        );
      } else {
        showToast('Error al guardar: ' + (data.error || 'Ocurrió un error'), 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Error de red al guardar la configuración.', 'error');
    } finally {
      setSavingConfig(false);
    }
  };

  useEffect(() => {
    if (printMode) {
      const timer = setTimeout(() => {
        window.print();
        setPrintMode(null);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [printMode]);

  //Helper para consolidar clases fusionadas en una sola fila de contrato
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
            ? `${combinedGroups} (CLASE FUSIONADA)`
            : combinedGroups || 'GRUPO DESCONOCIDO',
      };
    });
  };

  // Plantillas rápidas de fechas por cuatrimestre (Automatización en 1 clic)
  const applyPeriodPreset = (preset: '1' | '2' | '3') => {
    if (preset === '1') {
      setContractConfig(prev => ({
        ...prev,
        cuatrimestre: '1ER CUATRIMESTRE (ENE-ABR)',
        mod1Start:
          '06, 07 Y 08 DE ENERO - ENTRE SEMANA\n10 DE ENERO - SÁBADOS\n11 DE ENERO - DOMINGOS',
        mod1End:
          '24, 25 Y 26 DE FEBRERO - ENTRE SEMANA\n28 DE FEBRERO - SÁBADOS\n01 DE MARZO - DOMINGOS',
        mod2Start:
          '03, 04 Y 05 DE MARZO - ENTRE SEMANA\n07 DE MARZO - SÁBADOS\n08 DE MARZO - DOMINGOS',
        mod2End:
          '21, 22 Y 23 DE ABRIL - ENTRE SEMANA\n25 DE ABRIL - SÁBADOS\n26 DE ABRIL - DOMINGOS',
      }));
    } else if (preset === '2') {
      setContractConfig(prev => ({
        ...prev,
        cuatrimestre: '2DO CUATRIMESTRE (MAY-AGO)',
        mod1Start:
          '05, 06 Y 07 DE MAYO - ENTRE SEMANA\n09 DE MAYO - SÁBADOS\n10 DE MAYO - DOMINGOS',
        mod1End:
          '23, 24 Y 25 DE JUNIO - ENTRE SEMANA\n27 DE JUNIO - SÁBADOS\n28 DE JUNIO - DOMINGOS',
        mod2Start:
          '30 DE JUNIO, 01 Y 02 DE JULIO - ENTRE SEMANA\n04 DE JULIO - SÁBADOS\n05 DE JULIO - DOMINGOS',
        mod2End:
          '18, 19 Y 20 DE AGOSTO - ENTRE SEMANA\n22 DE AGOSTO - SÁBADOS\n23 DE AGOSTO - DOMINGOS',
      }));
    } else {
      setContractConfig(prev => ({
        ...prev,
        cuatrimestre: '3ER CUATRIMESTRE (SEP-DIC)',
        mod1Start:
          '01, 02 Y 03 DE SEPTIEMBRE - ENTRE SEMANA\n05 DE SEPTIEMBRE - SÁBADOS\n06 DE SEPTIEMBRE - DOMINGOS',
        mod1End:
          '20, 21 Y 22 DE OCTUBRE - ENTRE SEMANA\n24 DE OCTUBRE - SÁBADOS\n25 DE OCTUBRE - DOMINGOS',
        mod2Start:
          '27, 28 Y 29 DE OCTUBRE - ENTRE SEMANA\n31 DE OCTUBRE - SÁBADOS\n01 DE NOVIEMBRE - DOMINGOS',
        mod2End:
          '15, 16 Y 17 DE DICIEMBRE - ENTRE SEMANA\n19 DE DICIEMBRE - SÁBADOS\n20 DE DICIEMBRE - DOMINGOS',
      }));
    }
  };

  // Helper para renderizar la tabla de materias de un módulo con alineación perfecta por fila
  const renderModuleTable = (rawItems: any[]) => {
    const items = consolidateContractItems(rawItems);
    if (items.length === 0) {
      return (
        <table className="w-full border-collapse border border-gray-800 text-xs mb-4">
          <tbody>
            <tr>
              <td className="border border-gray-800 p-3 text-center text-gray-500 italic">
                Sin materias asignadas para este módulo
              </td>
            </tr>
          </tbody>
        </table>
      );
    }

    return (
      <table className="w-full border-collapse border border-gray-800 text-xs mb-4">
        <thead>
          <tr className="bg-gray-100 font-bold uppercase text-[11px]">
            <th className="border border-gray-800 p-2 text-left w-2/5">Asignatura</th>
            <th className="border border-gray-800 p-2 text-left w-2/5">Horario</th>
            <th className="border border-gray-800 p-2 text-left w-1/5">Grupo</th>
          </tr>
        </thead>
        <tbody>
          {items.map((a, i) => {
            const subjectName = a.subject?.name || 'MATERIA SIN NOMBRE';
            const dayText = (a.scheduleDay != null && a.scheduleDay >= 0 && DAYS_OF_WEEK[a.scheduleDay])
              ? DAYS_OF_WEEK[a.scheduleDay]
              : 'SIN DÍA';
            const timeText = (a.startTime && a.endTime)
              ? `${dayText} DE ${a.startTime} - ${a.endTime}`
              : (dayText !== 'SIN DÍA' ? `${dayText} (HORARIO PENDIENTE)` : 'HORARIO POR DEFINIR');
            const classroomText = a.classroom ? ` (AULA: ${a.classroom})` : '';

            return (
              <tr key={i} className="hover:bg-gray-50/50">
                <td className="border border-gray-800 p-2 align-middle font-medium uppercase">{subjectName}</td>
                <td className="border border-gray-800 p-2 align-middle uppercase">{timeText}{classroomText}</td>
                <td className="border border-gray-800 p-2 align-middle uppercase">{a.combinedGroupLabel}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  };

  // Helper para renderizar el Anexo I completo de un docente
  const renderContract = (teacher: any, isLast: boolean) => {
    const teacherAssignments = assignments.filter(a => a.teacherId === teacher.id);
    const mod1 = teacherAssignments.filter(a => a.modulo === 1);
    const mod2 = teacherAssignments.filter(a => a.modulo === 2);

    return (
      <div 
        key={teacher.id} 
        className="bg-white rounded-lg shadow-lg p-10 print:shadow-none print:p-0 font-sans text-gray-900 mb-8 border border-gray-200 print:border-none"
        style={{ pageBreakAfter: isLast ? 'auto' : 'always' }}
      >
        {/* Cabecera Central */}
        <div className="text-center mb-8">
          <h2 className="text-xl font-bold uppercase tracking-wide">Anexo I: ASIGNACIÓN</h2>
          <h3 className="text-lg font-bold uppercase mt-1 text-gray-800">{contractConfig.cuatrimestre}</h3>
          <h4 className="text-lg font-semibold uppercase mt-3 text-blue-900">{teacher.firstName} {teacher.lastName}</h4>
        </div>

        {/* PRIMER MÓDULO */}
        <div className="mb-8">
          <h5 className="text-center font-bold text-sm uppercase mb-3 bg-gray-50 py-1 border border-gray-300">
            {contractConfig.mod1Title}
          </h5>
          
          {renderModuleTable(mod1)}

          <div className="grid grid-cols-2 gap-4 text-[11px] font-medium leading-tight whitespace-pre-wrap mt-2">
            <div>
              <p className="font-bold mb-1 text-gray-700">FECHA DE INICIO</p>
              <p className="text-gray-800">{contractConfig.mod1Start}</p>
            </div>
            <div className="text-right">
              <p className="font-bold mb-1 text-gray-700">FECHA DE TÉRMINO:</p>
              <p className="text-gray-800">{contractConfig.mod1End}</p>
            </div>
          </div>
        </div>

        {/* SEGUNDO MÓDULO */}
        <div className="mb-12">
          <h5 className="text-center font-bold text-sm uppercase mb-3 bg-gray-50 py-1 border border-gray-300">
            {contractConfig.mod2Title}
          </h5>
          
          {renderModuleTable(mod2)}

          <div className="grid grid-cols-2 gap-4 text-[11px] font-medium leading-tight whitespace-pre-wrap mt-2">
            <div>
              <p className="font-bold mb-1 text-gray-700">FECHA DE INICIO</p>
              <p className="text-gray-800">{contractConfig.mod2Start}</p>
            </div>
            <div className="text-right">
              <p className="font-bold mb-1 text-gray-700">FECHA DE TÉRMINO:</p>
              <p className="text-gray-800">{contractConfig.mod2End}</p>
            </div>
          </div>
        </div>

        {/* FIRMAS */}
        <div className="mt-16 print:mt-28">
          <div className="flex justify-between px-12">
            <div className="text-center">
              <div className="w-64 border-b border-black mb-2 mx-auto"></div>
              <p className="text-[10px] font-bold text-gray-600 uppercase">COORDINACIÓN ACADÉMICA</p>
            </div>
            <div className="text-center">
              <div className="w-64 border-b border-black mb-2 mx-auto"></div>
              <p className="text-[10px] font-bold text-gray-600 uppercase">DOCENTE</p>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-transparent p-6 print:bg-white print:p-0">
      <div className="max-w-5xl mx-auto">
        {/* Controles (No visibles al imprimir) */}
        <div className="print:hidden">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-800 font-medium mb-6 transition-colors group"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            Regresar al inicio
          </Link>

          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold text-[#061266] flex items-center gap-3">
                <FileText className="w-8 h-8 text-[#061266]" />
                Contratos y Asignaciones
              </h1>
              <p className="text-gray-600 mt-1.5">
                Genera el Anexo I de Asignación por docente para el cuatrimestre y lleva el control de firmas.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 mb-8 border border-gray-200 space-y-4">
            <div className="flex flex-wrap items-end gap-4">
              <div className="flex-1 min-w-[240px]">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Seleccionar Docente (Sincronizado con 1. Maestros)</label>
                <select
                  value={selectedTeacherId}
                  onChange={(e) => setSelectedTeacherId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent font-medium"
                >
                  <option value="">-- Elija un docente --</option>
                  {teachers.map((t) => {
                    const count = assignments.filter(a => a.teacherId === t.id && !a.isAvailable).length;
                    return (
                      <option key={t.id} value={t.id}>
                        {t.firstName} {t.lastName} ({count} {count === 1 ? 'materia asignada' : 'materias asignadas'})
                      </option>
                    );
                  })}
                </select>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Button
                  onClick={() => setPrintMode('single')}
                  disabled={!selectedTeacherId || printMode !== null}
                  className="flex items-center gap-2 h-[42px] bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                >
                  <Printer className="w-4 h-4" />
                  Imprimir Actual
                </Button>
                <Button
                  onClick={() => setPrintMode('all')}
                  disabled={teachersWithAssignments.length === 0 || printMode !== null}
                  variant="outline"
                  className="flex items-center gap-2 h-[42px] border-blue-600 text-blue-700 hover:bg-blue-50 font-semibold"
                >
                  <Files className="w-4 h-4" />
                  Imprimir Todos ({teachersWithAssignments.length})
                </Button>
              </div>
            </div>

            {/* Control de Estado de Firma */}
            {selectedTeacherId && (
              <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-bold uppercase text-gray-500">Estado de Firma ({academicYear}):</span>
                  {isSigned ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-200">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Firmado
                      {signedDate && (
                        <span className="font-normal text-emerald-700">
                          · {new Date(signedDate).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </span>
                      )}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold border border-amber-200">
                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                      Pendiente de firma
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleToggleSigned}
                  disabled={togglingSign}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                    isSigned
                      ? 'bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                  }`}
                >
                  {togglingSign
                    ? 'Guardando...'
                    : isSigned
                      ? 'Marcar como Pendiente'
                      : 'Marcar Anexo I como Firmado'}
                </button>
              </div>
            )}

            {/* Controles Dinámicos del Contrato */}
            <div className="mt-6 pt-6 border-t border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-lg font-bold text-gray-800">Configuración de Fechas y Textos del Documento</h2>
                  <p className="text-xs text-gray-500">Los textos se aplican al Anexo I del docente seleccionado o a todos los maestros al dar clic en Aplicar a Todos.</p>
                </div>
                <div className="text-xs font-semibold px-3 py-1 bg-blue-50 text-blue-700 rounded-full border border-blue-200">
                  Ciclo Escolar: {academicYear}
                </div>
              </div>
            
              <div className="mb-6">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <label className="block text-sm font-semibold text-gray-700">Título del Cuatrimestre</label>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs text-gray-500 font-medium">Autocompletar periodo:</span>
                    <button
                      type="button"
                      onClick={() => applyPeriodPreset('1')}
                      className="px-2.5 py-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold cursor-pointer"
                    >
                      1° Ene-Abr
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPeriodPreset('2')}
                      className="px-2.5 py-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold cursor-pointer"
                    >
                      2° May-Ago
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPeriodPreset('3')}
                      className="px-2.5 py-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold cursor-pointer"
                    >
                      3° Sep-Dic
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={contractConfig.cuatrimestre}
                  onChange={(e) => handleConfigChange('cuatrimestre', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 uppercase font-semibold text-gray-800"
                />
              </div>
              
              <div className="grid grid-cols-2 gap-6 mb-4">
                {/* Módulo 1 */}
                <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Título Módulo 1</label>
                  <input
                    type="text"
                    value={contractConfig.mod1Title}
                    onChange={(e) => handleConfigChange('mod1Title', e.target.value)}
                    className="w-full px-2 py-1.5 mb-3 border border-gray-300 rounded uppercase text-sm font-medium"
                  />
                  
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Inicio Módulo 1</label>
                  <textarea
                    value={contractConfig.mod1Start}
                    onChange={(e) => handleConfigChange('mod1Start', e.target.value)}
                    className="w-full px-2 py-1.5 mb-3 border border-gray-300 rounded uppercase text-xs h-20 resize-none font-sans"
                  />
                  
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Término Módulo 1</label>
                  <textarea
                    value={contractConfig.mod1End}
                    onChange={(e) => handleConfigChange('mod1End', e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded uppercase text-xs h-20 resize-none font-sans"
                  />
                </div>

                {/* Módulo 2 */}
                <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Título Módulo 2</label>
                  <input
                    type="text"
                    value={contractConfig.mod2Title}
                    onChange={(e) => handleConfigChange('mod2Title', e.target.value)}
                    className="w-full px-2 py-1.5 mb-3 border border-gray-300 rounded uppercase text-sm font-medium"
                  />
                  
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Inicio Módulo 2</label>
                  <textarea
                    value={contractConfig.mod2Start}
                    onChange={(e) => handleConfigChange('mod2Start', e.target.value)}
                    className="w-full px-2 py-1.5 mb-3 border border-gray-300 rounded uppercase text-xs h-20 resize-none font-sans"
                  />
                  
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Término Módulo 2</label>
                  <textarea
                    value={contractConfig.mod2End}
                    onChange={(e) => handleConfigChange('mod2End', e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-300 rounded uppercase text-xs h-20 resize-none font-sans"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-gray-100">
                <Button
                  variant="outline"
                  disabled={!selectedTeacherId || savingConfig}
                  onClick={() => handleSaveConfig(false)}
                  className="text-blue-700 border-blue-300 hover:bg-blue-50 font-medium"
                >
                  {savingConfig ? 'Guardando...' : 'Guardar Configuración'}
                </Button>
                <Button
                  disabled={savingConfig}
                  onClick={() => handleSaveConfig(true)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                >
                  {savingConfig ? 'Guardando...' : 'Aplicar a Todos los Maestros'}
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* DOCUMENTO IMPRIMIBLE (Anexo I: ASIGNACIÓN) */}
        {/* ============================================================== */}
        
        {/* Vista cuando estamos imprimiendo TODOS */}
        {(printMode === 'all') && teachersWithAssignments.length > 0 && (
          <div className="mt-8">
            {teachersWithAssignments.map((t, index) => renderContract(t, index === teachersWithAssignments.length - 1))}
          </div>
        )}

        {/* Vista cuando NO estamos imprimiendo todos (Preview de uno solo, o imprimiendo uno solo) */}
        {printMode !== 'all' && selectedTeacher && (
          <div className="mt-8">
            {renderContract(selectedTeacher, true)}
          </div>
        )}

        {printMode !== 'all' && !selectedTeacher && (
          <div className="bg-white rounded-lg shadow-sm p-12 text-center border border-gray-200 border-dashed print:hidden">
            <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <h3 className="text-lg font-semibold text-gray-700">Ningún docente seleccionado</h3>
            <p className="text-gray-500 mt-2">
              {teachersWithAssignments.length === 0 
                ? 'No hay docentes con materias asignadas actualmente. Asigna materias a los docentes en la sección de Horarios para generar sus contratos.'
                : 'Seleccione un docente de la lista superior para visualizar e imprimir su anexo de asignación (contrato).'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
