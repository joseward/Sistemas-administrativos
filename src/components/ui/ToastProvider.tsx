'use client';

import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  toast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType>({
  toast: () => {},
});

export function showToast(message: string, type: ToastType = 'info') {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('app-toast', { detail: { message, type } }));
  }
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const toast = useCallback(
    (message: string, type: ToastType = 'info') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts(prev => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => {
        dismiss(id);
      }, 3800);
    },
    [dismiss]
  );

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.message) {
        toast(detail.message, detail.type || 'info');
      }
    };
    window.addEventListener('app-toast', handler);
    return () => window.removeEventListener('app-toast', handler);
  }, [toast]);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed bottom-5 right-5 z-[120] flex flex-col gap-2 max-w-sm w-full pointer-events-none print:hidden">
        {toasts.map(item => {
          const borderAccent =
            item.type === 'success'
              ? 'border-l-[#15803d]'
              : item.type === 'error'
                ? 'border-l-[#b91c1c]'
                : item.type === 'warning'
                  ? 'border-l-[#b45309]'
                  : 'border-l-[#061266]';

          const Icon =
            item.type === 'success'
              ? CheckCircle2
              : item.type === 'error'
                ? AlertCircle
                : item.type === 'warning'
                  ? AlertTriangle
                  : Info;

          const iconColor =
            item.type === 'success'
              ? 'text-[#15803d]'
              : item.type === 'error'
                ? 'text-[#b91c1c]'
                : item.type === 'warning'
                  ? 'text-[#b45309]'
                  : 'text-[#061266]';

          return (
            <div
              key={item.id}
              className={`pointer-events-auto flex items-start gap-2.5 px-3.5 py-2.5 rounded-[5px] bg-white border border-[#dcd9d0] border-l-[3px] ${borderAccent} shadow-md text-xs text-[#1a1d24] font-medium`}
            >
              <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} />
              <span className="flex-1 leading-snug">{item.message}</span>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                className="text-[#8b909a] hover:text-[#1a1d24] cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
