'use client';

import React, { useState, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  BookOpen,
  Users,
  Calendar,
  GraduationCap,
  Link2,
  FileSignature,
  FolderOpen,
  CheckSquare,
  Shield,
  Sparkles,
  Printer,
  Search,
  ChevronLeft,
  ArrowRight,
  Clock,
  AlertCircle,
  Lightbulb,
  HelpCircle,
  PlayCircle,
  MousePointerClick,
  Layers,
  UserCheck,
  LogIn,
  Upload,
  Lock,
} from 'lucide-react';

interface ManualStep {
  title: string;
  description: string;
}

interface ButtonGuide {
  label: string;
  colorClass: string;
  meaning: string;
}

interface AdminModuleManual {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  href: string;
  icon: React.ElementType;
  accentColor: string;
  bgSoft: string;
  whatIsItFor: string;
  steps: ManualStep[];
  buttons: ButtonGuide[];
  proTip: string;
}

const ADMIN_MODULES: AdminModuleManual[] = [
  {
    id: 'dashboard',
    number: '01',
    title: 'Panel Principal y Semáforo de Control',
    subtitle: 'Vista general del estado del ciclo escolar en tiempo real',
    href: '/',
    icon: Layers,
    accentColor: 'text-[#061266]',
    bgSoft: 'bg-blue-50',
    whatIsItFor:
      'Es la pantalla de inicio del Administrador. Muestra de un vistazo qué porcentaje de las clases ya tienen maestro asignado y cuatro alertas clave (semáforo) para saber qué requiere tu atención inmediata.',
    steps: [
      {
        title: 'Revisa la Barra de Progreso del Ciclo Escolar',
        description:
          'En la parte superior verás el porcentaje de materias cubiertas. Si faltan materias por asignar, haz clic en el botón azul "Asignar X materias pendientes" para ir directo a resolverlas.',
      },
      {
        title: 'Atiende las 4 Tarjetas del Semáforo',
        description:
          'Cada tarjeta de color te indica una tarea: Roja (Materias sin maestro), Amarilla (Maestros que no han subido su disponibilidad), Naranja (Expedientes de documentos incompletos) y Verde (Plantillas completadas al 100%).',
      },
      {
        title: 'Navega rápido con la Barra Superior de Departamentos',
        description:
          'En cuanto entras a cualquier departamento, aparece arriba la barra azul numerada (1. Maestros → 7. Asistencia) para cambiar de sección en 1 clic sin regresar al inicio.',
      },
    ],
    buttons: [
      {
        label: 'Asignar materias pendientes',
        colorClass: 'bg-[#061266] text-white',
        meaning: 'Abre directamente la sección de Horarios filtrando únicamente las clases que aún no tienen docente.',
      },
      {
        label: 'Enviar recordatorios →',
        colorClass: 'bg-amber-100 text-amber-800 border border-amber-300',
        meaning: 'Te lleva al listado de maestros que aún no han llenado sus horas disponibles.',
      },
    ],
    proTip:
      'Al iniciar cada cuatrimestre, tu meta es llevar la tarjeta roja ("Materias sin asignar") y la tarjeta amarilla ("Sin disponibilidad") a cero.',
  },
  {
    id: 'maestros',
    number: '02',
    title: '1. Maestros (Padrón y Disponibilidad Sincronizada)',
    subtitle: 'Alta de docentes, consulta de bloques disponibles y recordatorios por WhatsApp',
    href: '/maestros',
    icon: Users,
    accentColor: 'text-blue-700',
    bgSoft: 'bg-blue-50',
    whatIsItFor:
      'Permite dar de alta a los profesores (creando automáticamente su cuenta de acceso para el Portal Docente), ver directamente en la tabla qué días y horas enviaron como disponibles y mandarles recordatorios por WhatsApp.',
    steps: [
      {
        title: 'Registra al Docente una sola vez',
        description:
          'Haz clic en "+ Nuevo Maestro" y captura su nombre, correo y teléfono. El sistema crea automáticamente su cuenta de usuario con rol Docente (contraseña inicial: docente123) sincronizada con la sección de Accesos.',
      },
      {
        title: 'Revisa los Bloques de Disponibilidad en la Tabla',
        description:
          'En la columna "Disponibilidad", cuando un maestro envía su horario desde su Portal Docente, verás la insignia verde "Enviada (X)" y debajo las etiquetas exactas con sus días y horas libres (ej. Mar 08:00-13:00, Sáb 08:00-14:00).',
      },
      {
        title: 'Envía Recordatorios Editables por WhatsApp',
        description:
          'Si un maestro aparece como "Pendiente", haz clic en el botón verde "Recordar". Podrás revisar o personalizar el mensaje (e incluso guardar una nueva plantilla predeterminada) antes de abrir WhatsApp.',
      },
    ],
    buttons: [
      {
        label: '+ Nuevo Maestro',
        colorClass: 'bg-[#061266] text-white',
        meaning: 'Registra al profesor en el padrón y crea su cuenta de acceso al Portal Docente automáticamente.',
      },
      {
        label: 'Enviada (3) · Mar 08:00-13:00',
        colorClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
        meaning: 'Muestra directamente en la tabla los días y rangos de horas que el docente registró como libres.',
      },
      {
        label: 'Recordar (WhatsApp)',
        colorClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
        meaning: 'Abre la vista previa editable del mensaje de WhatsApp para solicitarle su disponibilidad.',
      },
    ],
    proTip:
      'La tabla de Maestros y la de Accesos (/usuarios) están 100% sincronizadas: cualquier cambio de nombre, correo o baja se refleja en ambas al instante.',
  },
  {
    id: 'grupos',
    number: '03',
    title: '2. Grupos (Configuración de Grupos y Asignación de Materias)',
    subtitle: 'Diseño familiar por columnas: Grados (1° a 10°) → Grupos (+ Agregar) → Materias del Grupo',
    href: '/grupos',
    icon: GraduationCap,
    accentColor: 'text-[#1e5a99]',
    bgSoft: 'bg-sky-50',
    whatIsItFor:
      'Aquí organizas los grupos de cada Plan de Estudios por Grado (1° a 10°), das de alta nuevos grupos con su turno y capacidad, defines al Tutor del grupo y vinculas qué Profesor impartirá cada Materia en el Módulo 1 y Módulo 2.',
    steps: [
      {
        title: 'Filtra el Plan de Estudios (con Lupa) y el Grado (1° a 10°)',
        description:
          'En la barra superior abre "Plan Estudios" y escribe el nombre de la carrera en su buscador integrado. Luego, en la primera columna de la izquierda ("Grados"), selecciona el grado (1° a 10° o "Todos").',
      },
      {
        title: 'Crea un Grupo con "+ Agregar" (Ventana Azul Compacta)',
        description:
          'En la segunda columna ("Grupos"), haz clic en "+ Agregar". Se abrirá la ventana compacta con barra azul para escribir el Nombre del grupo (ej. 1° ISC - DOM), Capacidad mínima/máxima, Aula, Módulo y Turno (MATUTINO, SABAT. VESPERTI, VESPERTINO, etc.).',
      },
      {
        title: 'Selecciona el Grupo para Asignar Tutor y Profesores',
        description:
          'Al hacer clic sobre un grupo de la columna central (se resaltará en color durazno), a la derecha verás su ficha completa: elige al "Tutor del grupo" (guardándolo con el icono de disquete) y revisa la tabla azul de "Materias sin asignar".',
      },
      {
        title: 'Usa el Botón Naranja "Asignar" y la Casilla "Incluir"',
        description:
          'Presiona el botón naranja "Asignar". Busca y selecciona al Profesor (verás en verde los días y horas que envió de disponibilidad), marca la casilla azul "Incluir" en las materias que le darás, elige el Aula y la Etapa Modular (Modulo 1 / Modulo 2) y presiona "Guardar".',
      },
    ],
    buttons: [
      {
        label: '+ Agregar (Naranja)',
        colorClass: 'bg-orange-50 text-[#e67e22] border border-orange-200',
        meaning: 'Abre la ventana azul "Agregar grupo" con nombre, capacidades, turno y selección rápida de materias.',
      },
      {
        label: 'Asignar (Botón Naranja)',
        colorClass: 'bg-[#e67e22] text-white',
        meaning: 'Cambia el panel derecho al formulario azul para elegir Profesor y marcar con "Incluir" sus asignaturas.',
      },
      {
        label: 'Guardar (Verde Agua) / Regresar',
        colorClass: 'bg-[#5bc0be] text-white',
        meaning: 'Guarda las materias seleccionadas para ese profesor y las mueve a la tabla de "Materias asignadas".',
      },
      {
        label: '6 Botones de Opciones (En Materias Asignadas)',
        colorClass: 'bg-[#23a8c7] text-white',
        meaning: 'Lápiz (Editar), Usuario+ (Cambiar profesor), Flechas (Cambiar Módulo 1↔2), Cámara (Fusión), Reloj (Día y Hora) y Papelera (Quitar profesor).',
      },
    ],
    proTip:
      'Todo grupo y profesor que configures aquí en "2. Grupos" aparece sincronizado de forma inmediata en "3. Fusión" y en "4. Horarios".',
  },
  {
    id: 'fusion',
    number: '04',
    title: '3. Fusión de Grupos (Materias de Tronco Común)',
    subtitle: 'Detección automática y unión de materias compartidas entre distintas carreras',
    href: '/fusion-grupos',
    icon: Link2,
    accentColor: 'text-orange-600',
    bgSoft: 'bg-orange-50',
    whatIsItFor:
      'Cuando dos o más grupos llevan la misma asignatura en el mismo módulo, este departamento te permite unirlas en una sola clase compartida para que tengan el mismo profesor, aula y horario sin duplicar carga.',
    steps: [
      {
        title: 'Revisa las Sugerencias Automáticas de Fusión',
        description:
          'En la parte superior, el detector inteligente agrupa automáticamente las materias que tienen el mismo nombre y módulo en dos o más grupos.',
      },
      {
        title: 'Fusiona en 1 Clic o Manualmente',
        description:
          'Haz clic en "Fusionar en 1 Clic" sobre cualquier sugerencia automática, o marca manualmente dos o más materias en la tabla inferior y presiona "Fusionar Materias Seleccionadas".',
      },
      {
        title: 'Consolidación Automática en toda la Plataforma',
        description:
          'Las materias fusionadas aparecerán unidas en el horario del docente, en su Contrato (Anexo I) y en su lista de Asistencia para evitar filas repetidas.',
      },
    ],
    buttons: [
      {
        label: 'Fusionar en 1 Clic',
        colorClass: 'bg-indigo-600 text-white',
        meaning: 'Une instantáneamente los grupos que comparten esa materia en el mismo módulo.',
      },
      {
        label: 'Separar Fusión',
        colorClass: 'bg-red-50 text-red-600 border border-red-200',
        meaning: 'Deshace la unión si decides que cada grupo tome la materia por separado.',
      },
    ],
    proTip:
      'Fusionar primero las materias compartidas evita que el sistema marque "Choque de horario" cuando un mismo profesor atiende a dos grupos simultáneamente.',
  },
  {
    id: 'horarios',
    number: '05',
    title: '4. Horarios (Control de Días, Horas Exactas, Disponibilidad y Excel)',
    subtitle: 'Acomodo de horarios en 1 clic según disponibilidad del docente, calendario semanal e impresión',
    href: '/horarios',
    icon: Calendar,
    accentColor: 'text-amber-600',
    bgSoft: 'bg-amber-50',
    whatIsItFor:
      'Mientras que en "2. Grupos" defines la estructura del grupo y qué profesor da cada materia, aquí en "4. Horarios" asignas y ajustas el Tiempo Exacto (Día de la semana y Hora de inicio/fin), validando en vivo la disponibilidad verde del maestro y evitando choques.',
    steps: [
      {
        title: 'Selecciona un Grupo en la Columna Izquierda (o "Ver Todos los Grupos")',
        description:
          'A la izquierda aparecen todos los grupos registrados en "2. Grupos" con su indicador de avance (ej. 2/4 asignadas). Al hacer clic en uno, verás sus materias a la derecha con los profesores y aulas ya sincronizados.',
      },
      {
        title: 'Acomoda el Día y la Hora en 1 Clic usando la Disponibilidad del Docente',
        description:
          'Debajo del nombre de cada profesor verás los botones verdes con los horarios que él envió desde su Portal Docente (ej. "Disp. docente: Mar 08:00-13:00"). ¡Haz clic sobre ese botón verde y el sistema asignará automáticamente ese Día y un bloque libre de 1h 30m sin choques!',
      },
      {
        title: 'Ajusta Día, Hora o Aula y Revisa el Semáforo de Choques',
        description:
          'También puedes cambiar manualmente el desplegable de "Día de Clase", las cajas de "Horario (Inicio - Fin)" o el "Aula". A la derecha verás en verde "✓ Disponible" o en rojo "⚠ Choque" si se empalma con otra clase.',
      },
      {
        title: 'Consulta la Vista Semanal, Imprime o Exporta a Excel (.xls)',
        description:
          'Usa las pestañas superiores para ver el calendario en "Vista Semanal", imprimir los formatos por docente/grupo o descargar la sábana completa con el botón verde "Exportar Excel (.xls)".',
      },
    ],
    buttons: [
      {
        label: 'Disp. docente: Mar 08:00-13:00',
        colorClass: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
        meaning: 'Botón inteligente debajo del profesor: al hacerle clic, acomoda la clase automáticamente en ese día y rango disponible.',
      },
      {
        label: '✓ Disponible / ⚠ Choque',
        colorClass: 'bg-emerald-100 text-emerald-800',
        meaning: 'Semáforo en tiempo real que confirma si el horario elegido coincide con la disponibilidad del maestro y no tiene empalmes.',
      },
      {
        label: 'Exportar Excel (.xls)',
        colorClass: 'bg-emerald-600 text-white',
        meaning: 'Descarga la sábana general con todas las carreras, grupos, grados, módulos, días, horas, aulas y profesores.',
      },
    ],
    proTip:
      'Cualquier horario o cambio de día/hora que realices aquí se actualiza al instante en el "Portal del Docente", en "5. Contratos" y en "7. Asistencia".',
  },
  {
    id: 'contratos',
    number: '06',
    title: '5. Contratos (Anexo I de Asignación Docente)',
    subtitle: 'Generación automática de contratos por módulo con autocompletado de fechas',
    href: '/maestros/contratos',
    icon: FileSignature,
    accentColor: 'text-rose-600',
    bgSoft: 'bg-rose-50',
    whatIsItFor:
      'Genera el documento oficial "Anexo I: Asignación" para cada profesor con sus tablas de Módulo 1 y Módulo 2, consolidando automáticamente las materias fusionadas y permitiendo imprimir un docente o todos en lote.',
    steps: [
      {
        title: 'Selecciona al Docente en el Listado Sincronizado',
        description:
          'En el selector superior aparecen todos los maestros dados de alta en "1. Maestros" indicando cuántas materias tienen asignadas.',
      },
      {
        title: 'Usa los Botones de Autocompletado de Periodo en 1 Clic',
        description:
          'Presiona cualquiera de los botones rápidos ("1° Ene-Abr", "2° May-Ago" o "3° Sep-Dic") para llenar automáticamente el título del cuatrimestre y las fechas oficiales de inicio y término de Módulo 1 y Módulo 2.',
      },
      {
        title: 'Guarda e Imprime Individualmente o en Lote',
        description:
          'Puedes guardar las fechas para el docente actual o presionar "Aplicar a Todos", y luego usar "Imprimir Actual" o "Imprimir Todos".',
      },
    ],
    buttons: [
      {
        label: '1° Ene-Abr | 2° May-Ago | 3° Sep-Dic',
        colorClass: 'bg-blue-50 text-blue-700 border border-blue-200',
        meaning: 'Autocompleta en 1 clic todas las fechas de inicio y fin de Módulo 1 y Módulo 2.',
      },
      {
        label: 'Imprimir Actual / Imprimir Todos',
        colorClass: 'bg-blue-600 text-white',
        meaning: 'Genera el formato oficial A4 del Anexo I listo para recabar firmas.',
      },
    ],
    proTip:
      'Si un maestro imparte una materia fusionada a varios grupos a la misma hora, el contrato los agrupa automáticamente en una sola fila.',
  },
  {
    id: 'documentos',
    number: '07',
    title: '6. Expedientes Digitales (Control de 10 Documentos)',
    subtitle: 'Revisión de documentos PDF/Word, descarga en .ZIP y recordatorios por WhatsApp',
    href: '/documentos',
    icon: FolderOpen,
    accentColor: 'text-sky-600',
    bgSoft: 'bg-sky-50',
    whatIsItFor:
      'Permite supervisar el progreso de entrega de los 10 documentos oficiales de cada maestro (CV, Acta, INE, Comprobante de domicilio, Constancia Fiscal, CURP, Título, Cédula, Registro Q. Roo y Datos Bancarios).',
    steps: [
      {
        title: 'Verifica la Barra de Progreso (0 / 10 a 10 / 10)',
        description:
          'En la tabla principal verás cuántos documentos lleva entregados cada docente y cuántos le faltan.',
      },
      {
        title: 'Solicita Documentos Faltantes por WhatsApp en 1 Clic',
        description:
          'Al presionar el botón verde "Recordar", el sistema redacta automáticamente un mensaje de WhatsApp personalizado con la lista con viñetas de los documentos exactos que le faltan a ese profesor.',
      },
      {
        title: 'Visualiza o Descarga el Expediente Completo en .ZIP',
        description:
          'Haz clic en "Ver Detalles" para abrir cada PDF en el navegador o presiona "Descargar Todos (.ZIP)" para bajar la carpeta comprimida con toda la documentación del maestro.',
      },
    ],
    buttons: [
      {
        label: 'Recordar (WhatsApp con lista de faltantes)',
        colorClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
        meaning: 'Detecta automáticamente cuáles de los 10 documentos no ha subido el maestro y arma el mensaje de WhatsApp.',
      },
      {
        label: 'Descargar Todos (.ZIP)',
        colorClass: 'bg-[#061266] text-white',
        meaning: 'Empaqueta todos los archivos entregados por el docente en un solo archivo .ZIP con nombres ordenados.',
      },
    ],
    proTip:
      'Cada vez que el maestro sube o actualiza un archivo desde su Portal Docente, aparece aquí al instante sin necesidad de recargar.',
  },
  {
    id: 'asistencia-usuarios',
    number: '08',
    title: '7. Asistencia, Accesos y Seguridad de la Plataforma',
    subtitle: 'Listas de firma con Aula/Módulo, gestión de contraseñas y blindaje de seguridad',
    href: '/asistencia',
    icon: Shield,
    accentColor: 'text-emerald-600',
    bgSoft: 'bg-emerald-50',
    whatIsItFor:
      'En "7. Asistencia" imprimes las hojas de control de asistencia con materia, grupo, módulo, horario y aula; y en "Accesos" administras cuentas de administradores y docentes protegidas con seguridad avanzada.',
    steps: [
      {
        title: 'Imprime Listas de Asistencia Individuales o por Lote (/asistencia)',
        description:
          'Elige a un docente (o "TODOS LOS MAESTROS"), selecciona la fecha y presiona "Imprimir". La hoja incluye automáticamente el Módulo, los grupos (consolidando fusiones), el Horario, el Aula y el recuadro de firma.',
      },
      {
        title: 'Gestiona Cuentas, Contraseñas y Desbloqueos (/usuarios)',
        description:
          'Si un usuario olvida su contraseña o su cuenta se bloquea tras 3 intentos fallidos, entra a "Accesos", haz clic en el botón de llave para asignarle una nueva contraseña o en el candado para desbloquearlo.',
      },
      {
        title: 'Seguridad Activa en Toda la Plataforma',
        description:
          'El sistema cuenta con bloqueo automático contra fuerza bruta (por cuenta y por IP), sesiones cifradas JWT HTTP-Only, aislamiento estricto por rol (un docente no puede acceder a rutas ni APIs de administrador) y validación de archivos (máx. 10 MB, solo PDF/Word).',
      },
    ],
    buttons: [
      {
        label: 'TODOS LOS MAESTROS (Lote completo)',
        colorClass: 'bg-blue-600 text-white',
        meaning: 'En Asistencia, genera en un solo documento imprimible las hojas de firma de todos los profesores con clases.',
      },
      {
        label: 'Desbloquear / Cambiar Contraseña',
        colorClass: 'bg-purple-50 text-purple-700 border border-purple-200',
        meaning: 'En Accesos, restablece inmediatamente el ingreso de cualquier docente o administrador.',
      },
    ],
    proTip:
      'Por seguridad, el sistema impide que un administrador elimine por accidente su propia cuenta activa con la que tiene iniciada la sesión.',
  },
];

const AI_PROMPT_EXAMPLES = [
  {
    category: 'Consultas de Datos en Vivo',
    examples: [
      '¿Qué materias faltan por asignar en este ciclo?',
      '¿Qué maestros todavía no han enviado su disponibilidad?',
      '¿A qué docentes les faltan documentos en su expediente?',
      '¿Qué grupos o materias me recomiendas fusionar?',
    ],
  },
  {
    category: 'Acciones y Navegación Automática',
    examples: [
      'Llévame a las materias pendientes en Horarios',
      'Inicia el tour guiado de grupos',
      'Envíale un recordatorio de WhatsApp al maestro José Manuel',
      'Llévame al departamento de Fusión de Grupos',
    ],
  },
];

const TEACHER_STEPS = [
  {
    stepNumber: 'Paso 1',
    title: 'Cómo Iniciar Sesión en tu Portal Docente',
    subtitle: 'Acceso seguro desde computadora, tablet o teléfono celular',
    icon: LogIn,
    color: 'bg-[#061266] text-white',
    softBg: 'bg-blue-50 border-blue-200',
    instructions: [
      'Ingresa al enlace oficial de la plataforma proporcionado por Coordinación Académica.',
      'En la pantalla de inicio de sesión, selecciona la pestaña superior "Portal Docente".',
      'Escribe tu Correo Electrónico registrado y tu Contraseña (si es tu primera vez, Coordinación te indicará tu contraseña inicial, la cual podrás cambiar dentro de tu portal en el botón "Cambiar Contraseña").',
      'Haz clic en "Iniciar Sesión". Entrarás a tu menú principal donde verás tu insignia "DO" (Docente) arriba a la derecha y tus 3 tarjetas de trabajo con contadores en vivo.',
    ],
    importantNote:
      'Por tu seguridad, si ingresas una contraseña incorrecta 3 veces seguidas, tu cuenta se protegerá bloqueándose temporalmente. Si esto ocurre, solicita a Coordinación Académica que la desbloquee desde el panel de Accesos.',
  },
  {
    stepNumber: 'Paso 2',
    title: 'Cómo Enviar tu Disponibilidad de Horario',
    subtitle: 'Registra los días y rangos de horas en que puedes impartir clases',
    icon: Clock,
    color: 'bg-emerald-600 text-white',
    softBg: 'bg-emerald-50 border-emerald-200',
    instructions: [
      'En el menú principal de tu portal, haz clic en la primera tarjeta: "Envío de Disponibilidad".',
      'Verás una tabla muy sencilla con dos columnas principales: "Día de la Semana" (Lunes a Domingo) y "Horas Libres (Inicio — Fin)".',
      'En cada fila, selecciona el Día (por ejemplo, MARTES), elige tu Hora de inicio (ej. 08:00) y tu Hora de fin (ej. 13:00).',
      'Si tienes más días disponibles o dos bloques distintos en un mismo día (por ejemplo, en la mañana y en la tarde), haz clic en el botón "+ Agregar otro día / horario" para añadir todas las filas que necesites.',
      'Al finalizar, presiona el botón verde "Guardar y Enviar". Coordinación Académica verá tus bloques disponibles al instante para acomodar tus materias dentro de tus horas libres.',
    ],
    importantNote:
      'También puedes presionar el botón "Imprimir Comprobante" abajo a la derecha si deseas conservar una copia de los horarios disponibles que enviaste.',
  },
  {
    stepNumber: 'Paso 3',
    title: 'Cómo Subir tus 10 Documentos (Expediente Digital)',
    subtitle: 'Entrega digital segura de tu documentación administrativa',
    icon: Upload,
    color: 'bg-blue-600 text-white',
    softBg: 'bg-sky-50 border-sky-200',
    instructions: [
      'En el menú principal de tu portal, ingresa a la segunda tarjeta: "Expediente de Documentos".',
      'En la esquina superior derecha verás tu barra de avance (de 0 / 10 a 10 / 10 entregados).',
      'Abajo encontrarás los 10 apartados oficiales: 1. CV Actualizado, 2. Acta de nacimiento, 3. INE, 4. Comprobante de domicilio, 5. Constancia de situación fiscal, 6. CURP, 7. Título, 8. Cédula, 9. Registro profesional Q. Roo y 10. Información de Banco.',
      'En cada apartado, haz clic en el botón para elegir tu archivo en formato PDF o Word (.pdf, .doc, .docx de hasta 10 MB). El archivo se subirá automáticamente y cambiará su estado a "Entregado" en color verde.',
    ],
    importantNote:
      'Si necesitas actualizar un documento que ya habías subido (por ejemplo, una nueva Constancia Fiscal o Comprobante de Domicilio), solo presiona "Actualizar archivo" en ese mismo renglón y el nuevo sustituirá al anterior.',
  },
  {
    stepNumber: 'Paso 4',
    title: 'Cómo Consultar e Imprimir tu Horario Oficial de Clases',
    subtitle: 'Revisa tus materias, grupos, aulas y descarga tu formato oficial membretado de 1 página',
    icon: Calendar,
    color: 'bg-purple-600 text-white',
    softBg: 'bg-purple-50 border-purple-200',
    instructions: [
      'En el menú principal de tu portal, haz clic en la tercera tarjeta: "Horario Asignado".',
      'Arriba verás 3 tarjetas de resumen con el total de Materias Asignadas, tu Carga Semanal en horas y tus Días de Clase.',
      'Usa los botones "Todos / Módulo 1 / Módulo 2" para filtrar tus clases por módulo, y alterna entre la vista "Por Día (Fácil lectura)" o "Tabla Resumen".',
      'Para imprimir o guardar en PDF tu horario oficial, haz clic en el botón verde "Imprimir Formato Oficial". El sistema ocultará automáticamente los botones de la página y generará un Documento Oficial Membretado de Universidad Aztlán en 1 sola hoja con tus datos, tabla completa de asignaturas y espacio de firmas.',
    ],
    importantNote:
      'Si alguna de tus clases muestra la etiqueta "Clase Fusionada", significa que impartirás esa materia simultáneamente a los grupos indicados en la misma aula y horario.',
  },
];

function ManualContent() {
  const searchParams = useSearchParams();
  const initialRole = searchParams.get('role') === 'docente' ? 'docente' : 'admin';
  const isFromDocentePortal = searchParams.get('role') === 'docente';

  const [activeManual, setActiveManual] = useState<'admin' | 'docente'>(initialRole);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredAdminModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ADMIN_MODULES;
    return ADMIN_MODULES.filter(
      m =>
        m.title.toLowerCase().includes(q) ||
        m.subtitle.toLowerCase().includes(q) ||
        m.whatIsItFor.toLowerCase().includes(q) ||
        m.steps.some(
          s => s.title.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)
        )
    );
  }, [searchQuery]);

  const formattedDate = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('es-MX', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }).format(new Date());
    } catch {
      return new Date().toLocaleDateString('es-MX');
    }
  }, []);

  return (
    <div className="min-h-screen print:min-h-0 bg-[#f4f6f8] print:bg-white font-sans pb-16 print:pb-0">
      {/* Barra superior exclusiva si viene desde el Portal Docente */}
      {isFromDocentePortal && (
        <div className="bg-gradient-to-r from-[#061266] to-[#1877f2] text-white shadow-sm print:hidden">
          <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
            <span className="font-bold text-sm flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#fdb515]" />
              Centro de Ayuda — Portal del Docente
            </span>
            <Link
              href="/portal-docente"
              className="inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              Volver a mi Portal Docente
            </Link>
          </div>
        </div>
      )}

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 print:p-0 print:max-w-none">
        {/* =================================================================== */}
        {/* CABECERA INTERACTIVA EN PANTALLA (SE OCULTA AL IMPRIMIR)            */}
        {/* =================================================================== */}
        <div className="bg-white rounded-3xl shadow-sm border border-gray-200/80 p-6 sm:p-8 mb-8 print:hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-[#061266] text-xs font-extrabold uppercase tracking-wider border border-blue-200">
                <BookOpen className="w-3.5 h-3.5" />
                Documentación Oficial Actualizada
              </div>
              <h1 className="text-3xl sm:text-4xl font-black text-[#061266] tracking-tight">
                Manual de Usuario de la Plataforma
              </h1>
              <p className="text-gray-600 text-sm sm:text-base leading-relaxed">
                Guía práctica paso a paso actualizada con el nuevo diseño por columnas de Configuración de Grupos, Asignación Inteligente de Horarios y Portal del Docente.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              {!isFromDocentePortal && (
                <Link
                  href="/"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Ir al Panel Principal
                </Link>
              )}
              <button
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                {activeManual === 'admin'
                  ? 'Imprimir / PDF Manual Administrador'
                  : 'Imprimir / PDF Manual Docente'}
              </button>
            </div>
          </div>

          {/* Selector de Manual (Administrador vs Docente) y Buscador */}
          <div className="mt-6 pt-6 border-t border-gray-100 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            <div className="inline-flex p-1.5 rounded-2xl bg-gray-100 border border-gray-200/80">
              {!isFromDocentePortal && (
                <button
                  onClick={() => setActiveManual('admin')}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                    activeManual === 'admin'
                      ? 'bg-[#061266] text-white shadow-xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <Shield className="w-4 h-4" />
                  1. Manual del Administrador (Completo)
                </button>
              )}
              <button
                onClick={() => setActiveManual('docente')}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                  activeManual === 'docente'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <UserCheck className="w-4 h-4" />
                {isFromDocentePortal
                  ? 'Guía Rápida del Portal Docente'
                  : '2. Manual del Docente (Versión Corta)'}
              </button>
            </div>

            {activeManual === 'admin' && (
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Buscar función (ej. Grados, Incluir, Tutor, Disponibilidad, Excel)..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
            )}
          </div>
        </div>

        {/* =================================================================== */}
        {/* MEMBRETE OFICIAL EXCLUSIVO PARA IMPRESIÓN / PDF                     */}
        {/* =================================================================== */}
        <div
          className="hidden print:block border-b-2 border-[#061266] pb-4 mb-6"
          style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="bg-[#061266] px-3 py-2 rounded-lg">
                <img
                  src="/logo.png"
                  alt="Universidad Aztlán"
                  className="h-9 w-auto brightness-0 invert object-contain"
                />
              </div>
              <div>
                <h1 className="text-lg font-black uppercase text-[#061266]">
                  Universidad Aztlán — Campus Playa del Carmen
                </h1>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-600">
                  {activeManual === 'admin'
                    ? 'Manual Oficial de Operación — Panel de Coordinación Académica'
                    : 'Guía Oficial Paso a Paso — Portal del Docente'}
                </p>
              </div>
            </div>
            <div className="text-right text-[10px] font-bold text-gray-600 border border-gray-300 rounded-md px-3 py-1.5 bg-gray-50">
              <div>DOCUMENTO DE CAPACITACIÓN</div>
              <div>Actualización: {formattedDate}</div>
            </div>
          </div>
        </div>

        {/* =================================================================== */}
        {/* CONTENIDO 1: MANUAL DEL ADMINISTRADOR (AMPLIO Y PASO A PASO)        */}
        {/* =================================================================== */}
        {activeManual === 'admin' && (
          <div
            className="space-y-8"
            style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
          >
            {/* MAPA DE 5 PASOS PARA PRINCIPIANTES */}
            <div className="bg-gradient-to-br from-[#061266] to-blue-950 text-white rounded-3xl p-6 sm:p-8 shadow-md avoid-break">
              <div className="flex items-center gap-2 text-[#fdb515] text-xs font-black uppercase tracking-widest mb-2">
                <PlayCircle className="w-4 h-4" />
                ¿Por dónde empiezo al iniciar un ciclo o cuatrimestre?
              </div>
              <h2 className="text-xl sm:text-2xl font-black mb-2">
                El Flujo Sincronizado en 5 Pasos
              </h2>
              <p className="text-xs sm:text-sm text-blue-100 mb-6 max-w-3xl">
                Todos los departamentos están conectados entre sí en tiempo real. Sigue este orden lógico para organizar el ciclo escolar sin retrabajos:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                {[
                  {
                    step: 'Paso 1',
                    title: '1. Maestros',
                    desc: 'Da de alta a tus docentes (se crea su cuenta de acceso automáticamente) y recibe sus bloques de disponibilidad.',
                  },
                  {
                    step: 'Paso 2',
                    title: '2. Grupos',
                    desc: 'Elige Plan de Estudios y Grado (1°..10°), crea los grupos (+ Agregar), asigna Tutor y vincula Profesor a Materias (botón naranja Asignar).',
                  },
                  {
                    step: 'Paso 3',
                    title: '3. Fusión',
                    desc: 'Une con 1 clic las materias compartidas entre distintas carreras en el mismo módulo.',
                  },
                  {
                    step: 'Paso 4',
                    title: '4. Horarios',
                    desc: 'Haz clic en los bloques verdes de disponibilidad del profesor para acomodar Día y Hora exacta sin choques.',
                  },
                  {
                    step: 'Paso 5',
                    title: '5. Contratos y 7. Asistencia',
                    desc: 'Autocompleta fechas del cuatrimestre en 1 clic, imprime contratos/asistencia y exporta el Excel general.',
                  },
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className="bg-white/10 border border-white/15 rounded-2xl p-4 flex flex-col justify-between"
                  >
                    <div>
                      <span className="inline-block text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-[#fdb515] text-[#061266] mb-2">
                        {item.step}
                      </span>
                      <h3 className="font-extrabold text-sm text-white mb-1">{item.title}</h3>
                      <p className="text-xs text-blue-100/90 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* DESGLOSE DETALLADO DE LOS 8 MÓDULOS ADMINISTRATIVOS */}
            <div className="space-y-6">
              {filteredAdminModules.map(mod => {
                const Icon = mod.icon;
                return (
                  <div
                    key={mod.id}
                    className="bg-white rounded-3xl shadow-xs border border-gray-200/90 overflow-hidden avoid-break"
                  >
                    {/* Cabecera del Módulo */}
                    <div className="px-6 py-5 border-b border-gray-100 flex flex-wrap items-center justify-between gap-4 bg-gray-50/70">
                      <div className="flex items-center gap-4">
                        <div
                          className={`w-12 h-12 rounded-2xl ${mod.bgSoft} ${mod.accentColor} flex items-center justify-center font-black text-lg shrink-0 border border-gray-200/60`}
                        >
                          <Icon className="w-6 h-6" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black uppercase tracking-wider text-gray-400">
                              Sección {mod.number}
                            </span>
                          </div>
                          <h3 className="text-lg sm:text-xl font-black text-gray-900">
                            {mod.title}
                          </h3>
                          <p className="text-xs text-gray-500 font-medium">{mod.subtitle}</p>
                        </div>
                      </div>

                      <Link
                        href={mod.href}
                        className="print:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-blue-50 text-[#061266] border border-gray-200 text-xs font-bold transition-colors shadow-2xs"
                      >
                        Ir a la sección <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>

                    {/* Cuerpo del Módulo */}
                    <div className="p-6 space-y-6">
                      {/* ¿Para qué sirve? */}
                      <div className="bg-blue-50/50 border border-blue-100 rounded-2xl p-4">
                        <h4 className="text-xs font-black uppercase tracking-wider text-[#061266] mb-1 flex items-center gap-1.5">
                          <HelpCircle className="w-4 h-4 text-blue-600" />
                          ¿Cuál es el propósito de esta sección?
                        </h4>
                        <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">
                          {mod.whatIsItFor}
                        </p>
                      </div>

                      {/* Pasos Numerados */}
                      <div>
                        <h4 className="text-xs font-black uppercase tracking-wider text-gray-500 mb-3">
                          ¿Cómo se utiliza paso a paso?
                        </h4>
                        <div
                          className={`grid grid-cols-1 ${
                            mod.steps.length === 4 ? 'md:grid-cols-2' : 'md:grid-cols-3'
                          } gap-4`}
                        >
                          {mod.steps.map((st, sIdx) => (
                            <div
                              key={sIdx}
                              className="rounded-2xl border border-gray-200/80 p-4 bg-white flex flex-col"
                            >
                              <div className="flex items-center gap-2.5 mb-2">
                                <span className="w-6 h-6 rounded-full bg-[#061266] text-white text-xs font-black flex items-center justify-center shrink-0">
                                  {sIdx + 1}
                                </span>
                                <h5 className="font-extrabold text-xs sm:text-sm text-gray-900 leading-snug">
                                  {st.title}
                                </h5>
                              </div>
                              <p className="text-xs text-gray-600 leading-relaxed">
                                {st.description}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Guía Visual de Botones Clave */}
                      <div>
                        <h4 className="text-xs font-black uppercase tracking-wider text-gray-500 mb-2.5 flex items-center gap-1.5">
                          <MousePointerClick className="w-4 h-4 text-gray-500" />
                          Botones y elementos clave en pantalla:
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {mod.buttons.map((btn, bIdx) => (
                            <div
                              key={bIdx}
                              className="flex items-start gap-3 p-3 rounded-xl bg-gray-50 border border-gray-200/70"
                            >
                              <span
                                className={`inline-block px-3 py-1 rounded-lg text-[11px] font-bold shrink-0 ${btn.colorClass}`}
                              >
                                {btn.label}
                              </span>
                              <p className="text-xs text-gray-600 leading-snug">{btn.meaning}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Consejo Práctico */}
                      <div className="flex items-start gap-3 bg-amber-50/70 border border-amber-200/80 rounded-2xl p-3.5">
                        <Lightbulb className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                        <p className="text-xs text-amber-950 leading-relaxed">
                          <strong>Sincronización y Consejo Práctico:</strong> {mod.proTip}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* SECCIÓN ESPECIAL: MANUAL DEL COPILOTO IA GEMINI */}
            <div className="bg-white rounded-3xl shadow-xs border border-blue-200 overflow-hidden avoid-break">
              <div className="bg-gradient-to-r from-[#061266] to-blue-900 text-white px-6 py-5 flex items-center justify-between">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center">
                    <Sparkles className="w-6 h-6 text-[#fdb515]" />
                  </div>
                  <div>
                    <span className="text-[11px] font-black uppercase tracking-widest text-[#fdb515]">
                      Inteligencia Artificial Integrada
                    </span>
                    <h3 className="text-lg sm:text-xl font-black">
                      Cómo usar el Copiloto IA (Gemini)
                    </h3>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-5">
                <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">
                  En la esquina inferior derecha del panel de Administrador encontrarás el botón redondo azul con el icono de robot. Al abrirlo, puedes desplazarte cómodamente con la rueda del mouse en respuestas largas y conversar con la IA conectada <strong>en tiempo real a la base de datos de la escuela</strong>.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {AI_PROMPT_EXAMPLES.map((group, gIdx) => (
                    <div
                      key={gIdx}
                      className="rounded-2xl border border-gray-200 p-4 bg-gray-50/60"
                    >
                      <h4 className="text-xs font-black uppercase tracking-wider text-[#061266] mb-3">
                        {group.category}
                      </h4>
                      <ul className="space-y-2">
                        {group.examples.map((ex, eIdx) => (
                          <li
                            key={eIdx}
                            className="text-xs bg-white border border-gray-200 rounded-xl px-3 py-2 font-semibold text-gray-800 flex items-center gap-2"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span>&ldquo;{ex}&rdquo;</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* CONTENIDO 2: MANUAL DEL DOCENTE (CORTO, DIRECTO Y AMIGABLE)         */}
        {/* =================================================================== */}
        {activeManual === 'docente' && (
          <div
            className="space-y-6"
            style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
          >
            {/* Introducción rápida para el maestro */}
            <div className="bg-gradient-to-r from-[#061266] to-[#1877f2] text-white rounded-3xl p-6 sm:p-8 shadow-sm avoid-break">
              <span className="inline-block text-[11px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-[#fdb515] text-[#061266] mb-3">
                Guía Oficial en 4 Pasos
              </span>
              <h2 className="text-2xl sm:text-3xl font-black mb-2">
                Bienvenido al Portal del Docente — Universidad Aztlán
              </h2>
              <p className="text-xs sm:text-sm text-blue-100 max-w-3xl leading-relaxed">
                Tu portal fue diseñado para que realices tus <strong>3 actividades del ciclo escolar</strong> en pocos minutos y sin complicaciones: enviar tus días y horas disponibles, subir tu expediente de 10 documentos digitales y consultar o imprimir tu horario oficial de clases.
              </p>
            </div>

            {/* Los 4 Pasos del Docente */}
            <div className="grid grid-cols-1 gap-6">
              {TEACHER_STEPS.map((st, idx) => {
                const Icon = st.icon;
                return (
                  <div
                    key={idx}
                    className="bg-white rounded-3xl shadow-xs border border-gray-200 overflow-hidden avoid-break"
                  >
                    <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-4 bg-gray-50/70">
                      <div
                        className={`w-11 h-11 rounded-2xl ${st.color} flex items-center justify-center shrink-0 shadow-2xs`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-[11px] font-black uppercase tracking-wider text-blue-700">
                          {st.stepNumber}
                        </span>
                        <h3 className="text-base sm:text-lg font-black text-gray-900">
                          {st.title}
                        </h3>
                        <p className="text-xs text-gray-500">{st.subtitle}</p>
                      </div>
                    </div>

                    <div className="p-6 space-y-4">
                      <ol className="space-y-3">
                        {st.instructions.map((inst, iIdx) => (
                          <li key={iIdx} className="flex items-start gap-3">
                            <span className="w-6 h-6 rounded-full bg-blue-50 text-[#061266] border border-blue-200 text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                              {iIdx + 1}
                            </span>
                            <span className="text-xs sm:text-sm text-gray-700 leading-relaxed">
                              {inst}
                            </span>
                          </li>
                        ))}
                      </ol>

                      <div
                        className={`rounded-2xl border p-3.5 flex items-start gap-3 ${st.softBg}`}
                      >
                        <AlertCircle className="w-4 h-4 text-[#061266] shrink-0 mt-0.5" />
                        <p className="text-xs text-gray-800 leading-relaxed">
                          <strong>Nota importante:</strong> {st.importantNote}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Resumen de Dudas Frecuentes y Seguridad del Maestro */}
            <div className="bg-white rounded-3xl border border-gray-200 p-6 avoid-break">
              <h3 className="text-base font-black text-[#061266] mb-4 flex items-center gap-2">
                <Lock className="w-5 h-5 text-blue-600" />
                Preguntas Frecuentes y Seguridad de tu Cuenta
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200/80">
                  <p className="font-extrabold text-gray-900 mb-1">
                    ¿Cómo cambio mi contraseña personal?
                  </p>
                  <p className="text-gray-600 leading-relaxed">
                    Dentro de &ldquo;Envío de Disponibilidad&rdquo;, haz clic en el botón &ldquo;Cambiar Contraseña&rdquo; arriba a la derecha. Elige una clave de mínimo 8 caracteres con al menos 1 mayúscula y 1 número.
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200/80">
                  <p className="font-extrabold text-gray-900 mb-1">
                    ¿Cómo se usa mi disponibilidad para armar mi horario?
                  </p>
                  <p className="text-gray-600 leading-relaxed">
                    Los bloques de días y horas que envías aparecen en color verde en el panel de Coordinación Académica, permitiéndoles asignarte clases únicamente dentro de tus horas disponibles.
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200/80">
                  <p className="font-extrabold text-gray-900 mb-1">
                    ¿Cómo descargo mi Horario Oficial en PDF?
                  </p>
                  <p className="text-gray-600 leading-relaxed">
                    Entra a &ldquo;Horario Asignado&rdquo;, presiona el botón verde &ldquo;Imprimir Formato Oficial&rdquo; y en la ventana de impresión selecciona &ldquo;Guardar como PDF&rdquo; (cabe en 1 sola hoja membretada).
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ManualPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-gray-500">
          Cargando manual de usuario...
        </div>
      }
    >
      <ManualContent />
    </Suspense>
  );
}
