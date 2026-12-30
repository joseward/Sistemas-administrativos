'use client';

import React from 'react';
import Link from 'next/link';

interface PageHeaderProps {
  section?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export function PageHeader({ section, title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="mb-5 pb-3.5 border-b border-[#e2e0da] flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 print:hidden">
      <div className="min-w-0">
        {section && (
          <div className="text-[11px] font-medium text-[#6b7280] mb-0.5 flex items-center gap-1.5">
            <Link href="/" className="hover:text-[#061266] transition-colors">
              Inicio
            </Link>
            <span>/</span>
            <span>{section}</span>
          </div>
        )}
        <h1 className="text-[22px] sm:text-[24px] font-semibold text-[#1a1d24] tracking-tight leading-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="text-xs text-[#565b66] mt-0.5 leading-normal">{subtitle}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
      )}
    </div>
  );
}
