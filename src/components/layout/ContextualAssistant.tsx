'use client';

import React, { useState, useRef, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  X,
  Send,
  Sparkles,
  ArrowRight,
  MessageCircle,
  Loader2,
  Trash2,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';

interface AssistantAction {
  type: 'NAVIGATE' | 'START_TOUR' | 'REFRESH_DATA' | 'WHATSAPP';
  url?: string;
  label?: string;
  tourId?: string;
}

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  actions?: AssistantAction[];
}

const INITIAL_MESSAGE: ChatMessage = {
  role: 'model',
  text: '¡Hola! Soy tu **Asistente IA Administrativo** de Universidad Aztlán.\n\nEstoy aquí para resolver **dudas sobre la plataforma** y consultar **datos en tiempo real** (maestros con documentos faltantes, materias pendientes, disponibilidad o estado de horarios enviados). ¿En qué te apoyo hoy?',
};

/** Ícono expresivo y moderno para el Asistente IA (burbuja de conversación + destellos IA dorados) */
function FriendlyAIIcon({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="aztlanAiBubble" x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#DBEAFE" />
        </linearGradient>
        <linearGradient id="aztlanAiStar" x1="12" y1="9" x2="26" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDB515" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      {/* Burbuja amigable */}
      <path
        d="M18 4C10.268 4 4 9.596 4 16.5C4 19.65 5.31 22.52 7.47 24.71C7.17 26.74 6.23 28.69 5.36 29.88C5.08 30.26 5.38 30.8 5.85 30.76C8.45 30.52 11.17 29.47 12.95 28.27C14.54 28.74 16.24 29 18 29C25.732 29 32 23.404 32 16.5C32 9.596 25.732 4 18 4Z"
        fill="url(#aztlanAiBubble)"
      />
      {/* Destello principal IA */}
      <path
        d="M17.2 9.8C17.45 9.15 18.35 9.15 18.6 9.8L19.85 13.05C20.02 13.48 20.36 13.82 20.79 13.99L24.04 15.24C24.69 15.49 24.69 16.39 24.04 16.64L20.79 17.89C20.36 18.06 20.02 18.4 19.85 18.83L18.6 22.08C18.35 22.73 17.45 22.73 17.2 22.08L15.95 18.83C15.78 18.4 15.44 18.06 15.01 17.89L11.76 16.64C11.11 16.39 11.11 15.49 11.76 15.24L15.01 13.99C15.44 13.82 15.78 13.48 15.95 13.05L17.2 9.8Z"
        fill="url(#aztlanAiStar)"
      />
      {/* Destello secundario superior derecho */}
      <path
        d="M24.6 9.2L25.2 10.75L26.75 11.35L25.2 11.95L24.6 13.5L24 11.95L22.45 11.35L24 10.75L24.6 9.2Z"
        fill="#1877F2"
      />
      {/* Punto sutil inferior izquierdo */}
      <circle cx="12.2" cy="21.2" r="1.35" fill="#1877F2" fillOpacity="0.75" />
    </svg>
  );
}

export function ContextualAssistant() {
  const pathname = usePathname();
  const router = useRouter();
  const [isAdmin, setIsAdmin] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  // Verificar estrictamente que la sesión activa sea de Administrador (nunca visible para Docentes)
  useEffect(() => {
    if (
      !pathname ||
      pathname.startsWith('/login') ||
      pathname.startsWith('/portal-docente')
    ) {
      setIsAdmin(false);
      setIsOpen(false);
      return;
    }

    let cancelled = false;
    fetch('/api/auth/me', { cache: 'no-store' })
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (!cancelled) {
          setIsAdmin(Boolean(data?.authenticated && data?.role === 'admin'));
        }
      })
      .catch(() => {
        if (!cancelled) setIsAdmin(false);
      });

    return () => {
      cancelled = true;
    };
  }, [pathname]);

  useEffect(() => {
    if (isOpen && messagesContainerRef.current) {
      const container = messagesContainerRef.current;
      container.scrollTo({
        top: container.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages, isOpen, isLoading]);

  // No renderizar fuera de sesiones administrativas ni en el Portal del Docente
  if (
    !isAdmin ||
    !pathname ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/portal-docente')
  ) {
    return null;
  }

  // Sugerencias rápidas contextuales según la pantalla actual
  const getQuickPrompts = () => {
    if (pathname.includes('/horarios')) {
      return [
        '¿Qué materias faltan por asignar?',
        '¿Qué docentes tienen horario en borrador sin enviar?',
        '¿Cómo funciona el botón Validar y Enviar Horarios?',
      ];
    }

    if (pathname.includes('/grupos')) {
      return [
        '¿Cuántos grupos y plantillas están activos?',
        '¿Cómo funciona la promoción de ciclos?',
        'Inicia el tour guiado de grupos',
      ];
    }

    if (pathname.includes('/maestros')) {
      return [
        '¿Qué maestros no han enviado disponibilidad?',
        '¿A qué maestros les faltan documentos?',
        'Llévame a Contratos de Maestros',
      ];
    }

    if (pathname.includes('/documentos')) {
      return [
        '¿A qué maestros les faltan documentos?',
        '¿Cuáles son los 10 documentos obligatorios?',
        'Prepárame un recordatorio de WhatsApp',
      ];
    }

    return [
      '¿A qué maestros les faltan documentos?',
      '¿Qué materias faltan por asignar?',
      '¿Qué maestros no han enviado disponibilidad?',
    ];
  };

  const quickPrompts = getQuickPrompts();

  const startTour = (tourId: string) => {
    setIsOpen(false);
    window.dispatchEvent(new CustomEvent('start-tour', { detail: { tourId } }));
  };

  const sendMessage = async (textToSend?: string) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || isLoading) return;

    const newMessages: ChatMessage[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(newMessages);
    if (!textToSend) setInput('');
    setIsLoading(true);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);

    try {
      // Enviar solo el historial conversacional real (sin el saludo inicial estático)
      const historyForApi = newMessages
        .slice(1)
        .slice(-10)
        .map(m => ({
          role: m.role,
          text: m.text,
        }));

      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: historyForApi,
          pathname,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const rawText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        data = {
          success: false,
          error: 'El servidor tardó demasiado en responder. Por favor intenta de nuevo.',
        };
      }

      if (!res.ok || !data.success) {
        setMessages(prev => [
          ...prev,
          {
            role: 'model',
            text:
              data.error ||
              'No pude procesar tu consulta en este momento. Intenta de nuevo en unos segundos.',
          },
        ]);
      } else {
        const actions: AssistantAction[] = data.actions || [];
        setMessages(prev => [
          ...prev,
          {
            role: 'model',
            text: data.reply,
            actions,
          },
        ]);

        // Ejecutar acciones seguras de navegación o guía si corresponde
        actions.forEach(action => {
          if (action.type === 'NAVIGATE' && action.url) {
            router.push(action.url);
          } else if (action.type === 'START_TOUR' && action.tourId) {
            setTimeout(() => startTour(action.tourId!), 400);
          }
        });
      }
    } catch (error: any) {
      clearTimeout(timeoutId);
      const isAbort = error?.name === 'AbortError';
      console.error('Error calling AI assistant:', error);
      setMessages(prev => [
        ...prev,
        {
          role: 'model',
          text: isAbort
            ? 'La consulta tardó demasiado en responder. Por favor intenta nuevamente.'
            : 'Error de conexión con el servidor. Verifica tu internet e intenta de nuevo.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  // Renderizado ligero de formato Markdown (negritas, cursivas y saltos de línea)
  const formatMessageText = (text: string) => {
    const normalized = text.replace(/\*\*\s*\n\s*/g, '**');
    return normalized.split('\n').map((line, i) => {
      if (line.trim() === '---') {
        return <hr key={i} className="my-2 border-gray-200" />;
      }
      const parts = line.split(/(\*\*.*?\*\*|\*[^*]+?\*)/g);
      return (
        <p key={i} className={`${line.trim() === '' ? 'h-2' : 'mb-1 last:mb-0'}`}>
          {parts.map((part, j) => {
            if (part.startsWith('**') && part.endsWith('**')) {
              return (
                <strong key={j} className="font-bold">
                  {part.slice(2, -2)}
                </strong>
              );
            }
            if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
              return (
                <span key={j} className="text-gray-600 italic">
                  {part.slice(1, -1)}
                </span>
              );
            }
            return <span key={j}>{part}</span>;
          })}
        </p>
      );
    });
  };

  return (
    <div className="fixed bottom-6 right-6 z-[100] print:hidden flex flex-col items-end">
      {/* Ventana del Asistente IA Administrativo */}
      {isOpen && (
        <div
          style={{ height: '500px', maxHeight: 'calc(100vh - 130px)' }}
          className="bg-white rounded-2xl shadow-2xl border border-blue-200/80 w-[360px] sm:w-[400px] mb-4 overflow-hidden flex flex-col transform transition-all animate-in slide-in-from-bottom-4"
        >
          {/* Cabecera Fija */}
          <div className="bg-gradient-to-r from-[#061266] via-[#0e2a9e] to-[#1877f2] text-white px-4 py-3.5 flex justify-between items-center shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center border border-white/25 shadow-inner">
                <FriendlyAIIcon className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-sm flex items-center gap-1.5">
                  Asistente IA Aztlán
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#fdb515] text-[#061266]">
                    Admin
                  </span>
                </h3>
                <p className="text-[11px] text-blue-100 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-emerald-300" />
                  Consultas y ayuda de la plataforma
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 1 && (
                <button
                  onClick={() => setMessages([INITIAL_MESSAGE])}
                  className="p-1.5 text-white/75 hover:text-white hover:bg-white/15 rounded-lg transition-colors cursor-pointer"
                  title="Limpiar conversación"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-white/80 hover:text-white hover:bg-white/15 rounded-lg transition-colors cursor-pointer"
                title="Cerrar asistente"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Área de Mensajes */}
          <div
            ref={messagesContainerRef}
            className="p-4 flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-3 bg-gray-50/70"
          >
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs ${
                    msg.role === 'user'
                      ? 'bg-[#061266] text-white rounded-br-xs'
                      : 'bg-white text-gray-800 border border-gray-200/80 rounded-bl-xs'
                  }`}
                >
                  {formatMessageText(msg.text)}

                  {/* Botones de acciones sugeridas */}
                  {msg.actions && msg.actions.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-gray-100 flex flex-col gap-1.5">
                      {msg.actions.map((act, aIdx) => {
                        if (act.type === 'WHATSAPP' && act.url) {
                          return (
                            <a
                              key={aIdx}
                              href={act.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              {act.label || 'Abrir WhatsApp'}
                            </a>
                          );
                        }
                        if ((act.type === 'NAVIGATE' || act.type === 'REFRESH_DATA') && act.url) {
                          return (
                            <button
                              key={aIdx}
                              onClick={() => router.push(act.url!)}
                              className="inline-flex items-center justify-between gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 font-bold text-xs transition-colors cursor-pointer"
                            >
                              <span className="flex items-center gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                {act.label || 'Ir a sección'}
                              </span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          );
                        }
                        return null;
                      })}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex items-start">
                <div className="bg-white border border-gray-200/80 rounded-2xl rounded-bl-xs px-3.5 py-2.5 text-xs text-gray-500 flex items-center gap-2 shadow-2xs">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                  <span>Consultando información...</span>
                </div>
              </div>
            )}

            {/* Sugerencias rápidas iniciales */}
            {messages.length === 1 && !isLoading && (
              <div className="pt-2 space-y-1.5">
                <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider px-1">
                  Consultas rápidas:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {quickPrompts.map((prompt, pIdx) => (
                    <button
                      key={pIdx}
                      onClick={() => sendMessage(prompt)}
                      className="text-left text-xs bg-white hover:bg-blue-50 text-blue-800 border border-blue-200/80 rounded-xl px-3 py-1.5 font-medium transition-colors shadow-2xs cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Caja de texto fija abajo */}
          <form
            onSubmit={e => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 bg-white border-t border-gray-200 flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Consulta sobre la plataforma o datos en vivo..."
              disabled={isLoading}
              className="flex-1 text-xs bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className="p-2.5 rounded-xl bg-gradient-to-r from-[#061266] to-[#1877f2] hover:opacity-95 disabled:opacity-40 text-white transition-all cursor-pointer shadow-xs"
              title="Enviar consulta"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Botón Flotante Principal: Diseño cálido, moderno e institucional */}
      <div className="relative group flex items-center gap-2.5">
        {!isOpen && (
          <div className="pointer-events-none opacity-0 translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 bg-white text-[#061266] text-xs font-bold px-3.5 py-2 rounded-full shadow-lg border border-blue-100 flex items-center gap-1.5 whitespace-nowrap">
            <Sparkles className="w-3.5 h-3.5 text-[#fdb515]" />
            <span>Asistente IA · ¿Te ayudo?</span>
          </div>
        )}

        <button
          onClick={() => setIsOpen(!isOpen)}
          className="relative w-15 h-15 rounded-2xl bg-gradient-to-br from-[#061266] via-[#1233a8] to-[#1877f2] hover:from-[#091b8f] hover:to-[#2563eb] text-white shadow-[0_10px_28px_-4px_rgba(24,119,242,0.55)] hover:shadow-[0_14px_32px_-4px_rgba(24,119,242,0.7)] hover:-translate-y-0.5 active:scale-95 transition-all duration-200 flex items-center justify-center ring-2 ring-[#fdb515]/90 ring-offset-2 ring-offset-white cursor-pointer"
          style={{ width: '58px', height: '58px' }}
          aria-label="Abrir Asistente IA Administrativo"
        >
          {isOpen ? (
            <X className="w-6 h-6 transition-transform duration-200" />
          ) : (
            <>
              <FriendlyAIIcon className="w-9 h-9 drop-shadow-sm group-hover:scale-110 transition-transform duration-200" />
              <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-400 border-2 border-white"></span>
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
