'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  Users,
  GraduationCap,
  Link2,
  Calendar,
  FileSignature,
  FolderOpen,
  CheckSquare,
  ShieldCheck,
  BookOpen,
  HelpCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  CalendarRange,
} from 'lucide-react';
import { HeaderUserMenu } from '@/components/layout/HeaderUserMenu';
import { cn } from '@/lib/utils';

interface NavGroup {
  label?: string;
  items: Array<{
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    exact?: boolean;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    items: [{ href: '/', label: 'Inicio', icon: Home, exact: true }],
  },
  {
    label: 'Planeación',
    items: [
      { href: '/maestros', label: 'Maestros', icon: Users, exact: true },
      { href: '/grupos', label: 'Grupos', icon: GraduationCap },
      { href: '/fusion-grupos', label: 'Fusión', icon: Link2 },
      { href: '/horarios', label: 'Horarios', icon: Calendar },
    ],
  },
  {
    label: 'Documentación',
    items: [
      { href: '/maestros/contratos', label: 'Contratos', icon: FileSignature },
      { href: '/documentos', label: 'Expedientes', icon: FolderOpen },
      { href: '/asistencia', label: 'Asistencia', icon: CheckSquare },
    ],
  },
  {
    label: 'Sistema',
    items: [
      { href: '/usuarios', label: 'Accesos', icon: ShieldCheck },
      { href: '/manual', label: 'Manual', icon: BookOpen },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [academicYears, setAcademicYears] = useState<string[]>([]);
  const [bimestres, setBimestres] = useState<Array<{ value: number; label: string }>>([]);
  const [selectedYear, setSelectedYear] = useState<string>('');
  const [selectedModulo, setSelectedModulo] = useState<string>('');
  const [isDocenteRole, setIsDocenteRole] = useState(false);

  const isLogin = pathname === '/login';
  const isPortalDocente = pathname?.startsWith('/portal-docente');
  const isDocenteManual =
    pathname === '/manual' &&
    typeof window !== 'undefined' &&
    window.location.search.includes('role=docente');

  // Cerrar drawer móvil al cambiar de ruta
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Cargar ciclo escolar activo, módulos y rol (sincronizado con Gestión de Catálogos)
  useEffect(() => {
    if (isLogin) return;

    fetch(`/api/auth/me?t=${Date.now()}`, { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data?.role === 'docente') {
          setIsDocenteRole(true);
        } else {
          setIsDocenteRole(false);
        }
      })
      .catch(() => {});

    if (isPortalDocente) return;

    const loadCatalogBar = () => {
      const ts = Date.now();
      const opts: RequestInit = { cache: 'no-store' };

      fetch(`/api/academic-years?t=${ts}`, opts)
        .then(r => (r.ok ? r.json() : []))
        .then(data => {
          const list = Array.isArray(data)
            ? data
                .map((y: any) => y.value)
                .filter(Boolean)
                .sort((a: string, b: string) => b.localeCompare(a, 'es', { numeric: true }))
            : [];
          setAcademicYears(list);
          if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('aztlan_active_year');
            if (saved && list.includes(saved)) {
              setSelectedYear(saved);
            } else {
              setSelectedYear('');
            }
          }
        })
        .catch(() => {});

      fetch(`/api/bimestres?t=${ts}`, opts)
        .then(r => (r.ok ? r.json() : []))
        .then(data => {
          const list = Array.isArray(data)
            ? data
                .map((b: any) => ({ value: Number(b.value), label: String(b.label || `Módulo ${b.value}`) }))
                .filter(b => !Number.isNaN(b.value))
                .sort((a, b) => a.value - b.value)
            : [];
          setBimestres(list);
          if (typeof window !== 'undefined') {
            const savedMod = localStorage.getItem('aztlan_active_modulo_val');
            if (savedMod && list.some(b => String(b.value) === savedMod)) {
              setSelectedModulo(savedMod);
            } else {
              setSelectedModulo('');
            }
          }
        })
        .catch(() => {});
    };

    loadCatalogBar();
    window.addEventListener('catalog-updated', loadCatalogBar);
    return () => window.removeEventListener('catalog-updated', loadCatalogBar);
  }, [isLogin, isPortalDocente]);

  const handleYearChange = (val: string) => {
    setSelectedYear(val);
    if (typeof window !== 'undefined') {
      localStorage.setItem('aztlan_active_year', val);
      window.dispatchEvent(
        new CustomEvent('cycle-changed', { detail: { year: val, modulo: selectedModulo } })
      );
    }
  };

  const handleModuloChange = (val: string) => {
    setSelectedModulo(val);
    if (typeof window !== 'undefined') {
      localStorage.setItem('aztlan_active_modulo_val', val);
      window.dispatchEvent(
        new CustomEvent('cycle-changed', { detail: { year: selectedYear, modulo: val } })
      );
    }
  };

  // 1. Login: sin shell
  if (isLogin) {
    return <main>{children}</main>;
  }

  // 2. Portal Docente o Manual de Docente: cabecera sobria institucional sin barra lateral admin
  if (isPortalDocente || isDocenteManual || isDocenteRole) {
    return (
      <div className="min-h-screen flex flex-col bg-[#f6f5f2]">
        <header className="bg-[#061266] text-white border-b-2 border-[#fdb515] sticky top-0 z-40 print:hidden">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
            <Link
              href="/portal-docente"
              className="flex items-center gap-3 hover:opacity-90 transition-opacity"
            >
              <img
                src="/logo.png"
                alt="Universidad Aztlán"
                className="h-8 w-auto brightness-0 invert object-contain"
              />
              <span className="text-xs font-medium text-blue-200 border-l border-white/20 pl-3 hidden sm:inline">
                Portal Docente
              </span>
            </Link>
            <HeaderUserMenu variant="dark" />
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </div>
    );
  }

  // 3. Panel Administrativo: barra lateral institucional + barra de ciclo global
  const renderNavLinks = (isCollapsed: boolean) => (
    <div className="flex-1 overflow-y-auto py-3 px-2 space-y-4">
      {NAV_GROUPS.map((group, gIdx) => (
        <div key={gIdx}>
          {group.label && !isCollapsed && (
            <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-blue-300/70">
              {group.label}
            </p>
          )}
          <div className="space-y-0.5">
            {group.items.map(item => {
              const Icon = item.icon;
              const isActive = item.exact
                ? pathname === item.href
                : pathname === item.href || pathname?.startsWith(item.href + '/');

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={isCollapsed ? item.label : undefined}
                  className={cn(
                    'flex items-center gap-2.5 px-2.5 py-2 rounded-[4px] text-[13px] font-medium transition-colors relative',
                    isActive
                      ? 'bg-white/12 text-white font-semibold'
                      : 'text-blue-100/80 hover:text-white hover:bg-white/[0.06]',
                    isCollapsed && 'justify-center px-2'
                  )}
                >
                  {isActive && (
                    <span className="absolute left-0 top-1 bottom-1 w-[3px] bg-[#fdb515] rounded-r" />
                  )}
                  <Icon
                    className={cn(
                      'w-4 h-4 shrink-0',
                      isActive ? 'text-[#fdb515]' : 'text-blue-200/75'
                    )}
                  />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f6f5f2] print:bg-white print:block">
      {/* Barra lateral fija (escritorio) */}
      <aside
        className={cn(
          'hidden md:flex flex-col bg-[#061266] text-white border-r border-[#0f1d7a] sticky top-0 h-screen shrink-0 transition-[width] duration-150 print:hidden z-30',
          collapsed ? 'w-14' : 'w-56'
        )}
      >
        {/* Marca */}
        <div
          className={cn(
            'h-12 border-b border-white/10 px-3 flex items-center shrink-0',
            collapsed ? 'justify-center' : 'justify-between'
          )}
        >
          {!collapsed && (
            <Link href="/" className="flex items-center gap-2 min-w-0">
              <img
                src="/logo.png"
                alt="Universidad Aztlán"
                className="h-7 w-auto brightness-0 invert object-contain"
              />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="p-1.5 text-blue-200/80 hover:text-white hover:bg-white/10 rounded-[4px] transition-colors cursor-pointer"
            title={collapsed ? 'Expandir menú' : 'Contraer menú'}
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Enlaces */}
        {renderNavLinks(collapsed)}

        {/* Botón discreto de Ayuda (Asistente) */}
        <div className="p-2 border-t border-white/10 shrink-0">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event('toggle-help-assistant'))}
            title="Ayuda del sistema"
            className={cn(
              'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[4px] text-[13px] font-medium text-blue-100/85 hover:text-white hover:bg-white/10 transition-colors cursor-pointer',
              collapsed && 'justify-center px-2'
            )}
          >
            <HelpCircle className="w-4 h-4 shrink-0 text-blue-200/80" />
            {!collapsed && <span>Ayuda</span>}
          </button>
        </div>
      </aside>

      {/* Drawer móvil */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex print:hidden">
          <div
            className="fixed inset-0 bg-[#0e1326]/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-60 max-w-[80vw] bg-[#061266] text-white flex flex-col h-full shadow-xl">
            <div className="h-12 border-b border-white/10 px-3 flex items-center justify-between">
              <img
                src="/logo.png"
                alt="Universidad Aztlán"
                className="h-7 w-auto brightness-0 invert object-contain"
              />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-blue-200 hover:text-white rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderNavLinks(false)}
            <div className="p-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  window.dispatchEvent(new Event('toggle-help-assistant'));
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[4px] text-[13px] font-medium text-blue-100 hover:bg-white/10"
              >
                <HelpCircle className="w-4 h-4 text-blue-200" />
                <span>Ayuda</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Columna principal */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Barra superior de contexto global */}
        <header className="h-12 bg-white border-b border-[#e2e0da] sticky top-0 z-20 px-4 sm:px-6 flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-1.5 text-[#474c57] hover:text-[#1a1d24] hover:bg-[#f6f5f2] rounded-[4px]"
              aria-label="Abrir menú"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Selector global de ciclo escolar y módulo */}
            <div className="flex items-center gap-2 text-xs text-[#474c57]">
              <CalendarRange className="w-3.5 h-3.5 text-[#061266] shrink-0 hidden sm:block" />
              <span className="font-semibold text-[#6b7280] hidden sm:inline">Ciclo:</span>
              <select
                aria-label="Ciclo escolar activo"
                value={selectedYear}
                onChange={e => handleYearChange(e.target.value)}
                className="bg-[#f6f5f2] border border-[#dcd9d0] rounded-[4px] px-2 py-1 text-xs font-semibold text-[#1a1d24] focus:outline-none focus:border-[#061266] cursor-pointer"
              >
                <option value="">Todos los ciclos</option>
                {academicYears.map(yr => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
              <span className="text-[#cfccc4]">·</span>
              <select
                aria-label="Módulo activo"
                value={selectedModulo}
                onChange={e => handleModuloChange(e.target.value)}
                className="bg-[#f6f5f2] border border-[#dcd9d0] rounded-[4px] px-2 py-1 text-xs font-medium text-[#1a1d24] focus:outline-none focus:border-[#061266] cursor-pointer"
              >
                <option value="">Todos los módulos</option>
                {(bimestres.length > 0
                  ? bimestres
                  : [
                      { value: 1, label: 'Módulo 1' },
                      { value: 2, label: 'Módulo 2' },
                    ]
                ).map(b => (
                  <option key={b.value} value={String(b.value)}>
                    {b.label}
                  </option>
                ))}
              </select>
              <span className="hidden lg:inline text-[11px] text-[#8b909a] border-l border-[#e2e0da] pl-2.5 ml-1">
                Playa del Carmen
              </span>
            </div>
          </div>

          <HeaderUserMenu variant="light" />
        </header>

        {/* Contenido de la sección */}
        <main className="flex-1 w-full min-w-0 overflow-x-clip print:p-0 print:overflow-visible">
          {children}
        </main>

        {/* Pie de página institucional discreto */}
        <footer className="border-t border-[#e2e0da] bg-[#f6f5f2] px-6 py-2.5 text-[11px] text-[#6b7280] flex flex-wrap items-center justify-between gap-2 print:hidden">
          <span>Universidad Aztlán · Sede Playa del Carmen · Control Escolar</span>
          <span className="tabular-nums">
            {selectedYear || 'Todos los ciclos'} ·{' '}
            {selectedModulo
              ? bimestres.find(b => String(b.value) === selectedModulo)?.label || `Módulo ${selectedModulo}`
              : 'Todos los módulos'}
          </span>
        </footer>
      </div>
    </div>
  );
}
