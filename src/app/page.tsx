'use client';

import Link from 'next/link';
import { DashboardMetrics } from '@/components/dashboard/DashboardMetrics';
import {
  Users,
  Calendar,
  GraduationCap,
  Link as LinkIcon,
  FileSignature,
  FolderOpen,
  CheckSquare,
  Shield,
  ArrowRight,
  BookOpen,
} from 'lucide-react';

const MODULES = [
  {
    href: '/maestros',
    title: 'Maestros',
    description: 'Gestionar docentes, disponibilidad y recordatorios.',
    accent: '#061266',
    iconBg: 'bg-[#061266]/10 text-[#061266]',
    linkText: 'text-[#061266]',
    icon: Users,
  },
  {
    href: '/horarios',
    title: 'Horarios',
    description: 'Asignar días, horas, aulas y exportar a Excel.',
    accent: '#fdb515',
    iconBg: 'bg-[#fdb515]/15 text-[#d99500]',
    linkText: 'text-[#d99500]',
    icon: Calendar,
  },
  {
    href: '/grupos',
    title: 'Grupos',
    description: 'Configurar grupos por grado, tutor y materias.',
    accent: '#061266',
    iconBg: 'bg-[#061266]/10 text-[#061266]',
    linkText: 'text-[#061266]',
    icon: GraduationCap,
  },
  {
    href: '/fusion-grupos',
    title: 'Fusión',
    description: 'Unir materias compartidas entre distintas carreras.',
    accent: '#f97316',
    iconBg: 'bg-[#f97316]/10 text-[#f97316]',
    linkText: 'text-[#f97316]',
    icon: LinkIcon,
  },
  {
    href: '/maestros/contratos',
    title: 'Contratos',
    description: 'Generar e imprimir Anexo I y contratos docentes.',
    accent: '#ff2a55',
    iconBg: 'bg-[#ff2a55]/10 text-[#ff2a55]',
    linkText: 'text-[#ff2a55]',
    icon: FileSignature,
  },
  {
    href: '/documentos',
    title: 'Documentos',
    description: 'Control de expedientes y descarga en .ZIP.',
    accent: '#0ea5e9',
    iconBg: 'bg-[#0ea5e9]/10 text-[#0ea5e9]',
    linkText: 'text-[#0ea5e9]',
    icon: FolderOpen,
  },
  {
    href: '/asistencia',
    title: 'Asistencia',
    description: 'Generar e imprimir listas de asistencia docente.',
    accent: '#10b981',
    iconBg: 'bg-[#10b981]/10 text-[#10b981]',
    linkText: 'text-[#10b981]',
    icon: CheckSquare,
  },
  {
    href: '/usuarios',
    title: 'Usuarios',
    description: 'Gestión de accesos, contraseñas y seguridad.',
    accent: '#8b5cf6',
    iconBg: 'bg-[#8b5cf6]/10 text-[#8b5cf6]',
    linkText: 'text-[#8b5cf6]',
    icon: Shield,
  },
];

export default function Home() {
  return (
    <main className="bg-transparent px-4 sm:px-6 py-4">
      <div className="max-w-7xl mx-auto">
        {/* Header Compacto en una sola fila para que todo el panel quepa en pantalla */}
        <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#061266] tracking-tight leading-tight">
              Panel de Administración
            </h1>
            <p className="text-xs sm:text-sm text-gray-500">
              Gestión eficiente de docentes, horarios, grupos y asistencia
            </p>
          </div>
          <Link
            href="/manual"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white hover:bg-blue-50 text-[#061266] border border-blue-200 shadow-2xs text-xs font-extrabold transition-all self-start sm:self-auto shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5 text-blue-600" />
            Manual de Usuario (Admin y Docente)
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Panel de Métricas en Tiempo Real (Barra de Avance + 4 Semáforos) */}
        <DashboardMetrics />

        {/* Grid Compacto de los 8 Módulos (2 filas × 4 columnas visibles sin scroll) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {MODULES.map(mod => {
            const Icon = mod.icon;
            return (
              <Link key={mod.href} href={mod.href} className="group h-full">
                <div className="bg-white rounded-xl shadow-xs border border-gray-100 px-4 py-3.5 h-full transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 relative overflow-hidden flex flex-col justify-between">
                  <div
                    className="absolute top-0 left-0 w-1 h-full"
                    style={{ backgroundColor: mod.accent }}
                  />
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                      <div
                        className={`w-10 h-10 ${mod.iconBg} rounded-lg flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <h3 className="text-base font-bold text-gray-900 leading-tight">
                        {mod.title}
                      </h3>
                    </div>
                    <p className="text-gray-500 text-xs leading-snug mb-3">
                      {mod.description}
                    </p>
                  </div>
                  <div
                    className={`flex items-center ${mod.linkText} font-semibold text-xs group-hover:gap-2 transition-all gap-1`}
                  >
                    Ingresar <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </main>
  );
}
