'use client';

import React, { useState, useRef, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { X, Send, ArrowRight, Loader2, Trash2, HelpCircle } from 'lucide-react';

interface AssistantAction {
  type: 'NAVIGATE' | 'START_TOUR' | 'REFRESH_DATA';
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
  text: 'Consulta el estado de maestros, materias pendientes, expedientes o cómo realizar un trámite dentro del sistema.',
};

export function ContextualAssistant() {
  const pathname = usePathname();
  const router = useRouter();
  const [isAdmin, setIsAdmin] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pathname || pathname.startsWith('/login') || pathname.startsWith('/portal-docente')) {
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

  // Escuchar el botón discreto "Ayuda" en la barra lateral
  useEffect(() => {
    const onToggle = () => setIsOpen(prev => !prev);
    window.addEventListener('toggle-help-assistant', onToggle);
    return () => window.removeEventListener('toggle-help-assistant', onToggle);
  }, []);

  useEffect(() => {
    if (isOpen && messagesContainerRef.current) {
      const container = messagesContainerRef.current;
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    }
  }, [messages, isOpen, isLoading]);

  if (!isAdmin || !isOpen || !pathname || pathname.startsWith('/login') || pathname.startsWith('/portal-docente')) {
    return null;
  }

  const getQuickPrompts = () => {
    if (pathname.includes('/horarios')) {
      return [
        '¿Qué materias faltan por asignar?',
        '¿Qué docentes tienen horario en borrador?',
      ];
    }
    if (pathname.includes('/documentos')) {
      return [
        '¿A qué maestros les faltan documentos?',
        '¿Cuáles son los 10 documentos obligatorios?',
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
      const historyForApi = newMessages
        .slice(1)
        .slice(-10)
        .map(m => ({ role: m.role, text: m.text }));

      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: historyForApi, pathname }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const rawText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        data = { success: false, error: 'El servidor tardó demasiado en responder. Intenta de nuevo.' };
      }

      if (!res.ok || !data.success) {
        setMessages(prev => [
          ...prev,
          { role: 'model', text: data.error || 'No se pudo procesar la consulta en este momento.' },
        ]);
      } else {
        const actions: AssistantAction[] = data.actions || [];
        setMessages(prev => [...prev, { role: 'model', text: data.reply, actions }]);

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
      setMessages(prev => [
        ...prev,
        {
          role: 'model',
          text:
            error?.name === 'AbortError'
              ? 'La consulta excedió el tiempo de espera. Intenta de nuevo.'
              : 'Error de conexión con el servidor.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const formatMessageText = (text: string) => {
    const normalized = text.replace(/\*\*\s*\n\s*/g, '**');
    return normalized.split('\n').map((line, i) => {
      if (line.trim() === '---') return <hr key={i} className="my-2 border-[#e2e0da]" />;
      const parts = line.split(/(\*\*.*?\*\*|\*[^*]+?\*)/g);
      return (
        <p key={i} className={`${line.trim() === '' ? 'h-2' : 'mb-1 last:mb-0'}`}>
          {parts.map((part, j) => {
            if (part.startsWith('**') && part.endsWith('**')) {
              return <strong key={j} className="font-semibold">{part.slice(2, -2)}</strong>;
            }
            if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
              return <span key={j} className="text-[#565b66] italic">{part.slice(1, -1)}</span>;
            }
            return <span key={j}>{part}</span>;
          })}
        </p>
      );
    });
  };

  return (
    <div className="fixed bottom-4 left-4 md:left-60 z-[100] print:hidden">
      <div
        style={{ height: '460px', maxHeight: 'calc(100vh - 80px)' }}
        className="bg-white rounded-[6px] shadow-lg border border-[#cfccc4] w-[340px] sm:w-[380px] overflow-hidden flex flex-col"
      >
        {/* Cabecera sobria */}
        <div className="bg-[#061266] text-white px-4 py-3 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#fdb515]" />
            <div>
              <h3 className="font-semibold text-sm leading-tight">Ayuda del sistema</h3>
              <p className="text-[11px] text-blue-200/80">Consultas administrativas</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {messages.length > 1 && (
              <button
                type="button"
                onClick={() => setMessages([INITIAL_MESSAGE])}
                className="p-1 text-blue-200 hover:text-white hover:bg-white/10 rounded cursor-pointer"
                title="Limpiar historial"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 text-blue-200 hover:text-white hover:bg-white/10 rounded cursor-pointer"
              title="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mensajes */}
        <div
          ref={messagesContainerRef}
          className="p-3.5 flex-1 min-h-0 overflow-y-auto space-y-2.5 bg-[#f8f7f4]"
        >
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[90%] rounded-[5px] px-3 py-2 text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#061266] text-white'
                    : 'bg-white text-[#1a1d24] border border-[#e2e0da]'
                }`}
              >
                {formatMessageText(msg.text)}
                {msg.actions && msg.actions.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-[#efede8] flex flex-col gap-1">
                    {msg.actions.map((act, aIdx) => {
                      if ((act.type === 'NAVIGATE' || act.type === 'REFRESH_DATA') && act.url) {
                        return (
                          <button
                            key={aIdx}
                            type="button"
                            onClick={() => router.push(act.url!)}
                            className="inline-flex items-center justify-between gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#f6f5f2] hover:bg-[#efede8] text-[#061266] border border-[#dcd9d0] font-medium text-xs cursor-pointer"
                          >
                            <span>{act.label || 'Ir a sección'}</span>
                            <ArrowRight className="w-3 h-3" />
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
              <div className="bg-white border border-[#e2e0da] rounded-[5px] px-3 py-2 text-xs text-[#565b66] flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#061266]" />
                <span>Consultando…</span>
              </div>
            </div>
          )}

          {messages.length === 1 && !isLoading && (
            <div className="pt-1 space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#8b909a]">
                Consultas frecuentes
              </p>
              <div className="flex flex-col gap-1">
                {quickPrompts.map((prompt, pIdx) => (
                  <button
                    key={pIdx}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="text-left text-xs bg-white hover:bg-[#efede8] text-[#1a1d24] border border-[#e2e0da] rounded-[4px] px-2.5 py-1.5 transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Input */}
        <form
          onSubmit={e => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-2.5 bg-white border-t border-[#e2e0da] flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="Escribe una consulta sobre la plataforma…"
            disabled={isLoading}
            className="flex-1 text-xs bg-[#f8f7f4] border border-[#cfccc4] rounded-[4px] px-3 py-2 outline-none focus:bg-white focus:border-[#061266] disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="p-2 rounded-[4px] bg-[#061266] hover:bg-[#0c1e8c] disabled:opacity-40 text-white transition-colors cursor-pointer"
            title="Enviar"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
