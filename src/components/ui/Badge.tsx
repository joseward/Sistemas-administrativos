'use client';

import React from 'react';
import { cn } from '@/lib/utils';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'success' | 'warning' | 'danger' | 'info';
  size?: 'sm' | 'md';
}

export function Badge({
  variant = 'info',
  size = 'sm',
  children,
  className,
  ...props
}: BadgeProps) {
  const dotColors = {
    success: 'bg-[#15803d]',
    warning: 'bg-[#b45309]',
    danger: 'bg-[#b91c1c]',
    info: 'bg-[#1d4ed8]',
  };

  const textColors = {
    success: 'text-[#166534]',
    warning: 'text-[#92400e]',
    danger: 'text-[#991b1b]',
    info: 'text-[#1e3a8a]',
  };

  const sizeStyles = {
    sm: 'text-xs font-medium',
    md: 'text-sm font-medium',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap',
        textColors[variant],
        sizeStyles[size],
        className
      )}
      {...props}
    >
      <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', dotColors[variant])} />
      <span>{children}</span>
    </span>
  );
}
