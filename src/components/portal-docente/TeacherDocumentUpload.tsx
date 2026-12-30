'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, FileText, Upload, ExternalLink, Loader2 } from 'lucide-react';
import { parseDocumentReview } from '@/lib/documentReview';

interface TeacherDocumentUploadProps {
  teacherId: string;
}

interface DocumentInfo {
  type: string;
  label: string;
  accepted: string;
  descriptionHint: string;
}

const REQUIRED_DOCUMENTS: DocumentInfo[] = [
  { type: 'CV', label: 'CV Actualizado', accepted: '.pdf,.doc,.docx', descriptionHint: 'Ej. CV José Manuel 2025' },
  { type: 'ACTA_NACIMIENTO', label: 'Acta de nacimiento actualizada', accepted: '.pdf,.doc,.docx', descriptionHint: 'Ej. Acta-Nacimiento-Jose' },
  { type: 'INE', label: 'INE (por ambos lados)', accepted: '.pdf,.doc,.docx', descriptionHint: 'Ej. INE-Ambos-Lados-Jose' },
  { type: 'COMPROBANTE_DOMICILIO', label: 'Comprobante de domicilio', accepted: '.pdf,.doc,.docx', descriptionHint: 'Ej. CFE-Enero-Jose' },
  { type: 'CONSTANCIA_FISCAL', label: 'Constancia de situación fiscal', accepted: '.pdf,.doc,.docx', descriptionHint: 'Ej. RFC-Jose-2025' },
  { type: 'CURP', label: 'CURP', accepted: '.pdf,.doc,.docx', descriptionHint: 'Ej. CURP-Actualizado-Jose' },
  { type: 'TITULO', label: 'Título', accepted: '.pdf,.doc,.docx', descriptionHint: 'Ej. Titulo-Licenciatura-Jose' },
  { type: 'CEDULA', label: 'Cédula', accepted: '.pdf,.doc,.docx', descriptionHint: 'Ej. Cedula-Estatal-Jose' },
  { type: 'REGISTRO_PROFESIONAL', label: 'Constancia de registro profesional Q. Roo', accepted: '.pdf,.doc,.docx', descriptionHint: 'Ej. Registro-QRoo-Jose' },
  { type: 'INFO_BANCO', label: 'Información de Banco', accepted: '.pdf,.doc,.docx', descriptionHint: 'Incluye Nombre, Cta, CLABE, Tarjeta, Banco' },
];

export function TeacherDocumentUpload({ teacherId }: TeacherDocumentUploadProps) {
  const router = useRouter();
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingType, setUploadingType] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadDocuments = async () => {
    try {
      const res = await fetch(`/api/teachers/${teacherId}/documents`);
      const data = await res.json();
      if (data.success) {
        setDocuments(data.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocuments();
  }, [teacherId]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>, docInfo: DocumentInfo) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const today = new Date().toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const description = `${docInfo.label} - ${today}`;

    setUploadingType(docInfo.type);
    setErrorMsg('');
    setSuccessMsg('');

    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', docInfo.type);
    formData.append('description', description);

    try {
      const res = await fetch(`/api/teachers/${teacherId}/documents`, {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();

      if (data.success) {
        setSuccessMsg(`Documento "${docInfo.label}" enviado correctamente a Coordinación.`);
        loadDocuments();
        router.refresh();
        setTimeout(() => setSuccessMsg(''), 4000);
      } else {
        setErrorMsg(`Error: ${data.error}`);
      }
    } catch (err) {
      setErrorMsg('Error de conexión al subir el documento.');
    } finally {
      setUploadingType(null);
      e.target.value = '';
    }
  };

  if (loading) {
    return <div className="text-center p-8 text-gray-500">Cargando tu expediente digital...</div>;
  }

  const uploadedCount = REQUIRED_DOCUMENTS.filter(req =>
    documents.some(d => d.type === req.type)
  ).length;
  const totalCount = REQUIRED_DOCUMENTS.length;
  const progressPercent = Math.round((uploadedCount / totalCount) * 100);

  return (
    <div className="bg-white p-5 rounded-[6px] border border-[#e2e0da] print:hidden">
      {/* Encabezado y Barra de Progreso del Expediente */}
      <div className="mb-5 pb-4 border-b border-[#eceae4] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-[15px] font-semibold text-[#181b20]">Documentación requerida</h2>
          <p className="text-[12px] text-[#5b6270] mt-0.5">
            Archivos en formato PDF o Word (máximo 10 MB por documento).
          </p>
        </div>

        <div className="bg-[#f8f7f4] border border-[#e2e0da] rounded-[5px] px-3.5 py-2.5 min-w-[210px] tabular-nums">
          <div className="flex items-center justify-between text-[12px] font-medium mb-1.5">
            <span className="text-[#181b20]">
              {uploadedCount} de {totalCount} entregados
            </span>
            <span className={uploadedCount === totalCount ? 'text-[#166534]' : 'text-[#061266]'}>
              {progressPercent}%
            </span>
          </div>
          <div className="w-full h-1.5 bg-[#e2e0da] rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                uploadedCount === totalCount ? 'bg-[#166534]' : 'bg-[#061266]'
              }`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-4 px-3.5 py-2.5 bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] rounded-[5px] text-[13px] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="mb-4 px-3.5 py-2.5 bg-[#f0fdf4] border border-[#bbf7d0] text-[#166534] rounded-[5px] text-[13px] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="divide-y divide-[#eceae4] border border-[#e2e0da] rounded-[5px]">
        {REQUIRED_DOCUMENTS.map(docInfo => {
          const uploadedDoc = documents.find(d => d.type === docInfo.type);
          const review = uploadedDoc ? parseDocumentReview(uploadedDoc.description) : null;
          const isUploading = uploadingType === docInfo.type;

          return (
            <div
              key={docInfo.type}
              className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                review?.status === 'rejected'
                  ? 'bg-[#fef2f2]/60'
                  : 'bg-white hover:bg-[#f8f7f4]'
              }`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <FileText className="w-4 h-4 shrink-0 text-[#5b6270]" />
                  <h3 className="font-medium text-[#181b20] text-[13px]">{docInfo.label}</h3>
                  {!uploadedDoc ? (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#b45309]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#b45309]" />
                      Pendiente
                    </span>
                  ) : review?.status === 'approved' ? (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#166534]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#166534]" />
                      Aprobado
                    </span>
                  ) : review?.status === 'rejected' ? (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#b91c1c]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#b91c1c]" />
                      Requiere corrección
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#061266]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#061266]" />
                      En revisión
                    </span>
                  )}
                </div>
                {review?.status === 'rejected' && review.note ? (
                  <p className="text-[12px] text-[#b91c1c] font-medium pl-6 mt-1">
                    Observación de Coordinación: {review.note}
                  </p>
                ) : review?.note ? (
                  <p className="text-[12px] text-[#5b6270] pl-6 mt-0.5">{review.note}</p>
                ) : null}
                {uploadedDoc && (
                  <a
                    href={uploadedDoc.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#061266] hover:underline mt-1 pl-6"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Ver archivo entregado
                  </a>
                )}
              </div>

              <div className="shrink-0">
                <label
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-[5px] text-[12px] font-medium transition-colors cursor-pointer ${
                    isUploading ? 'opacity-60 pointer-events-none' : ''
                  } ${
                    uploadedDoc
                      ? 'bg-white hover:bg-[#f8f7f4] text-[#181b20] border border-[#cfccc4]'
                      : 'bg-[#061266] hover:bg-[#0b1d8c] text-white'
                  }`}
                >
                  {isUploading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isUploading
                      ? 'Subiendo...'
                      : uploadedDoc
                        ? 'Sustituir'
                        : 'Subir archivo'}
                  </span>
                  <input
                    type="file"
                    accept={docInfo.accepted}
                    onChange={e => handleUpload(e, docInfo)}
                    disabled={isUploading}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
