'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { X, ExternalLink, Edit2, CheckCircle2, AlertCircle, Clock, FileText } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { DAYS_OF_WEEK } from '@/lib/mockData';
import { parseDocumentReview } from '@/lib/documentReview';

interface TeacherDetailDrawerProps {
  teacher: any | null;
  onClose: () => void;
  onEdit: (teacher: any) => void;
}

type DrawerTab = 'perfil' | 'disponibilidad' | 'documentos' | 'contrato' | 'horario';

const REQUIRED_DOC_LABELS: Array<{ type: string; label: string }> = [
  { type: 'CV', label: 'CV Actualizado' },
  { type: 'ACTA_NACIMIENTO', label: 'Acta de nacimiento' },
  { type: 'INE', label: 'INE (ambos lados)' },
  { type: 'COMPROBANTE_DOMICILIO', label: 'Comprobante de domicilio' },
  { type: 'CONSTANCIA_FISCAL', label: 'Constancia de situación fiscal' },
  { type: 'CURP', label: 'CURP' },
  { type: 'TITULO', label: 'Título profesional' },
  { type: 'CEDULA', label: 'Cédula profesional' },
  { type: 'REGISTRO_PROFESIONAL', label: 'Registro profesional Q. Roo' },
  { type: 'INFO_BANCO', label: 'Información bancaria' },
];

export function TeacherDetailDrawer({ teacher, onClose, onEdit }: TeacherDetailDrawerProps) {
  const [activeTab, setActiveTab] = useState<DrawerTab>('perfil');
  const [loading, setLoading] = useState(false);
  const [availability, setAvailability] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [contract, setContract] = useState<any>(null);

  useEffect(() => {
    if (!teacher) return;
    setActiveTab('perfil');
    setLoading(true);
    const ts = Date.now();
    const opts: RequestInit = { cache: 'no-store' };

    Promise.all([
      fetch(`/api/availability?teacherId=${teacher.id}&t=${ts}`, opts).then(r => r.json()).catch(() => ({})),
      fetch(`/api/teachers/${teacher.id}/documents?t=${ts}`, opts).then(r => r.json()).catch(() => ({})),
      fetch(`/api/assignments?teacherId=${teacher.id}&t=${ts}`, opts).then(r => r.json()).catch(() => ({})),
      fetch(`/api/contracts?teacherId=${teacher.id}&t=${ts}`, opts).then(r => r.json()).catch(() => ({})),
    ])
      .then(([availRes, docsRes, asgRes, contractRes]) => {
        const avList = Array.isArray(availRes?.data)
          ? availRes.data.filter((a: any) => a.teacherId === teacher.id && a.isAvailable !== false)
          : [];
        setAvailability(avList.sort((a: any, b: any) => a.dayOfWeek - b.dayOfWeek));
        setDocuments(Array.isArray(docsRes?.data) ? docsRes.data : []);
        const asgList = Array.isArray(asgRes?.data)
          ? asgRes.data.filter((a: any) => !a.isAvailable && a.scheduleDay >= 0)
          : [];
        setAssignments(
          asgList.sort(
            (a: any, b: any) =>
              (a.scheduleDay ?? 9) - (b.scheduleDay ?? 9) ||
              String(a.startTime || '').localeCompare(String(b.startTime || ''))
          )
        );
        setContract(contractRes?.data || null);
      })
      .finally(() => setLoading(false));
  }, [teacher]);

  useEffect(() => {
    if (!teacher) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [teacher, onClose]);

  if (!teacher) return null;

  const statusVariant =
    teacher.contractStatus === 'active'
      ? 'success'
      : teacher.contractStatus === 'inactive'
        ? 'danger'
        : 'warning';
  const statusLabel =
    teacher.contractStatus === 'active'
      ? 'Activo'
      : teacher.contractStatus === 'inactive'
        ? 'Inactivo'
        : 'Pendiente';

  const tabs: Array<{ key: DrawerTab; label: string }> = [
    { key: 'perfil', label: 'Perfil' },
    { key: 'disponibilidad', label: `Disponibilidad (${availability.length})` },
    { key: 'documentos', label: `Documentos (${documents.length}/10)` },
    { key: 'contrato', label: 'Contrato' },
    { key: 'horario', label: `Horario (${assignments.length})` },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end print:hidden">
      <div className="fixed inset-0 bg-[#0e1326]/35" onClick={onClose} />
      <aside className="relative w-full max-w-xl bg-white border-l border-[#dcd9d0] h-full flex flex-col shadow-xl">
        {/* Cabecera */}
        <div className="px-5 py-4 border-b border-[#e2e0da] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6b7280]">
              Expediente del docente
            </p>
            <h2 className="text-lg font-semibold text-[#1a1d24] truncate mt-0.5">
              {teacher.firstName} {teacher.lastName}
            </h2>
            <div className="flex items-center gap-3 mt-1">
              <Badge variant={statusVariant}>{statusLabel}</Badge>
              <span className="text-xs text-[#6b7280] truncate">{teacher.email}</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Button size="sm" variant="outline" onClick={() => onEdit(teacher)}>
              <Edit2 className="w-3.5 h-3.5" />
              Editar
            </Button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#6b7280] hover:text-[#1a1d24] hover:bg-[#f6f5f2] rounded-[4px] cursor-pointer"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Pestañas */}
        <div className="px-5 border-b border-[#e2e0da] bg-[#f8f7f4] flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
          {tabs.map(t => (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`px-3 py-2.5 text-xs font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                activeTab === t.key
                  ? 'border-[#061266] text-[#061266] font-semibold'
                  : 'border-transparent text-[#565b66] hover:text-[#1a1d24]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Contenido */}
        <div className="flex-1 overflow-y-auto p-5 text-sm">
          {loading ? (
            <div className="space-y-2.5">
              <div className="h-10 bg-[#f0eee9] rounded animate-pulse" />
              <div className="h-10 bg-[#f0eee9] rounded animate-pulse" />
              <div className="h-10 bg-[#f0eee9] rounded animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === 'perfil' && (
                <dl className="divide-y divide-[#efede8] border border-[#e2e0da] rounded-[5px]">
                  <div className="px-4 py-2.5 grid grid-cols-3 gap-2">
                    <dt className="text-xs font-medium text-[#6b7280]">Nombre completo</dt>
                    <dd className="col-span-2 text-xs font-semibold text-[#1a1d24]">
                      {teacher.firstName} {teacher.lastName}
                    </dd>
                  </div>
                  <div className="px-4 py-2.5 grid grid-cols-3 gap-2">
                    <dt className="text-xs font-medium text-[#6b7280]">Correo</dt>
                    <dd className="col-span-2 text-xs text-[#1a1d24]">{teacher.email}</dd>
                  </div>
                  <div className="px-4 py-2.5 grid grid-cols-3 gap-2">
                    <dt className="text-xs font-medium text-[#6b7280]">Teléfono</dt>
                    <dd className="col-span-2 text-xs text-[#1a1d24] tabular-nums">
                      {teacher.phone || 'No registrado'}
                    </dd>
                  </div>
                  <div className="px-4 py-2.5 grid grid-cols-3 gap-2">
                    <dt className="text-xs font-medium text-[#6b7280]">Cédula</dt>
                    <dd className="col-span-2 text-xs text-[#1a1d24] tabular-nums">
                      {teacher.cedula || 'No registrada'}
                    </dd>
                  </div>
                  <div className="px-4 py-2.5 grid grid-cols-3 gap-2">
                    <dt className="text-xs font-medium text-[#6b7280]">Acceso al portal</dt>
                    <dd className="col-span-2 text-xs text-[#1a1d24]">
                      {teacher.contractStatus === 'active'
                        ? 'Habilitado'
                        : 'Deshabilitado hasta activar'}
                    </dd>
                  </div>
                  <div className="px-4 py-2.5 grid grid-cols-3 gap-2">
                    <dt className="text-xs font-medium text-[#6b7280]">Horario oficial</dt>
                    <dd className="col-span-2 text-xs text-[#1a1d24]">
                      {teacher.schedulesPublishedAt
                        ? `Publicado el ${new Date(teacher.schedulesPublishedAt).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })}`
                        : 'En borrador (oculto al docente)'}
                    </dd>
                  </div>
                </dl>
              )}

              {activeTab === 'disponibilidad' && (
                <div className="space-y-3">
                  {availability.length === 0 ? (
                    <div className="p-4 border border-[#e2e0da] rounded-[5px] bg-[#faf9f6] text-xs text-[#565b66]">
                      El docente aún no ha registrado sus bloques de disponibilidad desde el Portal Docente.
                    </div>
                  ) : (
                    <table className="w-full text-xs border border-[#e2e0da] rounded-[5px] overflow-hidden">
                      <thead className="bg-[#f8f7f4] border-b border-[#e2e0da] text-[#565b66]">
                        <tr>
                          <th className="px-3 py-2 text-left font-semibold">Día</th>
                          <th className="px-3 py-2 text-left font-semibold">Horario disponible</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#efede8]">
                        {availability.map((b: any) => (
                          <tr key={b.id}>
                            <td className="px-3 py-2 font-medium text-[#1a1d24]">
                              {DAYS_OF_WEEK[b.dayOfWeek] || `Día ${b.dayOfWeek}`}
                            </td>
                            <td className="px-3 py-2 font-mono text-[#1a1d24] tabular-nums">
                              {b.startTime} — {b.endTime}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {activeTab === 'documentos' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#565b66]">
                      Entregados: <strong className="text-[#1a1d24]">{documents.length} / 10</strong>
                    </span>
                    <Link
                      href="/documentos"
                      className="text-[#061266] font-medium hover:underline inline-flex items-center gap-1"
                    >
                      Abrir en Expedientes <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                  <ul className="divide-y divide-[#efede8] border border-[#e2e0da] rounded-[5px]">
                    {REQUIRED_DOC_LABELS.map(req => {
                      const doc = documents.find(d => d.type === req.type);
                      const rev = doc ? parseDocumentReview(doc.description) : null;
                      return (
                        <li key={req.type} className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <p className="font-medium text-[#1a1d24] truncate">{req.label}</p>
                            {rev?.status === 'rejected' && rev.note && (
                              <p className="text-[11px] text-[#b91c1c] truncate">{rev.note}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {!doc ? (
                              <span className="text-[#8b909a]">Falta</span>
                            ) : rev?.status === 'approved' ? (
                              <span className="inline-flex items-center gap-1 text-[#15803d] font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Aprobado
                              </span>
                            ) : rev?.status === 'rejected' ? (
                              <span className="inline-flex items-center gap-1 text-[#b91c1c] font-medium">
                                <AlertCircle className="w-3.5 h-3.5" /> Corrección
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[#1d4ed8]">
                                <Clock className="w-3.5 h-3.5" /> Revisión
                              </span>
                            )}
                            {doc && (
                              <a
                                href={doc.fileUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[#061266] hover:underline font-medium"
                              >
                                Ver
                              </a>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {activeTab === 'contrato' && (
                <div className="space-y-3">
                  <div className="border border-[#e2e0da] rounded-[5px] p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[#6b7280] font-medium">Estado de firma (Anexo I)</span>
                      {contract?.isSigned ? (
                        <Badge variant="success">Firmado</Badge>
                      ) : (
                        <Badge variant="warning">Pendiente de firma</Badge>
                      )}
                    </div>
                    {contract?.signedDate && (
                      <div className="flex items-center justify-between">
                        <span className="text-[#6b7280]">Fecha de firma</span>
                        <span className="font-medium text-[#1a1d24] tabular-nums">
                          {new Date(contract.signedDate).toLocaleDateString('es-MX', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <span className="text-[#6b7280]">Ciclo escolar</span>
                      <span className="font-medium text-[#1a1d24] tabular-nums">
                        {contract?.academicYear || '2026-2027'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#6b7280]">Periodo</span>
                      <span className="font-medium text-[#1a1d24]">
                        {contract?.cuatrimestre || 'Por definir'}
                      </span>
                    </div>
                  </div>
                  <Link
                    href="/maestros/contratos"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#061266] hover:underline"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Ir a Contratos para imprimir o registrar firma
                  </Link>
                </div>
              )}

              {activeTab === 'horario' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#565b66]">
                      Estado:{' '}
                      <strong className="text-[#1a1d24]">
                        {teacher.schedulesPublishedAt ? 'Publicado en portal' : 'Borrador'}
                      </strong>
                    </span>
                    <Link
                      href="/horarios"
                      className="text-[#061266] font-medium hover:underline inline-flex items-center gap-1"
                    >
                      Gestionar en Horarios <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                  {assignments.length === 0 ? (
                    <div className="p-4 border border-[#e2e0da] rounded-[5px] bg-[#faf9f6] text-xs text-[#565b66]">
                      Sin materias asignadas en este ciclo.
                    </div>
                  ) : (
                    <table className="w-full text-xs border border-[#e2e0da] rounded-[5px] overflow-hidden">
                      <thead className="bg-[#f8f7f4] border-b border-[#e2e0da] text-[#565b66]">
                        <tr>
                          <th className="px-3 py-2 text-left font-semibold">Materia / Grupo</th>
                          <th className="px-3 py-2 text-left font-semibold">Horario</th>
                          <th className="px-3 py-2 text-left font-semibold">Aula</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#efede8]">
                        {assignments.map((a: any) => (
                          <tr key={a.id}>
                            <td className="px-3 py-2">
                              <p className="font-medium text-[#1a1d24]">{a.subject?.name || 'Materia'}</p>
                              <p className="text-[11px] text-[#6b7280]">
                                {a.group?.name || 'Grupo'} · Mód. {a.modulo || 1}
                              </p>
                            </td>
                            <td className="px-3 py-2 tabular-nums text-[#1a1d24]">
                              {DAYS_OF_WEEK[a.scheduleDay]} {a.startTime}-{a.endTime}
                            </td>
                            <td className="px-3 py-2 font-mono text-[#565b66]">
                              {a.classroom || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
