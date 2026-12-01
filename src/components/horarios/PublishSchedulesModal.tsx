'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { Modal, Button } from '@/components/ui';
import {
  Send,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  EyeOff,
  ShieldCheck,
  Info,
  BookOpen,
  CalendarCheck,
  Loader2,
} from 'lucide-react';
import { DAYS_OF_WEEK } from '@/lib/mockData';
import { cn } from '@/lib/utils';

interface PublishSchedulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  teachers: any[];
  assignments: any[];
  teacherAvailability: any[];
  subjects: any[];
  groups: any[];
  filterTeacherId?: string;
  onPublished: () => void;
}

type ValidationStatus = 'ready' | 'warning' | 'error' | 'no_classes';

interface TeacherValidationReport {
  teacher: any;
  status: ValidationStatus;
  classCount: number;
  subjectCount: number;
  totalHours: number;
  errors: string[];
  warnings: string[];
  isPublished: boolean;
  publishedAt: string | null;
}

function timeToMinutes(timeStr?: string | null): number {
  if (!timeStr || typeof timeStr !== 'string') return -1;
  const parts = timeStr.split(':').map(Number);
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return -1;
  return parts[0] * 60 + parts[1];
}

function formatShortDate(iso?: string | null): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('es-MX', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function PublishSchedulesModal({
  isOpen,
  onClose,
  teachers,
  assignments,
  teacherAvailability,
  subjects,
  groups,
  filterTeacherId,
  onPublished,
}: PublishSchedulesModalProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [unpublishingId, setUnpublishingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const subjectMap = useMemo(() => {
    const m = new Map<string, any>();
    subjects.forEach(s => m.set(s.id, s));
    return m;
  }, [subjects]);

  const groupMap = useMemo(() => {
    const m = new Map<string, any>();
    groups.forEach(g => m.set(g.id, g));
    return m;
  }, [groups]);

  // Todas las asignaciones activas del sistema (para validar choques de aula entre distintos maestros)
  const allActiveAssignments = useMemo(
    () => assignments.filter(a => a.teacherId && !a.isAvailable),
    [assignments]
  );

  // Construir reporte de validación por maestro
  const reports: TeacherValidationReport[] = useMemo(() => {
    const targetTeachers = filterTeacherId
      ? teachers.filter(t => t.id === filterTeacherId)
      : teachers.filter(t => t.contractStatus !== 'inactive');

    return targetTeachers
      .map(teacher => {
        const rawClasses = allActiveAssignments.filter(a => a.teacherId === teacher.id);
        const tAvailabilities = teacherAvailability.filter(
          av => av.teacherId === teacher.id && av.isAvailable !== false
        );

        const errors: string[] = [];
        const warnings: string[] = [];

        if (rawClasses.length === 0) {
          return {
            teacher,
            status: 'no_classes' as ValidationStatus,
            classCount: 0,
            subjectCount: 0,
            totalHours: 0,
            errors: [],
            warnings: [],
            isPublished: Boolean(teacher.schedulesPublishedAt),
            publishedAt: teacher.schedulesPublishedAt || null,
          };
        }

        // Deduplicar clases fusionadas para contar sesiones reales y evitar falsos choques
        const uniqueSessionsMap = new Map<string, any>();
        rawClasses.forEach(a => {
          const key = a.fusionGroupId
            ? `fusion-${a.fusionGroupId}-${a.scheduleDay}-${a.startTime}-${a.endTime}`
            : `single-${a.id}`;
          if (!uniqueSessionsMap.has(key)) {
            uniqueSessionsMap.set(key, a);
          }
        });
        const uniqueSessions = Array.from(uniqueSessionsMap.values());

        let totalAssignedMinutes = 0;
        let missingClassroomCount = 0;
        let outsideAvailCount = 0;

        // 1. Validar completitud de cada sesión (día, hora inicio, hora fin) y aula/disponibilidad
        uniqueSessions.forEach(a => {
          const startMin = timeToMinutes(a.startTime);
          const endMin = timeToMinutes(a.endTime);
          const subjName = a.subject?.name || subjectMap.get(a.subjectId)?.name || 'Materia';
          const grpName = a.group?.name || groupMap.get(a.groupId)?.name || 'Grupo';

          if (
            a.scheduleDay === null ||
            a.scheduleDay === undefined ||
            a.scheduleDay < 0 ||
            a.scheduleDay > 6 ||
            startMin < 0 ||
            endMin < 0 ||
            startMin >= endMin
          ) {
            errors.push(`Horario incompleto o inválido en ${subjName} (${grpName}).`);
          } else {
            totalAssignedMinutes += endMin - startMin;

            // Validar disponibilidad declarada por el docente
            if (tAvailabilities.length > 0) {
              const covered = tAvailabilities.some(av => {
                const avStart = timeToMinutes(av.startTime);
                const avEnd = timeToMinutes(av.endTime);
                return av.dayOfWeek === a.scheduleDay && avStart <= startMin && avEnd >= endMin;
              });
              if (!covered) {
                outsideAvailCount++;
              }
            }
          }

          if (!a.classroom || !String(a.classroom).trim()) {
            missingClassroomCount++;
          }
        });

        // 2. Validar choques de horario internos del mismo maestro
        for (let i = 0; i < uniqueSessions.length; i++) {
          for (let j = i + 1; j < uniqueSessions.length; j++) {
            const a = uniqueSessions[i];
            const b = uniqueSessions[j];
            if (a.scheduleDay === b.scheduleDay && a.scheduleDay >= 0) {
              const aStart = timeToMinutes(a.startTime);
              const aEnd = timeToMinutes(a.endTime);
              const bStart = timeToMinutes(b.startTime);
              const bEnd = timeToMinutes(b.endTime);
              if (aStart >= 0 && aEnd > aStart && bStart >= 0 && bEnd > bStart) {
                if (aStart < bEnd && aEnd > bStart) {
                  const dayLabel = DAYS_OF_WEEK[a.scheduleDay] || `Día ${a.scheduleDay}`;
                  const subjA = a.subject?.name || subjectMap.get(a.subjectId)?.name || 'Materia';
                  const subjB = b.subject?.name || subjectMap.get(b.subjectId)?.name || 'Materia';
                  errors.push(
                    `Choque de horario el ${dayLabel}: ${subjA} (${a.startTime}-${a.endTime}) empalma con ${subjB} (${b.startTime}-${b.endTime}).`
                  );
                }
              }
            }
          }
        }

        // 3. Validar choques de aula con otros docentes (ignorando clases de la misma fusión)
        uniqueSessions.forEach(a => {
          if (!a.classroom || a.scheduleDay < 0) return;
          const aStart = timeToMinutes(a.startTime);
          const aEnd = timeToMinutes(a.endTime);
          if (aStart < 0 || aEnd <= aStart) return;

          const roomConflict = allActiveAssignments.find(other => {
            if (other.id === a.id || other.teacherId === teacher.id) return false;
            if (a.fusionGroupId && other.fusionGroupId === a.fusionGroupId) return false;
            if (!other.classroom || other.classroom !== a.classroom) return false;
            if (other.scheduleDay !== a.scheduleDay) return false;
            const oStart = timeToMinutes(other.startTime);
            const oEnd = timeToMinutes(other.endTime);
            return oStart >= 0 && oEnd > oStart && aStart < oEnd && aEnd > oStart;
          });

          if (roomConflict) {
            const dayLabel = DAYS_OF_WEEK[a.scheduleDay] || `Día ${a.scheduleDay}`;
            const conflictMsg = `Choque de aula (${a.classroom}) el ${dayLabel} de ${a.startTime} a ${a.endTime} con otro docente.`;
            if (!errors.includes(conflictMsg)) {
              errors.push(conflictMsg);
            }
          }
        });

        // 4. Advertencias no bloqueantes
        if (missingClassroomCount > 0) {
          warnings.push(
            `${missingClassroomCount} clase${missingClassroomCount > 1 ? 's' : ''} sin aula asignada.`
          );
        }

        if (tAvailabilities.length === 0) {
          warnings.push('El docente aún no ha registrado su disponibilidad en el Portal.');
        } else {
          if (outsideAvailCount > 0) {
            warnings.push(
              `${outsideAvailCount} clase${outsideAvailCount > 1 ? 's' : ''} fuera de los bloques de disponibilidad declarados.`
            );
          }

          let totalAvailMinutes = 0;
          tAvailabilities.forEach(av => {
            const s = timeToMinutes(av.startTime);
            const e = timeToMinutes(av.endTime);
            if (s >= 0 && e > s) totalAvailMinutes += e - s;
          });

          if (totalAvailMinutes - totalAssignedMinutes > 30) {
            const freeHrs = ((totalAvailMinutes - totalAssignedMinutes) / 60).toFixed(1);
            warnings.push(`Aún tiene aprox. ${freeHrs} hrs de disponibilidad sin cubrir.`);
          }
        }

        const status: ValidationStatus =
          errors.length > 0 ? 'error' : warnings.length > 0 ? 'warning' : 'ready';

        return {
          teacher,
          status,
          classCount: uniqueSessions.length,
          subjectCount: rawClasses.length,
          totalHours: Number((totalAssignedMinutes / 60).toFixed(1)),
          errors,
          warnings,
          isPublished: Boolean(teacher.schedulesPublishedAt),
          publishedAt: teacher.schedulesPublishedAt || null,
        };
      })
      .sort((a, b) => {
        const order: Record<ValidationStatus, number> = {
          error: 0,
          warning: 1,
          ready: 2,
          no_classes: 3,
        };
        if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
        return `${a.teacher.firstName} ${a.teacher.lastName}`.localeCompare(
          `${b.teacher.firstName} ${b.teacher.lastName}`
        );
      });
  }, [teachers, allActiveAssignments, teacherAvailability, filterTeacherId, subjectMap, groupMap]);

  // Inicializar selección automática al abrir el modal
  useEffect(() => {
    if (!isOpen) {
      setFeedback(null);
      return;
    }
    const sendable = reports.filter(r => r.status === 'ready' || r.status === 'warning');
    const pendingSendable = sendable.filter(r => !r.isPublished);
    if (pendingSendable.length > 0) {
      setSelectedIds(pendingSendable.map(r => r.teacher.id));
    } else {
      setSelectedIds(sendable.map(r => r.teacher.id));
    }
  }, [isOpen, reports]);

  const counts = useMemo(() => {
    return {
      ready: reports.filter(r => r.status === 'ready').length,
      warning: reports.filter(r => r.status === 'warning').length,
      error: reports.filter(r => r.status === 'error').length,
      noClasses: reports.filter(r => r.status === 'no_classes').length,
      published: reports.filter(r => r.isPublished).length,
    };
  }, [reports]);

  const toggleTeacher = (id: string, canSelect: boolean) => {
    if (!canSelect) return;
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const selectAllValid = () => {
    setSelectedIds(
      reports.filter(r => r.status === 'ready' || r.status === 'warning').map(r => r.teacher.id)
    );
  };

  const selectOnlyPending = () => {
    setSelectedIds(
      reports
        .filter(r => (r.status === 'ready' || r.status === 'warning') && !r.isPublished)
        .map(r => r.teacher.id)
    );
  };

  const handleConfirmPublish = async () => {
    if (selectedIds.length === 0) return;
    setIsSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/teachers/publish-schedules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teacherIds: selectedIds,
          action: 'publish',
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({
          type: 'success',
          message: `Se enviaron y publicaron oficialmente los horarios de ${data.publishedCount} docente${data.publishedCount === 1 ? '' : 's'}. Ya son visibles en su Portal Docente.`,
        });
        onPublished();
        setTimeout(() => {
          onClose();
        }, 1200);
      } else {
        setFeedback({
          type: 'error',
          message: data.error || 'No se pudieron publicar los horarios.',
        });
      }
    } catch (err) {
      console.error('Error publishing schedules:', err);
      setFeedback({
        type: 'error',
        message: 'Error de conexión al intentar publicar los horarios.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnpublish = async (teacherId: string, teacherName: string) => {
    setUnpublishingId(teacherId);
    setFeedback(null);
    try {
      const res = await fetch('/api/teachers/publish-schedules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teacherId,
          action: 'unpublish',
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({
          type: 'success',
          message: `El horario de ${teacherName} volvió a estado "En preparación" en su Portal Docente.`,
        });
        onPublished();
      } else {
        setFeedback({
          type: 'error',
          message: data.error || 'No se pudo ocultar el horario.',
        });
      }
    } catch (err) {
      console.error('Error unpublishing schedule:', err);
      setFeedback({
        type: 'error',
        message: 'Error de conexión al cambiar estado del horario.',
      });
    } finally {
      setUnpublishingId(null);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        filterTeacherId
          ? 'Validación y Envío de Horario al Docente'
          : 'Validación Previa y Envío de Horarios'
      }
      size="xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-gray-500">
            <span className="font-bold text-[#061266]">{selectedIds.length}</span> docente
            {selectedIds.length === 1 ? '' : 's'} seleccionado{selectedIds.length === 1 ? '' : 's'}{' '}
            para publicar en el Portal Docente
          </div>
          <div className="flex items-center gap-2.5">
            <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
              Cancelar
            </Button>
            <Button
              onClick={handleConfirmPublish}
              disabled={isSubmitting || selectedIds.length === 0}
              className="bg-[#061266] hover:bg-blue-900 text-white font-semibold flex items-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Enviando...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Confirmar y Enviar ({selectedIds.length})
                </>
              )}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Explicación de visibilidad */}
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-blue-50/80 border border-blue-200 text-blue-900 text-xs sm:text-sm">
          <ShieldCheck className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-blue-950">Control de publicación en el Portal del Docente</p>
            <p className="text-blue-800 mt-0.5">
              Los cambios que realizas en <strong>4. Horarios</strong> permanecen en{' '}
              <strong>borrador</strong> hasta que los confirmas aquí. Solo los docentes publicados
              verán su horario oficial y podrán imprimirlo; los demás verán{' '}
              <em>&ldquo;Horario en Preparación&rdquo;</em>. Al enviar también se sincroniza su
              Anexo I en Contratos.
            </p>
          </div>
        </div>

        {/* Feedback */}
        {feedback && (
          <div
            className={cn(
              'p-3 rounded-xl border text-sm font-medium flex items-center gap-2',
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            )}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            ) : (
              <XCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Resumen de validación */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
            <div className="flex items-center justify-between text-emerald-700 text-xs font-bold">
              <span>Listos sin observaciones</span>
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <p className="text-2xl font-black text-emerald-900 mt-1">{counts.ready}</p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
            <div className="flex items-center justify-between text-amber-700 text-xs font-bold">
              <span>Con advertencias</span>
              <AlertTriangle className="w-4 h-4" />
            </div>
            <p className="text-2xl font-black text-amber-900 mt-1">{counts.warning}</p>
          </div>

          <div className="rounded-xl border border-red-200 bg-red-50/60 p-3">
            <div className="flex items-center justify-between text-red-700 text-xs font-bold">
              <span>Con choques / errores</span>
              <XCircle className="w-4 h-4" />
            </div>
            <p className="text-2xl font-black text-red-900 mt-1">{counts.error}</p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
            <div className="flex items-center justify-between text-gray-600 text-xs font-bold">
              <span>Sin clases asignadas</span>
              <Clock className="w-4 h-4" />
            </div>
            <p className="text-2xl font-black text-gray-800 mt-1">{counts.noClasses}</p>
          </div>
        </div>

        {/* Acciones rápidas de selección */}
        {!filterTeacherId && reports.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-xs font-bold uppercase tracking-wide text-gray-500">
              Revisión por docente ({reports.length})
            </span>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={selectOnlyPending}
                className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-semibold transition-colors"
              >
                Solo pendientes
              </button>
              <button
                type="button"
                onClick={selectAllValid}
                className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold transition-colors"
              >
                Todos los válidos
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-2.5 py-1 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 font-semibold transition-colors"
              >
                Limpiar
              </button>
            </div>
          </div>
        )}

        {/* Lista de validación por docente */}
        <div className="max-h-[45vh] overflow-y-auto space-y-2.5 pr-1">
          {reports.length === 0 ? (
            <div className="text-center py-10 text-gray-500 text-sm bg-gray-50 rounded-xl border border-dashed border-gray-200">
              No se encontraron docentes activos para validar.
            </div>
          ) : (
            reports.map(r => {
              const fullName = `${r.teacher.firstName} ${r.teacher.lastName}`;
              const canSelect = r.status === 'ready' || r.status === 'warning';
              const isChecked = selectedIds.includes(r.teacher.id);

              return (
                <div
                  key={r.teacher.id}
                  onClick={() => toggleTeacher(r.teacher.id, canSelect)}
                  className={cn(
                    'rounded-xl border p-3.5 transition-all',
                    canSelect ? 'cursor-pointer' : 'cursor-not-allowed opacity-85',
                    r.status === 'error'
                      ? 'bg-red-50/50 border-red-200'
                      : r.status === 'no_classes'
                        ? 'bg-gray-50/70 border-gray-200'
                        : isChecked
                          ? 'bg-blue-50/40 border-blue-400 ring-1 ring-blue-200'
                          : 'bg-white border-gray-200 hover:border-gray-300'
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        disabled={!canSelect}
                        onChange={() => {}}
                        className="mt-1 h-4 w-4 rounded border-gray-300 text-[#061266] focus:ring-[#061266] disabled:opacity-40"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-gray-900 text-sm uppercase">
                            {fullName}
                          </span>

                          {/* Badge de validación */}
                          {r.status === 'ready' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                              <CheckCircle2 className="w-3 h-3" />
                              Listo
                            </span>
                          )}
                          {r.status === 'warning' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                              <AlertTriangle className="w-3 h-3" />
                              Advertencia
                            </span>
                          )}
                          {r.status === 'error' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-800">
                              <XCircle className="w-3 h-3" />
                              Bloqueado por errores
                            </span>
                          )}
                          {r.status === 'no_classes' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-gray-200 text-gray-700">
                              Sin clases
                            </span>
                          )}

                          {/* Badge de estado en Portal Docente */}
                          {r.isPublished ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                              <CalendarCheck className="w-3 h-3" />
                              Visible en portal ({formatShortDate(r.publishedAt)})
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                              Borrador (oculto al docente)
                            </span>
                          )}
                        </div>

                        {/* Métricas rápidas */}
                        <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500 mt-1">
                          <span className="inline-flex items-center gap-1">
                            <BookOpen className="w-3.5 h-3.5 text-gray-400" />
                            {r.classCount} sesión{r.classCount === 1 ? '' : 'es'}
                            {r.subjectCount > r.classCount
                              ? ` (${r.subjectCount} grupos con fusiones)`
                              : ''}
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-gray-400" />
                            {r.totalHours} hrs/sem
                          </span>
                        </div>

                        {/* Errores críticos */}
                        {r.errors.length > 0 && (
                          <ul className="mt-2 space-y-1">
                            {r.errors.map((err, idx) => (
                              <li
                                key={idx}
                                className="text-xs text-red-700 font-medium flex items-start gap-1.5"
                              >
                                <XCircle className="w-3.5 h-3.5 text-red-500 flex-shrink-0 mt-0.5" />
                                <span>{err}</span>
                              </li>
                            ))}
                          </ul>
                        )}

                        {/* Advertencias */}
                        {r.warnings.length > 0 && (
                          <ul className="mt-2 space-y-1">
                            {r.warnings.map((warn, idx) => (
                              <li
                                key={idx}
                                className="text-xs text-amber-800 flex items-start gap-1.5"
                              >
                                <Info className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
                                <span>{warn}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    {/* Botón para regresar a borrador si ya está publicado */}
                    {r.isPublished && (
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          handleUnpublish(r.teacher.id, fullName);
                        }}
                        disabled={unpublishingId === r.teacher.id}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors flex-shrink-0"
                        title="Ocultar temporalmente en el Portal del Docente"
                      >
                        {unpublishingId === r.teacher.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                        Ocultar
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
}
