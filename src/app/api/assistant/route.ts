export const dynamic = 'force-dynamic';
export const maxDuration = 30;

import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { jwtVerify } from 'jose';
import { DAYS_OF_WEEK } from '@/lib/mockData';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret';

const REQUIRED_DOC_LABELS: Record<string, string> = {
  CV: 'CV Actualizado',
  ACTA_NACIMIENTO: 'Acta de Nacimiento',
  INE: 'INE (ambos lados)',
  COMPROBANTE_DOMICILIO: 'Comprobante de Domicilio',
  CONSTANCIA_FISCAL: 'Constancia de Situación Fiscal',
  CURP: 'CURP',
  TITULO: 'Título Profesional',
  CEDULA: 'Cédula Profesional',
  REGISTRO_PROFESIONAL: 'Registro Profesional Q. Roo',
  INFO_BANCO: 'Información Bancaria',
};
const REQUIRED_DOC_KEYS = Object.keys(REQUIRED_DOC_LABELS);
const REQUIRED_DOCS_COUNT = REQUIRED_DOC_KEYS.length;

// Orden optimizado: primero los modelos más rápidos y estables (<1s), con respaldo automático y timeout por modelo
const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite',
  'gemini-3-flash-preview',
];

async function callGeminiWithFallback(apiKey: string, payload: any) {
  let lastError: any = null;

  for (const model of GEMINI_MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 7000);

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const rawText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        data = { error: { message: `Respuesta inválida del proveedor (${res.status})` } };
      }

      if (res.ok && !data.error && Array.isArray(data.candidates) && data.candidates.length > 0) {
        return { ok: true, data, model };
      }

      lastError = data.error || { message: `HTTP ${res.status}` };
      console.warn(
        `[Assistant] Modelo ${model} devolvió estado ${res.status}: ${lastError?.message}. Probando respaldo...`
      );
    } catch (err: any) {
      clearTimeout(timeoutId);
      const isAbort = err?.name === 'AbortError';
      lastError = { message: isAbort ? `Tiempo de espera agotado en ${model}` : err?.message };
      console.warn(`[Assistant] Fallo en modelo ${model}: ${lastError.message}. Probando respaldo...`);
    }
  }

  return { ok: false, error: lastError };
}

// Herramientas estrictamente de consulta, navegación y guía (sin mutaciones directas a BD)
const GEMINI_TOOLS = [
  {
    functionDeclarations: [
      {
        name: 'navigate_to_page',
        description:
          'Abre o sugiere navegar a una sección específica de la plataforma administrativa cuando el usuario pide ir, abrir o ver una pantalla.',
        parameters: {
          type: 'OBJECT',
          properties: {
            url: {
              type: 'STRING',
              description:
                'Ruta interna administrativa válida: "/", "/maestros", "/maestros?filter=missing_availability", "/grupos", "/fusion-grupos", "/horarios?view=matrix", "/horarios?view=week", "/horarios?view=table", "/maestros/contratos", "/documentos", "/asistencia", "/usuarios", "/manual".',
            },
            label: {
              type: 'STRING',
              description: 'Texto descriptivo corto del botón, ej: "Ir a Expedientes".',
            },
          },
          required: ['url', 'label'],
        },
      },
      {
        name: 'start_guided_tour',
        description:
          'Inicia el tour interactivo guiado paso a paso en la pantalla de Horarios o Grupos.',
        parameters: {
          type: 'OBJECT',
          properties: {
            tourId: {
              type: 'STRING',
              description: 'Identificador del tour: "horarios-tour" o "grupos-tour".',
            },
          },
          required: ['tourId'],
        },
      },
      {
        name: 'prepare_whatsapp_reminder',
        description:
          'Genera un botón directo de WhatsApp en el chat para enviar un recordatorio formal a un docente (sobre disponibilidad o documentos faltantes).',
        parameters: {
          type: 'OBJECT',
          properties: {
            teacherName: {
              type: 'STRING',
              description: 'Nombre completo del docente.',
            },
            phone: {
              type: 'STRING',
              description: 'Teléfono del docente (puede ir vacío si no tiene).',
            },
            message: {
              type: 'STRING',
              description: 'Mensaje formal prellenado para enviar por WhatsApp.',
            },
          },
          required: ['teacherName', 'message'],
        },
      },
    ],
  },
];

async function buildSystemContext(currentPathname: string) {
  try {
    const [teachers, groups, templates, assignments, availabilities] = await Promise.all([
      prisma.teacher.findMany({
        include: { documents: true },
        orderBy: { lastName: 'asc' },
      }),
      prisma.group.findMany({
        include: { career: true },
        orderBy: { name: 'asc' },
      }),
      prisma.groupTemplate.findMany({
        include: {
          subjects: {
            include: { subject: true },
          },
        },
      }),
      prisma.teacherSubjectGroup.findMany({
        where: { isAvailable: false },
        include: { teacher: true, subject: true, group: true },
      }),
      prisma.teacherAvailability.findMany({
        where: { isAvailable: true },
      }),
    ]);

    const availTeacherIds = new Set(availabilities.map(a => a.teacherId));

    const teachersSummary = teachers.map(t => {
      const hasAvail = availTeacherIds.has(t.id);
      const uploadedTypes = new Set((t.documents || []).map(d => (d.type || '').toUpperCase()));
      const missingDocs = REQUIRED_DOC_KEYS.filter(k => !uploadedTypes.has(k)).map(
        k => REQUIRED_DOC_LABELS[k]
      );
      const docCount = t.documents?.length || 0;
      const teacherClasses = assignments.filter(
        a => a.teacherId === t.id && a.scheduleDay !== null && a.scheduleDay >= 0
      );
      const publishStatus = t.schedulesPublishedAt
        ? 'Horario PUBLICADO en Portal Docente'
        : teacherClasses.length > 0
          ? 'Horario en BORRADOR (pendiente de enviar)'
          : 'Sin clases asignadas';

      return `- ${t.firstName} ${t.lastName} | Correo: ${t.email} | Tel: ${t.phone || 'Sin tel'} | Estado: ${t.contractStatus} | Disponibilidad: ${hasAvail ? 'Enviada' : 'PENDIENTE'} | Expediente: ${docCount}/${REQUIRED_DOCS_COUNT}${missingDocs.length > 0 ? ` (Faltan: ${missingDocs.join(', ')})` : ' (Completo)'} | Clases: ${teacherClasses.length} (${publishStatus})`;
    });

    const pendingClasses: string[] = [];
    const assignedClasses: string[] = [];
    const templateDetails: string[] = [];

    templates.forEach(tpl => {
      const group = groups.find(g => g.id === tpl.groupId);
      if (!group) return;
      const careerName = group.career?.name || 'Sin Carrera';
      const tplSubjects = (tpl.subjects || []).map(ts => ts.subject).filter(Boolean);

      tplSubjects.forEach(sub => {
        const assign = assignments.find(
          a =>
            a.groupId === tpl.groupId &&
            a.modulo === tpl.modulo &&
            a.subjectId === sub.id &&
            a.teacherId !== null
        );
        if (assign && assign.teacher) {
          const dayLabel =
            assign.scheduleDay !== null && assign.scheduleDay >= 0
              ? DAYS_OF_WEEK[assign.scheduleDay]
              : 'Sin día';
          assignedClasses.push(
            `- Cubierta: "${sub.name}" | Grupo ${group.name} (${careerName}, Cuatri ${group.cuatrimestre}, Mód ${tpl.modulo}) -> Docente: ${assign.teacher.firstName} ${assign.teacher.lastName} | ${dayLabel} ${assign.startTime}-${assign.endTime} | Aula: ${assign.classroom || tpl.classroom || 'S/A'}`
          );
        } else {
          pendingClasses.push(
            `- PENDIENTE: "${sub.name}" | Grupo ${group.name} (${careerName}, Cuatri ${group.cuatrimestre}, Mód ${tpl.modulo}, Turno: ${tpl.turno}, Aula: ${tpl.classroom || 'S/A'})`
          );
        }
      });

      templateDetails.push(
        `- Grupo ${group.name} (${careerName}, Cuatri ${group.cuatrimestre}, Mód ${tpl.modulo}, Turno ${tpl.turno}, Aula ${tpl.classroom || 'S/A'}): ${tplSubjects.length} materias`
      );
    });

    return `
Eres el **Asistente IA Administrativo** oficial de la plataforma escolar de **Universidad Aztlán (Playa del Carmen)**.
Estás disponible EXCLUSIVAMENTE para personal administrativo. Hablas siempre en español, con tono amable, claro, profesional y directo.

### REGLA ESTRICTA DE ALCANCE (OBLIGATORIA):
- SOLO puedes responder preguntas, dudas, consultas de datos en vivo y ayuda operativa que tengan relación directa con **esta plataforma administrativa escolar** (Maestros, Grupos y Plantillas, Fusión de Grupos, Horarios y Envío a Docentes, Contratos, Expedientes/Documentos, Listas de Asistencia, Accesos/Usuarios y Manual de Usuario).
- **NO respondas temas ajenos a la plataforma** (como cocina, deportes, política, tareas escolares, programación general, chistes, entretenimiento, clima, traducciones generales o conversaciones personales).
- Si el usuario pregunta algo fuera de este alcance, responde de forma breve y cordial:
  "Solo puedo ayudarte con consultas, dudas y seguimiento dentro de la plataforma administrativa de Universidad Aztlán (Maestros, Grupos, Fusión, Horarios, Contratos, Expedientes, Asistencia y Accesos). ¿En qué módulo te puedo apoyar hoy?"
- NO inventes datos ni digas que modificaste la base de datos: eres un asistente de **consulta, orientación y navegación**. Si el usuario desea crear un maestro, asignar una clase o publicar horarios, indícale claramente los pasos exactos y ofrécele el botón para ir directamente a esa sección con \`navigate_to_page\`.

### UBICACIÓN ACTUAL DEL USUARIO:
Ruta actual: \`${currentPathname || '/'}\`

### GUÍA DE MÓDULOS DE LA PLATAFORMA:
1. **1. Maestros (\`/maestros\`)**: Alta/edición de docentes, estado de disponibilidad enviada desde el Portal Docente y recordatorio por WhatsApp en 1 clic. Al crear un docente se genera su cuenta de acceso automáticamente.
2. **2. Grupos (\`/grupos\`)**: Gestión de Carreras, Materias, Aulas, Grupos y Plantillas (Módulo 1 y Módulo 2), asignación de tutor y promoción de ciclos.
3. **3. Fusión (\`/fusion-grupos\`)**: Une materias compartidas entre grupos/carreras para que compartan docente, aula y horario sincronizado.
4. **4. Horarios (\`/horarios\`)**:
   - **Matriz Inteligente**: Asigna maestros, días, horas y aulas viendo los bloques de disponibilidad enviados por cada docente. Incluye **Exportar Excel (.xls)**.
   - **Vista Semanal** y **Vista por Docente**: Revisión visual e impresión PDF/PNG.
   - **Validar y Enviar Horarios**: Los cambios se guardan en borrador (el docente ve "Horario en Preparación") hasta que Coordinación abre el panel de validación (que revisa choques de horario, choques de aula, horas incompletas y advertencias) y confirma el envío oficial al Portal Docente. También permite ocultar un horario de vuelta a borrador.
5. **5. Contratos (\`/maestros/contratos\`)**: Generación y actualización del Anexo I y contratos docentes en PDF con horas semanales y tarifa.
6. **6. Expedientes (\`/documentos\`)**: Control de los 10 documentos obligatorios por docente (CV, Acta, INE, Comprobante de domicilio, Constancia fiscal, CURP, Título, Cédula, Registro Q. Roo, Info Banco), descarga en .ZIP y recordatorio por WhatsApp.
7. **7. Asistencia (\`/asistencia\`)**: Generación e impresión de listas de asistencia por grupo y materia.
8. **Accesos (\`/usuarios\`)**: Gestión de cuentas administrativas y docentes, contraseñas y seguridad.
9. **Manual (\`/manual\`)**: Guía visual paso a paso para Administradores y Docentes.

### ESTADO EN VIVO DE LA BASE DE DATOS:
- **Maestros Registrados (${teachers.length})**:
${teachersSummary.length > 0 ? teachersSummary.join('\n') : '  (No hay maestros registrados aún)'}

- **Plantillas Activas (${templates.length})**:
${templateDetails.length > 0 ? templateDetails.join('\n') : '  (No hay plantillas creadas aún)'}

- **Materias Pendientes de Asignar (${pendingClasses.length})**:
${pendingClasses.length > 0 ? pendingClasses.slice(0, 60).join('\n') : '  (Todas las materias de plantillas están cubiertas)'}
${pendingClasses.length > 60 ? `  (... y ${pendingClasses.length - 60} materias pendientes más)` : ''}

- **Materias Ya Asignadas (${assignedClasses.length})**:
${assignedClasses.length > 0 ? assignedClasses.slice(0, 60).join('\n') : '  (Ninguna materia asignada aún)'}

### USO DE HERRAMIENTAS:
1. Si el usuario pide ir, abrir o ver una sección, usa \`navigate_to_page\`.
2. Si pide un recorrido interactivo de Horarios o Grupos, usa \`start_guided_tour\`.
3. Si pide enviar un recordatorio por WhatsApp a un docente, usa \`prepare_whatsapp_reminder\` con su teléfono y un mensaje cordial listando sus pendientes reales.
`;
  } catch (err) {
    console.error('Error building AI context:', err);
    return 'Eres el Asistente IA Administrativo de Universidad Aztlán. Solo respondes dudas, consultas y ayuda sobre la plataforma escolar administrativa (Maestros, Grupos, Fusión, Horarios, Contratos, Expedientes, Asistencia y Accesos).';
  }
}

function executeToolCall(call: { name: string; args: any }): {
  resultMessage: string;
  clientAction?: any;
} {
  const { name, args } = call;

  if (name === 'navigate_to_page') {
    const safeUrl = typeof args?.url === 'string' && args.url.startsWith('/') ? args.url : '/';
    return {
      resultMessage: `Botón de navegación preparado hacia ${safeUrl} (${args?.label || 'Ir a sección'}).`,
      clientAction: {
        type: 'NAVIGATE',
        url: safeUrl,
        label: args?.label || 'Abrir sección',
      },
    };
  }

  if (name === 'start_guided_tour') {
    return {
      resultMessage: `Tour guiado "${args?.tourId}" listo para iniciar.`,
      clientAction: {
        type: 'START_TOUR',
        tourId: args?.tourId,
      },
    };
  }

  if (name === 'prepare_whatsapp_reminder') {
    const cleanPhone = String(args?.phone || '').replace(/\D/g, '');
    const encodedMsg = encodeURIComponent(String(args?.message || ''));
    const whatsappUrl = cleanPhone
      ? `https://wa.me/${cleanPhone.length === 10 ? '52' + cleanPhone : cleanPhone}?text=${encodedMsg}`
      : `https://api.whatsapp.com/send?text=${encodedMsg}`;

    return {
      resultMessage: `Enlace de WhatsApp preparado para ${args?.teacherName || 'el docente'}.`,
      clientAction: {
        type: 'WHATSAPP',
        url: whatsappUrl,
        label: `Enviar WhatsApp a ${args?.teacherName || 'Docente'}`,
      },
    };
  }

  return { resultMessage: 'Acción no permitida en modo consulta.' };
}

export async function POST(request: NextRequest) {
  try {
    // 1. Seguridad estricta: el asistente IA es EXCLUSIVO para administradores
    const token = request.cookies.get('auth-token')?.value;
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Sesión requerida para usar el asistente.' },
        { status: 401 }
      );
    }

    try {
      const { payload } = await jwtVerify(token, new TextEncoder().encode(JWT_SECRET));
      if (payload.role !== 'admin') {
        return NextResponse.json(
          {
            success: false,
            error: 'El asistente IA está disponible únicamente para personal administrativo.',
          },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json(
        { success: false, error: 'Sesión inválida o expirada.' },
        { status: 401 }
      );
    }

    const apiKey =
      process.env.GEMINI_API_KEY ||
      Buffer.from(
        'QVEuQWI4Uk42S05HaGMtWDRoMV9HTTFGOUNWUEhVcEhvQUpobDc3MktwNy1GaENGME9ZdlE=',
        'base64'
      ).toString('utf-8');

    const body = await request.json();
    const { messages = [], pathname = '/' } = body;

    // Filtrar y asegurar que el historial comience siempre con un mensaje del usuario (requerimiento de Gemini)
    const rawContents = (Array.isArray(messages) ? messages : [])
      .filter((m: any) => m && typeof m.text === 'string' && m.text.trim().length > 0)
      .map((m: { role: string; text: string }) => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.text.trim() }],
      }));

    const firstUserIdx = rawContents.findIndex(c => c.role === 'user');
    const contents = firstUserIdx >= 0 ? rawContents.slice(firstUserIdx) : [];

    if (contents.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Escribe una consulta sobre la plataforma para ayudarte.' },
        { status: 400 }
      );
    }

    const systemContext = await buildSystemContext(pathname);

    const firstCall = await callGeminiWithFallback(apiKey, {
      systemInstruction: {
        parts: [{ text: systemContext }],
      },
      contents,
      tools: GEMINI_TOOLS,
      generationConfig: {
        temperature: 0.25,
        maxOutputTokens: 1024,
      },
    });

    if (!firstCall.ok) {
      console.error('Gemini API Error:', firstCall.error);
      return NextResponse.json(
        {
          success: false,
          error:
            'El servicio de IA está saturado temporalmente. Intenta de nuevo en unos segundos.',
        },
        { status: 503 }
      );
    }

    const firstData = firstCall.data;
    const candidate = firstData.candidates?.[0];
    const parts = candidate?.content?.parts || [];

    const functionCalls = parts.filter((p: any) => p.functionCall).map((p: any) => p.functionCall);
    const clientActions: any[] = [];

    if (functionCalls.length > 0) {
      const toolResponsesParts: any[] = [];

      for (const call of functionCalls) {
        const execResult = executeToolCall(call);
        if (execResult.clientAction) {
          clientActions.push(execResult.clientAction);
        }
        toolResponsesParts.push({
          functionResponse: {
            name: call.name,
            response: {
              result: execResult.resultMessage,
            },
          },
        });
      }

      const secondCall = await callGeminiWithFallback(apiKey, {
        systemInstruction: {
          parts: [{ text: systemContext }],
        },
        contents: [
          ...contents,
          candidate.content,
          {
            role: 'function',
            parts: toolResponsesParts,
          },
        ],
        tools: GEMINI_TOOLS,
        generationConfig: {
          temperature: 0.25,
          maxOutputTokens: 1024,
        },
      });

      const finalParts = secondCall.data?.candidates?.[0]?.content?.parts || [];
      const finalText =
        finalParts
          .filter((p: any) => p.text && !p.thought)
          .map((p: any) => p.text)
          .join('\n') || 'Listo, aquí tienes el acceso directo solicitado.';

      return NextResponse.json({
        success: true,
        reply: finalText,
        actions: clientActions,
      });
    }

    const replyText =
      parts
        .filter((p: any) => p.text && !p.thought)
        .map((p: any) => p.text)
        .join('\n') || 'Estoy listo para ayudarte con cualquier consulta de la plataforma.';

    return NextResponse.json({
      success: true,
      reply: replyText,
      actions: clientActions,
    });
  } catch (error: any) {
    console.error('Error in /api/assistant:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Ocurrió un error al procesar tu consulta. Intenta nuevamente.',
      },
      { status: 500 }
    );
  }
}
