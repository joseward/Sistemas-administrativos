'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/layout/PageHeader';
import { ArrowRight, RefreshCw } from 'lucide-react';

interface DashboardSummary {
  totals: {
    activeTeachers: number;
    totalGroups: number;
    totalSubjects: number;
    assignedSubjects: number;
    coveragePercent: number;
  };
  pending: {
    unassignedSubjects: number;
    missingAvailability: number;
    incompleteDocsTeachers: number;
    rejectedDocs: number;
    pendingSignatures: number;
    draftSchedules: number;
  };
  careerProgress: Array<{
    careerId: string;
    careerName: string;
    groupsCount: number;
    totalSubjects: number;
    coveredSubjects: number;
    percent: number;
  }>;
  recentActivity: Array<{
    id: string;
    actor: string;
    action: string;
    target: string;
    timestamp: string;
    href: string;
  }>;
}

function formatRelativeTime(iso: string): string {
  try {
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'hace un momento';
    if (mins < 60) return `hace ${mins} min`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `hace ${hours} h`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `hace ${days} d`;
    return new Date(iso).toLocaleDateString('es-MX', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export default function Home() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadSummary = useCallback(async (isInitial = false) => {
    if (!isInitial) setRefreshing(true);
    try {
      const res = await fetch(`/api/dashboard/summary?t=${Date.now()}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.success && data.data) {
        setSummary(data.data);
      }
    } catch (err) {
      console.error('Error loading dashboard summary:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadSummary(true);
    const intervalId = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        loadSummary(false);
      }
    }, 20000);
    const onFocus = () => loadSummary(false);
    window.addEventListener('focus', onFocus);
    window.addEventListener('catalog-updated', onFocus);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('catalog-updated', onFocus);
    };
  }, [loadSummary]);

  const pendingRows = summary
    ? [
        {
          label: 'Materias sin docente asignado',
          count: summary.pending.unassignedSubjects,
          actionLabel: 'Asignar',
          href: '/horarios?view=matrix&status=pending',
          severity: summary.pending.unassignedSubjects > 0 ? 'danger' : 'ok',
        },
        {
          label: 'Docentes sin disponibilidad registrada',
          count: summary.pending.missingAvailability,
          actionLabel: 'Ver docentes',
          href: '/maestros?filter=missing_availability',
          severity: summary.pending.missingAvailability > 0 ? 'warning' : 'ok',
        },
        {
          label: 'Expedientes incompletos',
          detail:
            summary.pending.rejectedDocs > 0
              ? `${summary.pending.rejectedDocs} documento${summary.pending.rejectedDocs === 1 ? '' : 's'} con corrección`
              : undefined,
          count: summary.pending.incompleteDocsTeachers,
          actionLabel: 'Revisar',
          href: '/documentos?filter=incomplete',
          severity:
            summary.pending.incompleteDocsTeachers > 0 || summary.pending.rejectedDocs > 0
              ? 'warning'
              : 'ok',
        },
        {
          label: 'Horarios en borrador sin enviar',
          count: summary.pending.draftSchedules,
          actionLabel: 'Validar',
          href: '/horarios',
          severity: summary.pending.draftSchedules > 0 ? 'warning' : 'ok',
        },
        {
          label: 'Contratos (Anexo I) pendientes de firma',
          count: summary.pending.pendingSignatures,
          actionLabel: 'Ver contratos',
          href: '/maestros/contratos',
          severity: summary.pending.pendingSignatures > 0 ? 'info' : 'ok',
        },
      ]
    : [];

  return (
    <div className="max-w-[1380px] mx-auto px-5 sm:px-7 py-5">
      <PageHeader
        title="Resumen de planeación"
        subtitle="Pendientes de coordinación académica, cobertura por carrera y movimientos recientes."
        actions={
          <button
            type="button"
            onClick={() => loadSummary(false)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] border border-[#cfccc4] bg-white hover:bg-[#f6f5f2] text-xs font-medium text-[#1a1d24] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#565b66] ${refreshing ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        }
      />

      {loading && !summary ? (
        <div className="space-y-4">
          <div className="h-16 bg-[#efede8] rounded-[5px] animate-pulse" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 h-64 bg-[#efede8] rounded-[5px] animate-pulse" />
            <div className="lg:col-span-7 h-64 bg-[#efede8] rounded-[5px] animate-pulse" />
          </div>
        </div>
      ) : summary ? (
        <div className="space-y-5">
          {/* Franja de cifras institucionales */}
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#e2e0da] rounded-[6px] divide-y lg:divide-y-0 lg:divide-x divide-[#e2e0da]">
            <div className="px-4 py-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6b7280]">
                Cobertura de carga académica
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-semibold text-[#061266] tabular-nums">
                  {summary.totals.coveragePercent}%
                </span>
                <span className="text-xs text-[#6b7280] tabular-nums">
                  {summary.totals.assignedSubjects} / {summary.totals.totalSubjects} materias
                </span>
              </div>
              <div className="w-full h-1.5 bg-[#efede8] rounded-full overflow-hidden mt-2">
                <div
                  className="h-full bg-[#061266] transition-all duration-300"
                  style={{ width: `${summary.totals.coveragePercent}%` }}
                />
              </div>
            </div>

            <div className="px-4 py-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6b7280]">
                Plantilla docente activa
              </p>
              <p className="text-2xl font-semibold text-[#1a1d24] tabular-nums mt-1">
                {summary.totals.activeTeachers}
              </p>
              <p className="text-xs text-[#6b7280] mt-0.5">Maestros registrados activos</p>
            </div>

            <div className="px-4 py-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6b7280]">
                Grupos configurados
              </p>
              <p className="text-2xl font-semibold text-[#1a1d24] tabular-nums mt-1">
                {summary.totals.totalGroups}
              </p>
              <p className="text-xs text-[#6b7280] mt-0.5">
                En {summary.careerProgress.length} carreras activas
              </p>
            </div>

            <div className="px-4 py-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6b7280]">
                Horarios por publicar
              </p>
              <p className="text-2xl font-semibold text-[#1a1d24] tabular-nums mt-1">
                {summary.pending.draftSchedules}
              </p>
              <p className="text-xs text-[#6b7280] mt-0.5">
                {summary.pending.draftSchedules === 0
                  ? 'Sin borradores pendientes'
                  : 'Pendientes de envío al portal'}
              </p>
            </div>
          </div>

          {/* Bloque principal: Bandeja de pendientes + Avance por carrera */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* 1. Bandeja de pendientes */}
            <section className="lg:col-span-5 bg-white border border-[#e2e0da] rounded-[6px] flex flex-col">
              <div className="px-4 py-3 border-b border-[#e2e0da] flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#1a1d24]">Pendientes de atención</h2>
                <span className="text-[11px] text-[#6b7280]">Control escolar</span>
              </div>
              <ul className="divide-y divide-[#efede8] flex-1">
                {pendingRows.map(row => {
                  const dotColor =
                    row.severity === 'danger'
                      ? 'bg-[#b91c1c]'
                      : row.severity === 'warning'
                        ? 'bg-[#b45309]'
                        : row.severity === 'info'
                          ? 'bg-[#061266]'
                          : 'bg-[#15803d]';

                  return (
                    <li
                      key={row.label}
                      className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#faf9f6] transition-colors"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${dotColor}`} />
                        <div className="min-w-0">
                          <p className="text-[13px] text-[#1a1d24] font-medium leading-snug">
                            <span className="font-semibold tabular-nums mr-1.5">{row.count}</span>
                            {row.label}
                          </p>
                          {row.detail && (
                            <p className="text-[11px] text-[#b91c1c] mt-0.5">{row.detail}</p>
                          )}
                        </div>
                      </div>
                      <Link
                        href={row.href}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#061266] hover:underline shrink-0"
                      >
                        {row.actionLabel}
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>

            {/* 2. Avance por carrera */}
            <section className="lg:col-span-7 bg-white border border-[#e2e0da] rounded-[6px] flex flex-col overflow-hidden">
              <div className="px-4 py-3 border-b border-[#e2e0da] flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#1a1d24]">Avance por carrera</h2>
                <Link
                  href="/grupos"
                  className="text-xs font-medium text-[#061266] hover:underline"
                >
                  Administrar grupos
                </Link>
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left text-[13px]">
                  <thead className="bg-[#f8f7f4] border-b border-[#e2e0da] text-[11px] font-semibold uppercase tracking-wide text-[#565b66]">
                    <tr>
                      <th className="px-4 py-2.5">Carrera</th>
                      <th className="px-3 py-2.5 text-right">Grupos</th>
                      <th className="px-3 py-2.5 text-right">Materias</th>
                      <th className="px-3 py-2.5 text-right">Cubiertas</th>
                      <th className="px-4 py-2.5 w-36 text-right">Avance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#efede8]">
                    {summary.careerProgress.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#6b7280]">
                          Aún no hay grupos ni materias registradas. Configúralos en la sección de Grupos.
                        </td>
                      </tr>
                    ) : (
                      summary.careerProgress.map(c => (
                        <tr key={c.careerId} className="hover:bg-[#faf9f6]">
                          <td className="px-4 py-2.5 font-medium text-[#1a1d24]">
                            {c.careerName}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-[#565b66]">
                            {c.groupsCount}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-[#565b66]">
                            {c.totalSubjects}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums font-medium text-[#1a1d24]">
                            {c.coveredSubjects}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center justify-end gap-2">
                              <div className="w-16 h-1.5 bg-[#efede8] rounded-full overflow-hidden">
                                <div
                                  className={`h-full ${
                                    c.percent >= 100
                                      ? 'bg-[#15803d]'
                                      : c.percent > 0
                                        ? 'bg-[#061266]'
                                        : 'bg-[#cfccc4]'
                                  }`}
                                  style={{ width: `${c.percent}%` }}
                                />
                              </div>
                              <span className="text-xs font-semibold tabular-nums text-[#1a1d24] w-9 text-right">
                                {c.percent}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* 3. Actividad reciente */}
          <section className="bg-white border border-[#e2e0da] rounded-[6px]">
            <div className="px-4 py-3 border-b border-[#e2e0da] flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#1a1d24]">Actividad reciente</h2>
              <span className="text-[11px] text-[#6b7280]">Últimos movimientos registrados</span>
            </div>
            {summary.recentActivity.length === 0 ? (
              <div className="px-4 py-6 text-xs text-[#6b7280]">
                Sin movimientos registrados todavía.
              </div>
            ) : (
              <ul className="divide-y divide-[#efede8]">
                {summary.recentActivity.map(item => (
                  <li
                    key={item.id}
                    className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[13px] hover:bg-[#faf9f6]"
                  >
                    <p className="text-[#1a1d24] min-w-0 truncate">
                      <span className="font-semibold">{item.actor}</span>{' '}
                      <span className="text-[#565b66]">{item.action}</span>{' '}
                      <Link href={item.href} className="font-medium text-[#061266] hover:underline">
                        {item.target}
                      </Link>
                    </p>
                    <span className="text-xs text-[#6b7280] tabular-nums shrink-0">
                      {formatRelativeTime(item.timestamp)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : (
        <div className="bg-white border border-[#e2e0da] rounded-[6px] p-6 text-sm text-[#565b66]">
          No se pudo cargar el resumen. Intenta actualizar la página.
        </div>
      )}
    </div>
  );
}
