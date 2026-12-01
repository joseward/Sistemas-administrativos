'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Clock,
  FolderOpen,
  CheckCircle2,
  ArrowRight,
  Layers,
  RefreshCw,
} from 'lucide-react';

export function DashboardMetrics() {
  const [templates, setTemplates] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [availability, setAvailability] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [docStats, setDocStats] = useState({ missingDocsCount: 0, completeDocsCount: 0 });
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>('');

  const fetchMetrics = useCallback(async (isInitial = false) => {
    if (!isInitial) setIsRefreshing(true);
    const ts = Date.now();
    const fetchOpts: RequestInit = { cache: 'no-store' };

    try {
      const [tplData, assignData, availData, teacherData, docData] = await Promise.all([
        fetch(`/api/templates?t=${ts}`, fetchOpts).then(res => res.json()).catch(() => []),
        fetch(`/api/assignments?t=${ts}`, fetchOpts).then(res => res.json()).catch(() => ({})),
        fetch(`/api/availability?t=${ts}`, fetchOpts).then(res => res.json()).catch(() => ({})),
        fetch(`/api/teachers?t=${ts}`, fetchOpts).then(res => res.json()).catch(() => ({})),
        fetch(`/api/documents/stats?t=${ts}`, fetchOpts).then(res => res.json()).catch(() => ({})),
      ]);

      if (Array.isArray(tplData)) {
        setTemplates(tplData);
      } else if (Array.isArray(tplData?.data)) {
        setTemplates(tplData.data);
      }

      if (assignData?.success && Array.isArray(assignData.data)) {
        setAssignments(assignData.data);
      } else if (Array.isArray(assignData)) {
        setAssignments(assignData);
      }

      if (availData?.success && Array.isArray(availData.data)) {
        setAvailability(availData.data);
      } else if (Array.isArray(availData)) {
        setAvailability(availData);
      }

      if (teacherData?.success && Array.isArray(teacherData.data)) {
        setTeachers(teacherData.data);
      } else if (Array.isArray(teacherData)) {
        setTeachers(teacherData);
      }

      if (docData?.success && docData.data) {
        setDocStats(docData.data);
      }

      const now = new Date();
      setLastUpdated(
        now.toLocaleTimeString('es-MX', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    } catch (err) {
      console.error('Error fetching dashboard metrics', err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchMetrics(true);

    // Monitorización automática en tiempo real cada 15 segundos mientras la pestaña esté visible
    const intervalId = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchMetrics(false);
      }
    }, 15000);

    // Refresco inmediato al volver a la pestaña o ventana (por ejemplo al regresar desde Grupos o Horarios)
    const handleVisibilityOrFocus = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        fetchMetrics(false);
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [fetchMetrics]);

  if (loading) {
    return (
      <div className="space-y-3 mb-4">
        <div className="h-16 animate-pulse bg-gray-100 rounded-xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-24 animate-pulse bg-gray-100 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  // 1. Deduplicar plantillas por (groupId, modulo) conservando la que tiene más materias
  const dedupedTemplatesMap = new Map<string, any>();
  templates.forEach(tpl => {
    const key = `${tpl.groupId}_M${tpl.modulo || 1}`;
    const existing = dedupedTemplatesMap.get(key);
    const currentLen = Array.isArray(tpl.subjectIds) ? tpl.subjectIds.length : 0;
    const existingLen = Array.isArray(existing?.subjectIds) ? existing.subjectIds.length : 0;
    if (!existing || currentLen > existingLen) {
      dedupedTemplatesMap.set(key, tpl);
    }
  });
  const uniqueTemplates = Array.from(dedupedTemplatesMap.values());

  // Asignaciones válidas con maestro real (excluye registros de disponibilidad o vacíos)
  const validAssignments = assignments.filter(
    a =>
      Boolean(a.teacherId) &&
      a.teacherId !== 'mock-t-unassigned' &&
      !a.isAvailable &&
      Boolean(a.groupId) &&
      Boolean(a.subjectId)
  );

  // Calcular avance real combinando plantillas deduplicadas + asignaciones reales en BD
  let incompleteTemplates = 0;
  let completeTemplates = 0;
  const countedSlots = new Set<string>();
  let totalTemplateSubjects = 0;
  let assignedTemplateSubjects = 0;

  uniqueTemplates.forEach(tpl => {
    const subjectIds: string[] = Array.isArray(tpl.subjectIds) ? tpl.subjectIds : [];
    if (subjectIds.length === 0) return;

    let missingInTemplate = 0;
    subjectIds.forEach(subjectId => {
      const slotKey = `${tpl.groupId}__${subjectId}`;
      if (countedSlots.has(slotKey)) return;
      countedSlots.add(slotKey);

      totalTemplateSubjects++;
      const isAssigned = validAssignments.some(
        a =>
          a.groupId === tpl.groupId &&
          a.subjectId === subjectId &&
          (a.modulo === tpl.modulo || a.modulo == null || !uniqueTemplates.some(other => other.groupId === tpl.groupId && other.modulo === a.modulo && (other.subjectIds || []).includes(subjectId)))
      );

      if (isAssigned) {
        assignedTemplateSubjects++;
      } else {
        missingInTemplate++;
      }
    });

    if (missingInTemplate > 0) {
      incompleteTemplates++;
    } else {
      completeTemplates++;
    }
  });

  // Incluir asignaciones reales que existen en BD pero cuya materia no estaba en la plantilla inicial
  validAssignments.forEach(a => {
    const slotKey = `${a.groupId}__${a.subjectId}`;
    if (!countedSlots.has(slotKey)) {
      countedSlots.add(slotKey);
      totalTemplateSubjects++;
      assignedTemplateSubjects++;
    }
  });

  const unassignedSubjectsCount = Math.max(0, totalTemplateSubjects - assignedTemplateSubjects);
  const progressPercent =
    totalTemplateSubjects > 0
      ? Math.round((assignedTemplateSubjects / totalTemplateSubjects) * 100)
      : 0;

  // 2. Maestros activos/pendientes (no inactivos) sin disponibilidad — mismo criterio que /maestros?filter=missing_availability
  const activeTeachers = teachers.filter(t => t.contractStatus !== 'inactive');
  let missingAvailabilityCount = 0;

  activeTeachers.forEach(t => {
    const hasAvailability = availability.some(
      a => a.teacherId === t.id && a.isAvailable !== false
    );
    if (!hasAvailability) {
      missingAvailabilityCount++;
    }
  });

  return (
    <div className="space-y-3 mb-4">
      {/* Barra de Progreso General del Ciclo (Compacta y en Tiempo Real) */}
      <div className="bg-white rounded-xl px-4 py-3 shadow-sm border border-gray-200/80 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 flex-1 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#061266] text-white flex items-center justify-center shrink-0 shadow-xs">
            <Layers className="w-5 h-5 text-[#fdb515]" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <span className="text-xs sm:text-sm font-extrabold text-[#061266] uppercase tracking-wide">
                  Avance de Planeación Académica
                </span>
                <span className="text-xs text-gray-500 font-medium">
                  ({assignedTemplateSubjects} de {totalTemplateSubjects} materias con maestro asignado)
                </span>
                <span
                  className="inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full"
                  title="Monitorización automática cada 15 segundos y al volver a la pestaña"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  En vivo{lastUpdated ? ` · ${lastUpdated}` : ''}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-sm font-black text-[#061266]">{progressPercent}%</span>
                <button
                  type="button"
                  onClick={() => fetchMetrics(false)}
                  disabled={isRefreshing}
                  className="p-1 rounded-lg text-gray-400 hover:text-[#061266] hover:bg-gray-100 transition-colors cursor-pointer"
                  title="Actualizar métricas ahora"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-blue-600' : ''}`} />
                </button>
              </div>
            </div>
            <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden border border-gray-200/60">
              <div
                className={`h-full transition-all duration-500 rounded-full ${
                  progressPercent === 100
                    ? 'bg-emerald-500'
                    : progressPercent >= 60
                      ? 'bg-blue-600'
                      : progressPercent > 0
                        ? 'bg-amber-500'
                        : 'bg-gray-300'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {unassignedSubjectsCount > 0 ? (
          <Link
            href="/horarios?view=matrix&status=pending"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#061266] hover:bg-blue-900 text-white text-xs font-bold transition-colors shadow-xs whitespace-nowrap shrink-0"
          >
            <span>Asignar {unassignedSubjectsCount} pendientes</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#fdb515]" />
          </Link>
        ) : totalTemplateSubjects > 0 ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold whitespace-nowrap shrink-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Planeación 100% cubierta
          </span>
        ) : (
          <Link
            href="/grupos"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0"
          >
            <span>Crear primera plantilla</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>

      {/* Tarjetas del Semáforo (Compactas para encajar toda la pantalla al inicio) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Tarjeta Roja: Faltan Asignaciones */}
        <Link
          href="/horarios?view=matrix&status=pending"
          className="bg-red-50 hover:bg-red-100/80 transition-all rounded-xl px-4 py-3 border-l-4 border-red-500 shadow-xs flex flex-col justify-between cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold text-red-700 uppercase tracking-wide group-hover:text-red-900 transition-colors">
              Materias sin Maestro
            </p>
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <h3 className="text-2xl font-black text-red-900 leading-none">{unassignedSubjectsCount}</h3>
            <p className="text-red-800 text-[11px] truncate">
              En {incompleteTemplates} plantilla{incompleteTemplates !== 1 ? 's' : ''} por completar
            </p>
          </div>
          <span className="text-[11px] font-bold text-red-700 mt-2 inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
            Ir a Horarios <ArrowRight className="w-3 h-3" />
          </span>
        </Link>

        {/* Tarjeta Amarilla: Faltan Horarios de Maestros */}
        <Link
          href="/maestros?filter=missing_availability"
          className="bg-amber-50 hover:bg-amber-100/80 transition-all rounded-xl px-4 py-3 border-l-4 border-amber-500 shadow-xs flex flex-col justify-between cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold text-amber-700 uppercase tracking-wide group-hover:text-amber-900 transition-colors">
              Sin Disponibilidad
            </p>
            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <h3 className="text-2xl font-black text-amber-900 leading-none">{missingAvailabilityCount}</h3>
            <p className="text-amber-800 text-[11px] truncate">
              Docentes pendientes de horario
            </p>
          </div>
          <span className="text-[11px] font-bold text-amber-700 mt-2 inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
            Ver docentes y recordar <ArrowRight className="w-3 h-3" />
          </span>
        </Link>

        {/* Tarjeta Naranja: Faltan Documentos */}
        <Link
          href="/documentos?filter=incomplete"
          className="bg-orange-50 hover:bg-orange-100/80 transition-all rounded-xl px-4 py-3 border-l-4 border-orange-500 shadow-xs flex flex-col justify-between cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold text-orange-700 uppercase tracking-wide group-hover:text-orange-900 transition-colors">
              Expedientes Incompletos
            </p>
            <FolderOpen className="w-4 h-4 text-orange-500 shrink-0" />
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <h3 className="text-2xl font-black text-orange-900 leading-none">{docStats.missingDocsCount}</h3>
            <p className="text-orange-800 text-[11px] truncate">
              Docentes con docs faltantes
            </p>
          </div>
          <span className="text-[11px] font-bold text-orange-700 mt-2 inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
            Revisar expedientes <ArrowRight className="w-3 h-3" />
          </span>
        </Link>

        {/* Tarjeta Verde: Todo en Orden */}
        <Link
          href="/horarios?view=matrix&status=assigned"
          className="bg-emerald-50 hover:bg-emerald-100/80 transition-all rounded-xl px-4 py-3 border-l-4 border-emerald-500 shadow-xs flex flex-col justify-between cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-wide group-hover:text-emerald-900 transition-colors">
              Plantillas al 100%
            </p>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <h3 className="text-2xl font-black text-emerald-900 leading-none">{completeTemplates}</h3>
            <p className="text-emerald-800 text-[11px] truncate">
              {assignedTemplateSubjects} materias asignadas
            </p>
          </div>
          <span className="text-[11px] font-bold text-emerald-700 mt-2 inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
            Ver clases cubiertas <ArrowRight className="w-3 h-3" />
          </span>
        </Link>
      </div>
    </div>
  );
}
