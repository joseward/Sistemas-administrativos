'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  children,
  className,
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  const baseStyles =
    'inline-flex items-center justify-center gap-1.5 font-medium rounded-[5px] transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap';

  const variantStyles = {
    primary: 'bg-[#061266] text-white hover:bg-[#0c1e8c] border border-[#061266]',
    secondary: 'bg-[#efede8] text-[#1a1d24] hover:bg-[#e5e2da] border border-[#dcd9d0]',
    danger: 'bg-[#b91c1c] text-white hover:bg-[#991b1b] border border-[#b91c1c]',
    outline: 'bg-white border border-[#cfccc4] text-[#1a1d24] hover:bg-[#f6f5f2] hover:border-[#b5b1a7]',
  };

  const sizeStyles = {
    sm: 'px-2.5 py-1 text-xs',
    md: 'px-3.5 py-1.5 text-sm',
    lg: 'px-4 py-2 text-sm font-semibold',
  };

  return (
    <button
      type={type}
      className={cn(baseStyles, variantStyles[variant], sizeStyles[size], className)}
      disabled={isLoading || disabled}
      {...props}
    >
      {isLoading ? (
        <>
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>Procesando…</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
