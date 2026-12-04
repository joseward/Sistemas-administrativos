import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { supabase, supabaseAdmin } from '@/lib/supabase';
import { jwtVerify } from 'jose';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret';
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB máximo por archivo

const ALLOWED_DOCUMENT_TYPES = new Set([
  'CV',
  'ACTA_NACIMIENTO',
  'INE',
  'COMPROBANTE_DOMICILIO',
  'CONSTANCIA_FISCAL',
  'CURP',
  'TITULO',
  'CEDULA',
  'REGISTRO_PROFESIONAL',
  'INFO_BANCO',
]);

const ALLOWED_EXTENSIONS = new Set(['pdf', 'doc', 'docx']);

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

// Verificar que el usuario autenticado tenga permiso sobre el expediente de este docente (Previene IDOR)
async function authorizeTeacherAccess(
  request: NextRequest,
  targetTeacherId: string
): Promise<{ authorized: boolean; status: number; error?: string }> {
  const token = request.cookies.get('auth-token')?.value;
  if (!token) {
    return { authorized: false, status: 401, error: 'No autorizado' };
  }

  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(JWT_SECRET));
    if (payload.role === 'admin') {
      return { authorized: true, status: 200 };
    }

    if (payload.role === 'docente' && payload.email) {
      const ownTeacher = await prisma.teacher.findFirst({
        where: { email: { equals: (payload.email as string).trim(), mode: 'insensitive' } },
        select: { id: true },
      });
      if (ownTeacher && ownTeacher.id === targetTeacherId) {
        return { authorized: true, status: 200 };
      }
    }

    return {
      authorized: false,
      status: 403,
      error: 'No tienes permiso para acceder al expediente de otro docente',
    };
  } catch {
    return { authorized: false, status: 401, error: 'Sesión inválida o expirada' };
  }
}

// GET /api/teachers/[id]/documents
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await authorizeTeacherAccess(request, params.id);
    if (!auth.authorized) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const documents = await prisma.teacherDocument.findMany({
      where: { teacherId: params.id },
      orderBy: { uploadedAt: 'desc' },
    });

    return NextResponse.json({ success: true, data: documents });
  } catch (error: any) {
    console.error('Error fetching documents:', error);
    return NextResponse.json(
      { success: false, error: 'Error al consultar documentos' },
      { status: 500 }
    );
  }
}

// POST /api/teachers/[id]/documents
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const teacherId = params.id;
    const auth = await authorizeTeacherAccess(request, teacherId);
    if (!auth.authorized) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File;
    const type = (formData.get('type') as string)?.trim();
    const rawDescription = ((formData.get('description') as string) || '').trim();
    const description = rawDescription.slice(0, 200);

    if (!file || !type) {
      return NextResponse.json(
        { success: false, error: 'Archivo y tipo son requeridos' },
        { status: 400 }
      );
    }

    // 1. Validar que el tipo de documento esté en la lista blanca (previene Path Traversal)
    if (!ALLOWED_DOCUMENT_TYPES.has(type)) {
      return NextResponse.json(
        { success: false, error: 'Tipo de documento no permitido' },
        { status: 400 }
      );
    }

    // 2. Validar tamaño máximo del archivo (10 MB)
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: 'El archivo excede el tamaño máximo permitido de 10 MB.',
        },
        { status: 400 }
      );
    }

    // 3. Validar MIME type y extensión real del archivo
    const rawExt = (file.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!ALLOWED_MIME_TYPES.has(file.type) || !ALLOWED_EXTENSIONS.has(rawExt)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Formato inválido. Solo se permiten archivos PDF o Word (.pdf, .doc, .docx)',
        },
        { status: 400 }
      );
    }

    const teacher = await prisma.teacher.findUnique({
      where: { id: teacherId },
    });

    if (!teacher) {
      return NextResponse.json(
        { success: false, error: 'Docente no encontrado' },
        { status: 404 }
      );
    }

    const safeFileName = file.name.replace(/[^\w.\- ()áéíóúÁÉÍÓÚñÑ]/g, '_').slice(0, 120);
    const storageFileName = `${type}-${Date.now()}.${rawExt}`;
    const filePath = `${teacherId}/${storageFileName}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await supabaseAdmin.storage
      .from('teacher-documents')
      .upload(filePath, buffer, {
        contentType: file.type,
        upsert: true,
      });

    if (uploadError) {
      throw new Error(`Error subiendo archivo: ${uploadError.message}`);
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from('teacher-documents').getPublicUrl(filePath);

    const existingDoc = await prisma.teacherDocument.findUnique({
      where: {
        teacherId_type: {
          teacherId: teacherId,
          type: type,
        },
      },
    });

    let document;
    if (existingDoc) {
      document = await prisma.teacherDocument.update({
        where: { id: existingDoc.id },
        data: {
          fileUrl: publicUrl,
          fileName: safeFileName,
          description: description,
        },
      });

      const oldFilePath = existingDoc.fileUrl.split('/teacher-documents/')[1];
      if (oldFilePath) {
        await supabaseAdmin.storage.from('teacher-documents').remove([oldFilePath]);
      }
    } else {
      document = await prisma.teacherDocument.create({
        data: {
          teacherId: teacherId,
          type: type,
          fileUrl: publicUrl,
          fileName: safeFileName,
          description: description,
        },
      });
    }

    return NextResponse.json({ success: true, data: document });
  } catch (error: any) {
    console.error('Error uploading document:', error);
    return NextResponse.json(
      { success: false, error: 'No se pudo procesar el documento' },
      { status: 500 }
    );
  }
}

// PATCH /api/teachers/[id]/documents — Revisión administrativa (Aprobado / Corrección / Pendiente)
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const token = request.cookies.get('auth-token')?.value;
    if (!token) {
      return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });
    }

    try {
      const { payload } = await jwtVerify(token, new TextEncoder().encode(JWT_SECRET));
      if (payload.role !== 'admin') {
        return NextResponse.json(
          { success: false, error: 'Solo administradores pueden validar documentos' },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json({ success: false, error: 'Sesión inválida' }, { status: 401 });
    }

    const body = await request.json();
    const { documentId, status, note } = body;

    if (!documentId || !['pending', 'approved', 'rejected'].includes(status)) {
      return NextResponse.json(
        { success: false, error: 'Se requiere documentId y un estado válido' },
        { status: 400 }
      );
    }

    const existing = await prisma.teacherDocument.findFirst({
      where: { id: documentId, teacherId: params.id },
    });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Documento no encontrado' },
        { status: 404 }
      );
    }

    const cleanNote = typeof note === 'string' ? note.trim().slice(0, 180) : '';
    let newDescription = cleanNote;
    if (status === 'approved') {
      newDescription = cleanNote ? `[APROBADO] ${cleanNote}` : '[APROBADO]';
    } else if (status === 'rejected') {
      newDescription = cleanNote
        ? `[CORRECCION] ${cleanNote}`
        : '[CORRECCION] Favor de volver a subir el documento legible.';
    }

    const updated = await prisma.teacherDocument.update({
      where: { id: existing.id },
      data: { description: newDescription },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error('Error reviewing document:', error);
    return NextResponse.json(
      { success: false, error: 'No se pudo actualizar la revisión del documento' },
      { status: 500 }
    );
  }
}
