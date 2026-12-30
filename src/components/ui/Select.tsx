'use client';

import React from 'react';
import { cn } from '@/lib/utils';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: Array<{ value: string | number; label: string }>;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, options, className, disabled, id, ...props }, ref) => {
    const selectId = id || label?.toLowerCase().replace(/\s+/g, '-');

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={selectId}
            className="block text-xs font-semibold text-[#474c57] mb-1"
          >
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          className={cn(
            'w-full px-3 py-1.5 text-sm border rounded-[5px] transition-colors duration-150',
            'text-[#1a1d24] bg-white',
            'focus:outline-none focus:border-[#061266] focus:ring-1 focus:ring-[#061266]/20',
            error
              ? 'border-[#dc2626] bg-[#fef2f2] focus:border-[#dc2626] focus:ring-[#dc2626]/20'
              : 'border-[#cfccc4] hover:border-[#b5b1a7]',
            disabled && 'bg-[#efede8] text-[#6b7280] cursor-not-allowed',
            className
          )}
          disabled={disabled}
          {...props}
        >
          {!options?.some(opt => opt.value === '') && (
            <option value="">Seleccionar opción</option>
          )}
          {options?.map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {error && <p className="mt-1 text-xs text-[#b91c1c]">{error}</p>}
      </div>
    );
  }
);
Select.displayName = 'Select';
