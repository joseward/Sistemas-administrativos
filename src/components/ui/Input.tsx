'use client';

import React from 'react';
import { cn } from '@/lib/utils';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helper?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helper, className, disabled, id, ...props }, ref) => {
    const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold text-[#474c57] mb-1"
          >
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={cn(
            'w-full px-3 py-1.5 text-sm border rounded-[5px] transition-colors duration-150',
            'text-[#1a1d24] placeholder-[#8b909a]',
            'focus:outline-none focus:border-[#061266] focus:ring-1 focus:ring-[#061266]/20',
            error
              ? 'border-[#dc2626] bg-[#fef2f2] focus:border-[#dc2626] focus:ring-[#dc2626]/20'
              : 'border-[#cfccc4] bg-white hover:border-[#b5b1a7]',
            disabled && 'bg-[#efede8] text-[#6b7280] cursor-not-allowed',
            className
          )}
          disabled={disabled}
          {...props}
        />
        {error && <p className="mt-1 text-xs text-[#b91c1c]">{error}</p>}
        {helper && !error && <p className="mt-1 text-xs text-[#6b7280]">{helper}</p>}
      </div>
    );
  }
);
Input.displayName = 'Input';
