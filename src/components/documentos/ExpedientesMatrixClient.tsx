'use client';

import React, { useState, useMemo } from 'react';
import { Button, Modal } from '@/components/ui';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import {
  Search,
  Check,
  AlertCircle,
  Eye,
  Download,
  Archive,
  XCircle,
  Clock,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { parseDocumentReview, type DocumentReviewStatus } from '@/lib/documentReview';
import { showToast } from '@/components/ui/ToastProvider';
import { cn } from '@/lib/utils';

const DOC_COLUMNS = [
  { type: 'CV', short: 'CV', label: 'CV Actualizado' },
  { type: 'ACTA_NACIMIENTO', short: 'Acta', label: 'Acta de nacimiento' },
  { type: 'INE', short: 'INE', label: 'INE (ambos lados)' },
  { type: 'COMPROBANTE_DOMICILIO', short: 'Dom.', label: 'Comprobante de domicilio' },
  { type: 'CONSTANCIA_FISCAL', short: 'Fiscal', label: 'Constancia de situación fiscal' },
  { type: 'CURP', short: 'CURP', label: 'CURP' },
  { type: 'TITULO', short: 'Título', label: 'Título profesional' },
  { type: 'CEDULA', short: 'Cédula', label: 'Cédula profesional' },
  { type: 'REGISTRO_PROFESIONAL', short: 'Q. Roo', label: 'Registro profesional Q. Roo' },
  { type: 'INFO_BANCO', short: 'Banco', label: 'Información bancaria' },
];

type FilterTab = 'all' | 'incomplete' | 'rejected' | 'complete';

interface ExpedientesMatrixClientProps {
  initialTeachers: any[];
  initialFilter?: string;
}

export function ExpedientesMatrixClient({
  initialTeachers,
  initialFilter = 'all',
}: ExpedientesMatrixClientProps) {
  const [teachers, setTeachers] = useState<any[]>(initialTeachers);
  const [activeFilter, setActiveFilter] = useState<FilterTab>(
    initialFilter === 'incomplete'
      ? 'incomplete'
      : initialFilter === 'complete'
        ? 'complete'
        : 'all'
  );
  const [search, setSearch] = useState('');
  const [selectedTeacherId, setSelectedTeacherId] = useState<string | null>(null);
  const [isZipping, setIsZipping] = useState(false);
  const [updatingDocId, setUpdatingDocId] = useState<string | null>(null);
  const [rejectingDocId, setRejectingDocId] = useState<string | null>(null);
  const [rejectionNote, setRejectionNote] = useState('');

  const selectedTeacher = useMemo(
    () => teachers.find(t => t.id === selectedTeacherId) || null,
    [teachers, selectedTeacherId]
  );

  const enriched = useMemo(() => {
    return teachers.map(t => {
      const docs = t.documents || [];
      const docByType = new Map<string, any>();
      docs.forEach((d: any) => docByType.set(d.type, d));

      let delivered = 0;
      let approved = 0;
      let rejected = 0;

      DOC_COLUMNS.forEach(col => {
        const d = docByType.get(col.type);
        if (d) {
          delivered++;
          const st = parseDocumentReview(d.description).status;
          if (st === 'approved') approved++;
          if (st === 'rejected') rejected++;
        }
      });

      return {
        ...t,
        docByType,
        delivered,
        approved,
        rejected,
        isComplete: delivered >= DOC_COLUMNS.length,
      };
    });
  }, [teachers]);

  const counts = useMemo(
    () => ({
      all: enriched.length,
      incomplete: enriched.filter(t => !t.isComplete).length,
      rejected: enriched.filter(t => t.rejected > 0).length,
      complete: enriched.filter(t => t.isComplete).length,
    }),
    [enriched]
  );

  const visibleTeachers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter(t => {
      if (activeFilter === 'incomplete' && t.isComplete) return false;
      if (activeFilter === 'rejected' && t.rejected === 0) return false;
      if (activeFilter === 'complete' && !t.isComplete) return false;
      if (q) {
        const full = `${t.firstName} ${t.lastName} ${t.email}`.toLowerCase();
        if (!full.includes(q)) return false;
      }
      return true;
    });
  }, [enriched, activeFilter, search]);

  const handleReviewDocument = async (
    teacherId: string,
    docId: string,
    status: DocumentReviewStatus,
    note?: string
  ) => {
    setUpdatingDocId(docId);
    try {
      const res = await fetch(`/api/teachers/${teacherId}/documents`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentId: docId, status, note }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || 'No se pudo guardar la revisión.', 'error');
        return;
      }

      setTeachers(prev =>
        prev.map(t =>
          t.id === teacherId
            ? {
                ...t,
                documents: (t.documents || []).map((d: any) =>
                  d.id === docId ? data.data : d
                ),
              }
            : t
        )
      );
      setRejectingDocId(null);
      setRejectionNote('');
      showToast(
        status === 'approved'
          ? 'Documento aprobado.'
          : status === 'rejected'
            ? 'Observación guardada.'
            : 'Estado actualizado.',
        'success'
      );
    } catch {
      showToast('Error de conexión al guardar la revisión.', 'error');
    } finally {
      setUpdatingDocId(null);
    }
  };

  const handleDownloadZip = async (teacher: any) => {
    const docs = teacher.documents || [];
    if (docs.length === 0) return;

    setIsZipping(true);
    try {
      const zip = new JSZip();
      await Promise.all(
        docs.map(async (doc: any) => {
          try {
            const response = await fetch(doc.fileUrl);
            if (response.ok) {
              const blob = await response.blob();
              const ext = doc.fileName.split('.').pop() || 'pdf';
              const safeName = `${doc.type}_${teacher.lastName}_${teacher.firstName}.${ext}`.replace(
                /\s+/g,
                '_'
              );
              zip.file(safeName, blob);
            }
          } catch (e) {
            console.error(e);
          }
        })
      );
      const content = await zip.generateAsync({ type: 'blob' });
      saveAs(
        content,
        `Expediente_${teacher.lastName}_${teacher.firstName}.zip`.replace(/\s+/g, '_')
      );
      showToast('Archivo .ZIP descargado.', 'success');
    } catch {
      showToast('No se pudo generar el archivo .ZIP.', 'error');
    } finally {
      setIsZipping(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Barra de filtros, búsqueda y leyenda */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {(
            [
              { key: 'all', label: 'Todos' },
              { key: 'incomplete', label: 'Incompletos' },
              { key: 'rejected', label: 'Con corrección' },
              { key: 'complete', label: 'Completos' },
            ] as Array<{ key: FilterTab; label: string }>
          ).map(tab => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveFilter(tab.key)}
              className={cn(
                'px-3 py-1.5 rounded-[4px] text-xs font-medium whitespace-nowrap transition-colors cursor-pointer',
                activeFilter === tab.key
                  ? 'bg-[#061266] text-white'
                  : 'text-[#565b66] hover:bg-[#efede8] hover:text-[#1a1d24]'
              )}
            >
              {tab.label}{' '}
              <span
                className={cn(
                  'ml-1 tabular-nums',
                  activeFilter === tab.key ? 'text-blue-200' : 'text-[#8b909a]'
                )}
              >
                {counts[tab.key]}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {/* Leyenda sobria */}
          <div className="flex items-center gap-3 text-[11px] text-[#565b66]">
            <span className="inline-flex items-center gap-1">
              <span className="font-bold text-[#15803d]">✓</span> Aprobado
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#1d4ed8]" /> En revisión
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="font-bold text-[#b91c1c]">!</span> Corrección
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="text-[#b5b1a7]">—</span> Falta
            </span>
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-[#8b909a] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar docente…"
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-[#cfccc4] rounded-[5px] focus:outline-none focus:border-[#061266]"
            />
          </div>
        </div>
      </div>

      {/* Matriz de control documental */}
      <div className="bg-white border border-[#e2e0da] rounded-[6px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-[12px] border-collapse">
            <thead className="bg-[#f8f7f4] border-b border-[#e2e0da] text-[10px] font-semibold uppercase tracking-wide text-[#565b66]">
              <tr>
                <th className="px-3.5 py-2.5 text-left sticky left-0 bg-[#f8f7f4] z-10 min-w-[200px] border-r border-[#e2e0da]">
                  Docente
                </th>
                {DOC_COLUMNS.map(col => (
                  <th
                    key={col.type}
                    title={col.label}
                    className="px-2 py-2.5 text-center min-w-[54px] border-r border-[#efede8]"
                  >
                    {col.short}
                  </th>
                ))}
                <th className="px-3 py-2.5 text-center min-w-[68px] border-r border-[#efede8]">
                  Total
                </th>
                <th className="px-3 py-2.5 text-right min-w-[96px]">Expediente</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efede8]">
              {visibleTeachers.length === 0 ? (
                <tr>
                  <td colSpan={13} className="px-4 py-8 text-center text-xs text-[#6b7280]">
                    Sin docentes que coincidan con este filtro.
                  </td>
                </tr>
              ) : (
                visibleTeachers.map(t => (
                  <tr
                    key={t.id}
                    className="hover:bg-[#faf9f6] transition-colors"
                  >
                    <td className="px-3.5 py-2.5 sticky left-0 bg-white z-10 border-r border-[#e2e0da]">
                      <button
                        type="button"
                        onClick={() => setSelectedTeacherId(t.id)}
                        className="text-left group cursor-pointer"
                      >
                        <p className="font-medium text-[#1a1d24] group-hover:text-[#061266] group-hover:underline leading-tight">
                          {t.firstName} {t.lastName}
                        </p>
                        <p className="text-[11px] text-[#6b7280] leading-tight mt-0.5">
                          {t.email}
                        </p>
                      </button>
                    </td>

                    {DOC_COLUMNS.map(col => {
                      const doc = t.docByType.get(col.type);
                      const review = doc ? parseDocumentReview(doc.description) : null;
                      const tooltip = !doc
                        ? `${col.label}: Falta`
                        : review?.status === 'approved'
                          ? `${col.label}: Aprobado`
                          : review?.status === 'rejected'
                            ? `${col.label}: Corrección — ${review.note}`
                            : `${col.label}: Entregado (en revisión)`;

                      return (
                        <td
                          key={col.type}
                          onClick={() => setSelectedTeacherId(t.id)}
                          title={tooltip}
                          className={cn(
                            'px-2 py-2.5 text-center border-r border-[#efede8] cursor-pointer transition-colors',
                            review?.status === 'rejected' && 'bg-[#fef2f2]',
                            review?.status === 'approved' && 'bg-[#f0fdf4]/50'
                          )}
                        >
                          {!doc ? (
                            <span className="text-[#c4c1b8]">—</span>
                          ) : review?.status === 'approved' ? (
                            <span className="inline-flex items-center justify-center w-5 h-5 rounded text-[#15803d] font-bold">
                              ✓
                            </span>
                          ) : review?.status === 'rejected' ? (
                            <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-[#fee2e2] text-[#b91c1c] font-bold text-xs">
                              !
                            </span>
                          ) : (
                            <span className="inline-block w-2 h-2 rounded-full bg-[#1d4ed8]" />
                          )}
                        </td>
                      );
                    })}

                    <td className="px-3 py-2.5 text-center tabular-nums border-r border-[#efede8]">
                      <span
                        className={cn(
                          'font-semibold',
                          t.isComplete ? 'text-[#15803d]' : 'text-[#1a1d24]'
                        )}
                      >
                        {t.delivered}/10
                      </span>
                    </td>

                    <td className="px-3 py-2.5 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedTeacherId(t.id)}
                      >
                        Revisar
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de revisión detallada del docente seleccionado */}
      <Modal
        isOpen={Boolean(selectedTeacher)}
        onClose={() => {
          setSelectedTeacherId(null);
          setRejectingDocId(null);
        }}
        title={
          selectedTeacher
            ? `Expediente — ${selectedTeacher.firstName} ${selectedTeacher.lastName}`
            : 'Expediente'
        }
        size="xl"
      >
        {selectedTeacher && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#f8f7f4] p-3.5 rounded-[5px] border border-[#e2e0da]">
              <div className="text-xs space-y-0.5">
                <p className="text-[#565b66]">
                  Documentos entregados:{' '}
                  <strong className="text-[#1a1d24] tabular-nums">
                    {(selectedTeacher.documents || []).length} de 10
                  </strong>
                </p>
                <p className="text-[#6b7280]">{selectedTeacher.email}</p>
              </div>
              {(selectedTeacher.documents || []).length > 0 && (
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => handleDownloadZip(selectedTeacher)}
                  isLoading={isZipping}
                >
                  <Archive className="w-3.5 h-3.5" />
                  Descargar todo (.ZIP)
                </Button>
              )}
            </div>

            <div className="border border-[#e2e0da] rounded-[5px] overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#f8f7f4] border-b border-[#e2e0da] text-[#565b66] uppercase text-[10px] font-semibold">
                  <tr>
                    <th className="px-3 py-2.5">Documento</th>
                    <th className="px-3 py-2.5">Estado</th>
                    <th className="px-3 py-2.5">Archivo / Observación</th>
                    <th className="px-3 py-2.5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#efede8]">
                  {DOC_COLUMNS.map(col => {
                    const doc = (selectedTeacher.documents || []).find(
                      (d: any) => d.type === col.type
                    );
                    const review = doc ? parseDocumentReview(doc.description) : null;
                    const isBusy = doc && updatingDocId === doc.id;
                    const isRejecting = doc && rejectingDocId === doc.id;

                    return (
                      <React.Fragment key={col.type}>
                        <tr className={!doc ? 'bg-[#faf9f6]' : 'bg-white'}>
                          <td className="px-3 py-2.5 font-medium text-[#1a1d24]">
                            {col.label}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            {!doc ? (
                              <span className="inline-flex items-center gap-1 text-[#8b909a]">
                                <AlertCircle className="w-3.5 h-3.5" /> Falta
                              </span>
                            ) : review?.status === 'approved' ? (
                              <span className="inline-flex items-center gap-1 text-[#15803d] font-semibold">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Aprobado
                              </span>
                            ) : review?.status === 'rejected' ? (
                              <span className="inline-flex items-center gap-1 text-[#b91c1c] font-semibold">
                                <XCircle className="w-3.5 h-3.5" /> Corrección
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[#1d4ed8] font-medium">
                                <Clock className="w-3.5 h-3.5" /> En revisión
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 max-w-[230px]">
                            {doc ? (
                              <div className="flex flex-col">
                                <span className="truncate font-medium text-[#1a1d24]" title={doc.fileName}>
                                  {doc.fileName}
                                </span>
                                {review?.note && (
                                  <span
                                    className={`truncate mt-0.5 text-[11px] ${
                                      review.status === 'rejected'
                                        ? 'text-[#b91c1c] font-medium'
                                        : 'text-[#6b7280]'
                                    }`}
                                    title={review.note}
                                  >
                                    {review.note}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-[#b5b1a7]">—</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            {doc ? (
                              <div className="flex flex-wrap items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  disabled={Boolean(isBusy)}
                                  onClick={() =>
                                    handleReviewDocument(selectedTeacher.id, doc.id, 'approved')
                                  }
                                  className={cn(
                                    'inline-flex items-center gap-1 px-2 py-1 rounded-[4px] border text-[11px] font-medium cursor-pointer disabled:opacity-50',
                                    review?.status === 'approved'
                                      ? 'bg-[#15803d] text-white border-[#15803d]'
                                      : 'bg-white text-[#15803d] border-[#bbf7d0] hover:bg-[#f0fdf4]'
                                  )}
                                >
                                  {isBusy ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <Check className="w-3 h-3" />
                                  )}
                                  Aprobar
                                </button>
                                <button
                                  type="button"
                                  disabled={Boolean(isBusy)}
                                  onClick={() => {
                                    if (isRejecting) {
                                      setRejectingDocId(null);
                                    } else {
                                      setRejectingDocId(doc.id);
                                      setRejectionNote(
                                        review?.status === 'rejected' ? review.note : ''
                                      );
                                    }
                                  }}
                                  className={cn(
                                    'inline-flex items-center gap-1 px-2 py-1 rounded-[4px] border text-[11px] font-medium cursor-pointer disabled:opacity-50',
                                    review?.status === 'rejected'
                                      ? 'bg-[#b91c1c] text-white border-[#b91c1c]'
                                      : 'bg-white text-[#b91c1c] border-[#fecaca] hover:bg-[#fef2f2]'
                                  )}
                                >
                                  <XCircle className="w-3 h-3" />
                                  Corrección
                                </button>
                                <a
                                  href={doc.fileUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-[4px] border border-[#cfccc4] bg-white text-[#1a1d24] hover:bg-[#f6f5f2] text-[11px] font-medium"
                                >
                                  <Eye className="w-3 h-3 text-[#565b66]" />
                                  Ver
                                </a>
                                <a
                                  href={`${doc.fileUrl}?download=`}
                                  download={doc.fileName}
                                  className="inline-flex items-center px-2 py-1 rounded-[4px] border border-[#cfccc4] bg-white text-[#061266] hover:bg-[#f6f5f2]"
                                  title="Descargar"
                                >
                                  <Download className="w-3 h-3" />
                                </a>
                              </div>
                            ) : (
                              <span className="text-[#8b909a]">—</span>
                            )}
                          </td>
                        </tr>

                        {isRejecting && doc && (
                          <tr className="bg-[#fef2f2]">
                            <td colSpan={4} className="px-3 py-2.5">
                              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                                <input
                                  type="text"
                                  value={rejectionNote}
                                  onChange={e => setRejectionNote(e.target.value)}
                                  placeholder="Indica el motivo (ej. INE borrosa, falta reverso)…"
                                  maxLength={180}
                                  className="flex-1 text-xs px-2.5 py-1.5 border border-[#fca5a5] rounded-[4px] bg-white focus:outline-none focus:border-[#b91c1c]"
                                />
                                <Button
                                  size="sm"
                                  variant="danger"
                                  onClick={() =>
                                    handleReviewDocument(
                                      selectedTeacher.id,
                                      doc.id,
                                      'rejected',
                                      rejectionNote
                                    )
                                  }
                                  disabled={Boolean(isBusy)}
                                >
                                  Guardar
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setRejectingDocId(null)}
                                >
                                  Cancelar
                                </Button>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
