'use client';

import React, { useEffect } from 'react';
import { cn } from '@/lib/utils';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  footer,
  size = 'md',
}: ModalProps) {
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sizeStyles = {
    sm: 'w-full max-w-sm',
    md: 'w-full max-w-md',
    lg: 'w-full max-w-lg',
    xl: 'w-full max-w-4xl',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-[#0e1326]/45 transition-opacity"
        onClick={onClose}
      />

      <div
        className={cn(
          'relative bg-white rounded-[6px] border border-[#dcd9d0] shadow-lg max-h-[90vh] flex flex-col overflow-hidden',
          sizeStyles[size]
        )}
      >
        {title && (
          <div className="flex items-center justify-between border-b border-[#e8e6e0] px-5 py-3.5 shrink-0">
            <h2 className="text-base font-semibold text-[#1a1d24]">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              className="text-[#6b7280] hover:text-[#1a1d24] p-1 rounded-[4px] hover:bg-[#f6f5f2] transition-colors cursor-pointer"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="p-5 overflow-y-auto flex-1">{children}</div>

        {footer && (
          <div className="border-t border-[#e8e6e0] px-5 py-3 bg-[#f8f7f4] shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
