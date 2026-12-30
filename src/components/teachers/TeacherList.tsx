'use client';

import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { useSearchParams } from 'next/navigation';
import { Button, Badge, LoadingSpinner, Input } from '@/components/ui';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { showToast } from '@/components/ui/ToastProvider';

interface Teacher {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  cedula?: string;
  contractStatus: 'active' | 'inactive' | 'pending';
  schedulesPublishedAt?: string | null;
  createdAt: string;
  createdByUser?: {
    firstName: string | null;
    lastName: string | null;
    email: string;
  } | null;
}

interface PaginationData {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

interface TeacherListProps {
  schoolId?: string;
  onEdit?: (teacher: Teacher) => void;
  onDelete?: (teacherId: string) => void;
  onSelectTeacher?: (teacher: Teacher) => void;
}

type StatusTab = 'all' | 'active' | 'inactive' | 'missing_availability';

export function TeacherList({ onEdit, onDelete, onSelectTeacher }: TeacherListProps) {
  const searchParams = useSearchParams();
  const filterParam = searchParams.get('filter');

  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<StatusTab>(
    filterParam === 'missing_availability' ? 'missing_availability' : 'all'
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState<PaginationData | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [availability, setAvailability] = useState<any[]>([]);

  useEffect(() => {
    if (filterParam === 'missing_availability') {
      setActiveTab('missing_availability');
    }
  }, [filterParam]);

  useEffect(() => {
    fetchTeachers();
  }, [currentPage]);

  useEffect(() => {
    const loadAvailability = () => {
      fetch(`/api/availability?t=${Date.now()}`, { cache: 'no-store' })
        .then(res => res.json())
        .then(data => {
          if (data.success && Array.isArray(data.data)) {
            setAvailability(data.data);
          }
        })
        .catch(console.error);
    };

    loadAvailability();
    const onSync = () => {
      fetchTeachers();
      loadAvailability();
    };
    window.addEventListener('catalog-updated', onSync);
    window.addEventListener('focus', loadAvailability);
    return () => {
      window.removeEventListener('catalog-updated', onSync);
      window.removeEventListener('focus', loadAvailability);
    };
  }, []);

  const fetchTeachers = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await axios.get('/api/teachers', {
        params: {
          page: currentPage,
          limit: 50,
          t: Date.now(),
        },
      });

      if (response.data.success) {
        setTeachers(response.data.data || []);
        setPagination(response.data.pagination || null);
      }
    } catch (err) {
      console.error('Error fetching teachers:', err);
      setError('No se pudo cargar el padrón de maestros.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (e: React.MouseEvent, teacherId: string) => {
    e.stopPropagation();
    if (!confirm('¿Confirmas eliminar a este maestro y su cuenta de acceso?')) {
      return;
    }

    setDeleting(teacherId);
    try {
      const response = await fetch(`/api/teachers/${teacherId}`, {
        method: 'DELETE',
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Error al eliminar');
      }

      setTeachers(teachers.filter(t => t.id !== teacherId));
      showToast('Maestro eliminado.', 'success');
      if (onDelete) onDelete(teacherId);
    } catch (err: any) {
      setError(err.message || 'Error al eliminar el maestro');
      showToast(err.message || 'Error al eliminar el maestro', 'error');
    } finally {
      setDeleting(null);
    }
  };

  const availTeacherSet = useMemo(() => {
    return new Set(
      availability.filter(a => a.isAvailable !== false).map(a => a.teacherId)
    );
  }, [availability]);

  const tabCounts = useMemo(() => {
    return {
      all: teachers.length,
      active: teachers.filter(t => t.contractStatus === 'active').length,
      inactive: teachers.filter(t => t.contractStatus !== 'active').length,
      missing_availability: teachers.filter(
        t => t.contractStatus !== 'inactive' && !availTeacherSet.has(t.id)
      ).length,
    };
  }, [teachers, availTeacherSet]);

  const filteredTeachers = useMemo(() => {
    const searchLower = searchTerm.trim().toLowerCase();
    return teachers.filter(teacher => {
      if (searchLower) {
        const matches =
          teacher.firstName.toLowerCase().includes(searchLower) ||
          teacher.lastName.toLowerCase().includes(searchLower) ||
          teacher.email.toLowerCase().includes(searchLower);
        if (!matches) return false;
      }

      if (activeTab === 'active' && teacher.contractStatus !== 'active') return false;
      if (activeTab === 'inactive' && teacher.contractStatus === 'active') return false;
      if (activeTab === 'missing_availability') {
        if (teacher.contractStatus === 'inactive') return false;
        if (availTeacherSet.has(teacher.id)) return false;
      }
      return true;
    });
  }, [teachers, searchTerm, activeTab, availTeacherSet]);

  const getStatusBadge = (status: 'active' | 'inactive' | 'pending') => {
    const variants = {
      active: 'success',
      inactive: 'danger',
      pending: 'warning',
    } as const;

    const labels = {
      active: 'Activo',
      inactive: 'Inactivo',
      pending: 'Pendiente',
    };

    return <Badge variant={variants[status]}>{labels[status]}</Badge>;
  };

  if (loading && teachers.length === 0) {
    return <LoadingSpinner />;
  }

  return (
    <div className="space-y-3">
      {/* Pestañas de filtro + buscador en una sola fila */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-1 border-b sm:border-b-0 border-[#e2e0da] overflow-x-auto no-scrollbar">
          {(
            [
              { key: 'all', label: 'Todos' },
              { key: 'active', label: 'Activos' },
              { key: 'inactive', label: 'Inactivos / Pend.' },
              { key: 'missing_availability', label: 'Sin disponibilidad' },
            ] as Array<{ key: StatusTab; label: string }>
          ).map(tab => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                'px-3 py-1.5 rounded-[4px] text-xs font-medium whitespace-nowrap transition-colors cursor-pointer',
                activeTab === tab.key
                  ? 'bg-[#061266] text-white'
                  : 'text-[#565b66] hover:bg-[#efede8] hover:text-[#1a1d24]'
              )}
            >
              {tab.label}{' '}
              <span
                className={cn(
                  'ml-1 tabular-nums',
                  activeTab === tab.key ? 'text-blue-200' : 'text-[#8b909a]'
                )}
              >
                {tabCounts[tab.key]}
              </span>
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#8b909a] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <Input
            placeholder="Buscar docente o correo…"
            value={searchTerm}
            onChange={e => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="pl-8 text-xs"
          />
        </div>
      </div>

      {error && (
        <div className="p-3 bg-[#fef2f2] border border-[#fecaca] rounded-[5px] text-xs text-[#991b1b]">
          {error}
        </div>
      )}

      {/* Tabla densa institucional */}
      <div className="bg-white rounded-[6px] border border-[#e2e0da] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="bg-[#f8f7f4] border-b border-[#e2e0da] text-[11px] font-semibold uppercase tracking-wide text-[#565b66]">
              <tr>
                <th className="px-4 py-2.5 text-left">Docente</th>
                <th className="px-4 py-2.5 text-left">Correo</th>
                <th className="px-4 py-2.5 text-left">Teléfono</th>
                <th className="px-4 py-2.5 text-left">Disponibilidad</th>
                <th className="px-4 py-2.5 text-left">Estado</th>
                <th className="px-4 py-2.5 text-left hidden lg:table-cell">Registrado por</th>
                <th className="px-4 py-2.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efede8]">
              {filteredTeachers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-[#6b7280]">
                    {searchTerm
                      ? 'Sin coincidencias para la búsqueda.'
                      : 'No hay docentes en esta categoría.'}
                  </td>
                </tr>
              ) : (
                filteredTeachers.map(teacher => {
                  const hasAvail = availTeacherSet.has(teacher.id);

                  return (
                    <tr
                      key={teacher.id}
                      onClick={() => onSelectTeacher?.(teacher)}
                      className="hover:bg-[#faf9f6] transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-2.5 font-medium text-[#1a1d24]">
                        {teacher.firstName} {teacher.lastName}
                      </td>
                      <td className="px-4 py-2.5 text-[#565b66]">{teacher.email}</td>
                      <td className="px-4 py-2.5 text-[#565b66] tabular-nums">
                        {teacher.phone || '—'}
                      </td>
                      <td className="px-4 py-2.5">
                        {hasAvail ? (
                          <Badge variant="success">Enviada</Badge>
                        ) : (
                          <Badge variant="warning">Pendiente</Badge>
                        )}
                      </td>
                      <td className="px-4 py-2.5">{getStatusBadge(teacher.contractStatus)}</td>
                      <td className="px-4 py-2.5 text-xs text-[#6b7280] hidden lg:table-cell">
                        {teacher.createdByUser
                          ? `${teacher.createdByUser.firstName || ''} ${
                              teacher.createdByUser.lastName || ''
                            }`.trim() || 'Admin'
                          : '—'}
                      </td>
                      <td
                        className="px-4 py-2.5 text-right"
                        onClick={e => e.stopPropagation()}
                      >
                        <div className="flex gap-1.5 justify-end items-center">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onSelectTeacher?.(teacher)}
                          >
                            Expediente
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => onEdit?.(teacher)}>
                            Editar
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            isLoading={deleting === teacher.id}
                            onClick={e => handleDelete(e, teacher.id)}
                          >
                            Eliminar
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-[11px] text-[#6b7280]">
        Haz clic en cualquier fila para abrir el expediente completo del docente (disponibilidad, documentos, contrato y horario).
      </p>

      {pagination && pagination.pages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-[#6b7280] tabular-nums">
            Mostrando {filteredTeachers.length} de {pagination.total} docentes
          </p>
          <div className="flex gap-1.5">
            <Button
              size="sm"
              variant="outline"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(currentPage - 1)}
            >
              Anterior
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={currentPage === pagination.pages}
              onClick={() => setCurrentPage(currentPage + 1)}
            >
              Siguiente
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
