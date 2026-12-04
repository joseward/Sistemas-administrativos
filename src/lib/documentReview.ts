export type DocumentReviewStatus = 'pending' | 'approved' | 'rejected';

export interface ParsedDocumentReview {
  status: DocumentReviewStatus;
  note: string;
}

const APPROVED_PREFIX = '[APROBADO]';
const REJECTED_PREFIX = '[CORRECCION]';

export function parseDocumentReview(description?: string | null): ParsedDocumentReview {
  const raw = (description || '').trim();
  if (raw.startsWith(APPROVED_PREFIX)) {
    return {
      status: 'approved',
      note: raw.slice(APPROVED_PREFIX.length).trim(),
    };
  }
  if (raw.startsWith(REJECTED_PREFIX)) {
    return {
      status: 'rejected',
      note: raw.slice(REJECTED_PREFIX.length).trim(),
    };
  }
  return {
    status: 'pending',
    note: raw,
  };
}

export function serializeDocumentReview(status: DocumentReviewStatus, note?: string): string {
  const cleanNote = (note || '').trim().slice(0, 180);
  if (status === 'approved') {
    return cleanNote ? `${APPROVED_PREFIX} ${cleanNote}` : APPROVED_PREFIX;
  }
  if (status === 'rejected') {
    return cleanNote ? `${REJECTED_PREFIX} ${cleanNote}` : `${REJECTED_PREFIX} Favor de volver a subir el documento legible.`;
  }
  return cleanNote;
}
