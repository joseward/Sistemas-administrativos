'use client';

import React, { useState } from 'react';
import { Button, Modal } from '@/components/ui';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import {
  Download,
  CheckCircle2,
  AlertCircle,
  Eye,
  Archive,
  XCircle,
  Clock,
  Check,
  Loader2,
} from 'lucide-react';
import { parseDocumentReview, type DocumentReviewStatus } from '@/lib/documentReview';
import { showToast } from '@/components/ui/ToastProvider';

interface DocumentManagementProps {
  teacher: any;
  requiredDocs: number;
}

const REQUIRED_DOCUMENTS = [
  { type: 'CV', label: 'CV Actualizado' },
  { type: 'ACTA_NACIMIENTO', label: 'Acta de nacimiento' },
  { type: 'INE', label: 'INE (por ambos lados)' },
  { type: 'COMPROBANTE_DOMICILIO', label: 'Comprobante de domicilio' },
  { type: 'CONSTANCIA_FISCAL', label: 'Constancia de situación fiscal' },
  { type: 'CURP', label: 'CURP' },
  { type: 'TITULO', label: 'Título' },
  { type: 'CEDULA', label: 'Cédula' },
  { type: 'REGISTRO_PROFESIONAL', label: 'Registro profesional Q. Roo' },
  { type: 'INFO_BANCO', label: 'Información de Banco' },
];

export function DocumentManagement({ teacher, requiredDocs }: DocumentManagementProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [documents, setDocuments] = useState<any[]>(teacher.documents || []);
  const [updatingDocId, setUpdatingDocId] = useState<string | null>(null);
  const [rejectingDocId, setRejectingDocId] = useState<string | null>(null);
  const [rejectionNote, setRejectionNote] = useState('');

  const handleReviewDocument = async (
    docId: string,
    status: DocumentReviewStatus,
    note?: string
  ) => {
    setUpdatingDocId(docId);
    try {
      const res = await fetch(`/api/teachers/${teacher.id}/documents`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentId: docId, status, note }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || 'No se pudo actualizar el estado del documento.', 'error');
        return;
      }
      setDocuments(prev => prev.map(d => (d.id === docId ? data.data : d)));
      setRejectingDocId(null);
      setRejectionNote('');
      showToast(
        status === 'approved'
          ? 'Documento marcado como Aprobado.'
          : status === 'rejected'
            ? 'Documento marcado para corrección.'
            : 'Documento puesto en revisión.',
        'success'
      );
    } catch {
      showToast('Error de conexión al guardar la revisión.', 'error');
    } finally {
      setUpdatingDocId(null);
    }
  };

  const handleDownloadAll = async () => {
    if (documents.length === 0) return;

    setIsZipping(true);
    try {
      const zip = new JSZip();

      const downloadPromises = documents.map(async (doc: any) => {
        try {
          const response = await fetch(doc.fileUrl);
          if (response.ok) {
            const blob = await response.blob();
            const extension = doc.fileName.split('.').pop() || 'pdf';
            const safeName = `${doc.type}_${teacher.lastName}_${teacher.firstName}.${extension}`.replace(
              /\s+/g,
              '_'
            );
            zip.file(safeName, blob);
          }
        } catch (error) {
          console.error(`Error descargando ${doc.fileName}:`, error);
        }
      });

      await Promise.all(downloadPromises);

      const content = await zip.generateAsync({ type: 'blob' });
      saveAs(content, `Expediente_${teacher.lastName}_${teacher.firstName}.zip`.replace(/\s+/g, '_'));
      showToast('Expediente descargado en archivo .ZIP.', 'success');
    } catch (error) {
      console.error('Error generando el ZIP:', error);
      showToast('Hubo un error al generar el archivo ZIP.', 'error');
    } finally {
      setIsZipping(false);
    }
  };

  const approvedCount = documents.filter(
    d => parseDocumentReview(d.description).status === 'approved'
  ).length;
  const rejectedCount = documents.filter(
    d => parseDocumentReview(d.description).status === 'rejected'
  ).length;

  return (
    <>
      <div className="flex items-center justify-end gap-2">
        <Button variant="secondary" onClick={() => setIsOpen(true)} className="text-xs">
          Ver y Validar
        </Button>
      </div>

      <Modal
        isOpen={isOpen}
        onClose={() => {
          setIsOpen(false);
          setRejectingDocId(null);
        }}
        title={`Expediente: ${teacher.firstName} ${teacher.lastName}`}
        size="xl"
      >
        <div className="p-2 space-y-4">
          <div className="flex flex-wrap justify-between items-center gap-3 bg-gray-50 p-3.5 rounded-xl border border-gray-200">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase">Progreso de entrega</p>
              <p className="text-2xl font-bold text-[#061266]">
                {documents.length}{' '}
                <span className="text-sm font-normal text-gray-500">de {requiredDocs} entregados</span>
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-1 text-xs">
                <span className="text-emerald-700 font-semibold">{approvedCount} aprobados</span>
                {rejectedCount > 0 && (
                  <span className="text-rose-700 font-semibold">· {rejectedCount} con corrección</span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {documents.length >= requiredDocs ? (
                <span className="px-3 py-1 bg-emerald-100 text-emerald-800 rounded-full text-xs font-bold">
                  Expediente Completo
                </span>
              ) : (
                <span className="px-3 py-1 bg-orange-100 text-orange-800 rounded-full text-xs font-bold">
                  Incompleto ({requiredDocs - documents.length} faltantes)
                </span>
              )}
              {documents.length > 0 && (
                <Button
                  variant="primary"
                  onClick={handleDownloadAll}
                  isLoading={isZipping}
                  className="text-xs flex items-center gap-1.5"
                >
                  <Archive className="w-4 h-4" />
                  Descargar .ZIP
                </Button>
              )}
            </div>
          </div>

          <div className="border border-gray-200 rounded-xl overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="p-3 font-semibold text-gray-700">Documento Requerido</th>
                  <th className="p-3 font-semibold text-gray-700">Revisión</th>
                  <th className="p-3 font-semibold text-gray-700">Archivo / Observación</th>
                  <th className="p-3 font-semibold text-gray-700 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {REQUIRED_DOCUMENTS.map(req => {
                  const doc = documents.find((d: any) => d.type === req.type);
                  const review = doc ? parseDocumentReview(doc.description) : null;
                  const isBusy = doc && updatingDocId === doc.id;
                  const isRejecting = doc && rejectingDocId === doc.id;

                  return (
                    <React.Fragment key={req.type}>
                      <tr className={doc ? 'bg-white' : 'bg-red-50/30'}>
                        <td className="p-3 font-medium text-gray-900">{req.label}</td>
                        <td className="p-3">
                          {!doc ? (
                            <span className="inline-flex items-center gap-1 text-red-600 text-xs font-semibold">
                              <AlertCircle className="w-3.5 h-3.5 text-red-500" />
                              Falta
                            </span>
                          ) : review?.status === 'approved' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Aprobado
                            </span>
                          ) : review?.status === 'rejected' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-xs font-bold">
                              <XCircle className="w-3.5 h-3.5" />
                              Corrección
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold">
                              <Clock className="w-3.5 h-3.5" />
                              En revisión
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-gray-600 text-xs max-w-[230px]">
                          {doc ? (
                            <div className="flex flex-col">
                              <span className="truncate font-medium text-gray-800" title={doc.fileName}>
                                {doc.fileName}
                              </span>
                              {review?.note && (
                                <span
                                  className={`truncate mt-0.5 ${
                                    review.status === 'rejected'
                                      ? 'text-rose-600 font-semibold'
                                      : 'text-gray-400 italic'
                                  }`}
                                  title={review.note}
                                >
                                  {review.note}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          {doc ? (
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={Boolean(isBusy)}
                                onClick={() => handleReviewDocument(doc.id, 'approved')}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded border transition-colors cursor-pointer disabled:opacity-50 ${
                                  review?.status === 'approved'
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                }`}
                                title="Marcar documento como aprobado"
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
                                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded border transition-colors cursor-pointer disabled:opacity-50 ${
                                  review?.status === 'rejected'
                                    ? 'bg-rose-600 text-white border-rose-600'
                                    : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                                }`}
                                title="Solicitar corrección con observación"
                              >
                                <XCircle className="w-3 h-3" />
                                Corrección
                              </button>
                              <a
                                href={doc.fileUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs font-medium bg-white text-gray-700 hover:bg-gray-50 border border-gray-200 rounded transition-colors"
                                title="Ver en el navegador"
                              >
                                <Eye className="w-3.5 h-3.5 text-gray-500" />
                                Ver
                              </a>
                              <a
                                href={`${doc.fileUrl}?download=`}
                                download={doc.fileName}
                                className="inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs font-medium bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded transition-colors"
                                title="Descargar"
                              >
                                <Download className="w-3.5 h-3.5 text-blue-600" />
                              </a>
                            </div>
                          ) : (
                            <span className="text-gray-400 text-xs">No disponible</span>
                          )}
                        </td>
                      </tr>

                      {isRejecting && doc && (
                        <tr className="bg-rose-50/70">
                          <td colSpan={4} className="px-4 py-3">
                            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                              <input
                                type="text"
                                value={rejectionNote}
                                onChange={e => setRejectionNote(e.target.value)}
                                placeholder="Motivo de corrección (ej. INE borrosa, falta reverso, documento vencido)..."
                                maxLength={180}
                                className="flex-1 text-xs px-3 py-2 border border-rose-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-rose-400"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  handleReviewDocument(doc.id, 'rejected', rejectionNote)
                                }
                                disabled={Boolean(isBusy)}
                                className="px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                              >
                                Guardar observación
                              </button>
                              <button
                                type="button"
                                onClick={() => setRejectingDocId(null)}
                                className="px-3 py-2 rounded-lg bg-white border border-gray-300 text-gray-600 text-xs font-semibold cursor-pointer"
                              >
                                Cancelar
                              </button>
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
      </Modal>
    </>
  );
}
