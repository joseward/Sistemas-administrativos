'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Button, Badge } from '@/components/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { Unlock, Info, Plus } from 'lucide-react';
import { UserForm } from '@/components/usuarios/UserForm';
import { ChangePasswordModal } from '@/components/usuarios/ChangePasswordModal';
import { TeacherForm } from '@/components/teachers/TeacherForm';
import { showToast } from '@/components/ui/ToastProvider';

export default function UsuariosPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'admin' | 'docente'>('admin');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [changingPasswordUser, setChangingPasswordUser] = useState<any | null>(null);
  
  // Para Docentes
  const [isTeacherFormOpen, setIsTeacherFormOpen] = useState(false);
  const [editingTeacherId, setEditingTeacherId] = useState<string | null>(null);

  const filteredUsers = users.filter(u => u.role === activeTab);

  const loadUsers = useCallback(async () => {
    try {
      const response = await fetch('/api/users');
      const data = await response.json();
      if (Array.isArray(data.data)) {
        const formattedUsers = data.data.map((u: any) => ({
          id: u.id,
          name: `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Administrador',
          email: u.email,
          role: u.role,
          status: u.status,
          blockReason: u.blockReason,
          // If the backend returns teacherId or if we link by email
          teacherId: u.teacherId || null,
        }));
        setUsers(formattedUsers);
      } else if (Array.isArray(data)) {
        const formattedUsers = data.map((u: any) => ({
          id: u.id,
          name: `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Administrador',
          email: u.email,
          role: u.role,
          status: u.status,
          blockReason: u.blockReason,
          teacherId: u.teacherId || null,
        }));
        setUsers(formattedUsers);
      }
    } catch (error) {
      console.error('Error loading users:', error);
    }
  }, []);

  const loadTeachers = useCallback(async () => {
    try {
      const response = await fetch('/api/teachers');
      const data = await response.json();
      if (data.success) {
        setTeachers(data.data);
      }
    } catch (error) {
      console.error('Error loading teachers:', error);
    }
  }, []);

  useEffect(() => {
    loadUsers();
    loadTeachers();
  }, [loadUsers, loadTeachers]);

  const handleEdit = (user: any) => {
    setEditingUser(user);
    setIsFormOpen(true);
  };

  const handleCreate = () => {
    setEditingUser(null);
    setIsFormOpen(true);
  };

  const handleRemove = async (id: string) => {
    if (confirm('¿Seguro que quieres eliminar este usuario?')) {
      try {
        const response = await fetch(`/api/users/${id}`, { method: 'DELETE' });
        const data = await response.json().catch(() => ({}));
        if (response.ok) {
          showToast('Usuario eliminado correctamente.', 'success');
          loadUsers();
        } else {
          showToast(data.error || 'Error al eliminar usuario', 'error');
        }
      } catch (error) {
        console.error('Error al eliminar:', error);
        showToast('Error de conexión al eliminar usuario.', 'error');
      }
    }
  };

  const handleUnblock = async (id: string) => {
    if (confirm('¿Estás seguro de que deseas desbloquear a este usuario para permitirle el acceso nuevamente?')) {
      try {
        const response = await fetch(`/api/users/${id}/unblock`, { method: 'PUT' });
        if (response.ok) {
          loadUsers();
          showToast('Usuario desbloqueado exitosamente.', 'success');
        } else {
          showToast('Error al desbloquear usuario.', 'error');
        }
      } catch (error) {
        console.error('Error al desbloquear:', error);
        showToast('Error de conexión al desbloquear usuario.', 'error');
      }
    }
  };

  const handleSuccess = () => {
    loadUsers();
  };

  const adminCount = users.filter(u => u.role === 'admin').length;
  const docenteCount = users.filter(u => u.role === 'docente').length;

  return (
    <div className="max-w-[1380px] mx-auto px-5 sm:px-7 py-5">
      <PageHeader
        section="Sistema"
        title="Accesos"
        subtitle="Administración de cuentas del personal administrativo y control de acceso docente."
        actions={
          activeTab === 'admin' ? (
            <Button size="sm" onClick={handleCreate}>
              <Plus className="w-3.5 h-3.5" />
              Nuevo administrador
            </Button>
          ) : (
            <Link href="/maestros">
              <Button size="sm">
                <Plus className="w-3.5 h-3.5" />
                Ir a Maestros
              </Button>
            </Link>
          )
        }
      />

      <div className="bg-white rounded-[6px] border border-[#e2e0da] overflow-hidden">
        {/* Pestañas sobrias */}
        <div className="flex items-center justify-between px-4 border-b border-[#e2e0da] bg-[#f8f7f4]">
          <div className="flex items-center gap-1">
            <button
              onClick={() => setActiveTab('admin')}
              className={`px-3.5 py-2.5 text-[13px] font-medium border-b-2 transition-colors cursor-pointer tabular-nums ${
                activeTab === 'admin'
                  ? 'border-[#061266] text-[#061266]'
                  : 'border-transparent text-[#5b6270] hover:text-[#181b20]'
              }`}
            >
              Administradores ({adminCount})
            </button>
            <button
              onClick={() => setActiveTab('docente')}
              className={`px-3.5 py-2.5 text-[13px] font-medium border-b-2 transition-colors cursor-pointer tabular-nums ${
                activeTab === 'docente'
                  ? 'border-[#061266] text-[#061266]'
                  : 'border-transparent text-[#5b6270] hover:text-[#181b20]'
              }`}
            >
              Docentes ({docenteCount})
            </button>
          </div>
        </div>

        <div className="p-4">
          {activeTab === 'docente' && (
            <div className="mb-4 px-3.5 py-2.5 bg-[#f8f7f4] text-[#3a3f4b] rounded-[5px] text-[12px] border border-[#e2e0da] flex items-start gap-2">
              <Info className="w-4 h-4 text-[#061266] shrink-0 mt-0.5" />
              <span>
                Las cuentas de docentes se crean y sincronizan automáticamente desde <strong>Maestros</strong>. Desde aquí puedes restablecer contraseñas o desbloquear cuentas.
              </span>
            </div>
          )}

          <div className="overflow-x-auto border border-[#e2e0da] rounded-[5px]">
            <table className="w-full text-[13px] text-left">
              <thead className="bg-[#f8f7f4] text-[#5b6270] text-[11px] uppercase tracking-[0.04em] border-b border-[#e2e0da]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Nombre</th>
                  <th className="px-4 py-2.5 font-semibold">Correo</th>
                  <th className="px-4 py-2.5 font-semibold">Estado</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eceae4]">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-[#5b6270]">
                      No hay cuentas de {activeTab === 'admin' ? 'administradores' : 'docentes'} registradas.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-[#f8f7f4] transition-colors">
                      <td className="px-4 py-2.5 font-medium text-[#181b20]">{user.name}</td>
                      <td className="px-4 py-2.5 text-[#5b6270]">{user.email}</td>
                      <td className="px-4 py-2.5">
                        <Badge variant={user.status === 'active' ? 'success' : user.status === 'blocked' ? 'danger' : 'warning'}>
                          {user.status === 'active' ? 'Activo' : user.status === 'blocked' ? 'Bloqueado' : 'Inactivo'}
                        </Badge>
                        {user.status === 'blocked' && user.blockReason && (
                          <p className="text-[11px] text-[#b91c1c] mt-0.5 leading-tight">{user.blockReason}</p>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex justify-end gap-1.5">
                          {user.status === 'blocked' && (
                            <Button size="sm" onClick={() => handleUnblock(user.id)}>
                              <Unlock className="w-3.5 h-3.5" />
                              Desbloquear
                            </Button>
                          )}
                          {user.role === 'admin' ? (
                            <>
                              <Button size="sm" variant="outline" onClick={() => handleEdit(user)}>Editar</Button>
                              <Button size="sm" variant="secondary" onClick={() => setChangingPasswordUser(user)}>Contraseña</Button>
                              <Button size="sm" variant="danger" onClick={() => handleRemove(user.id)}>Eliminar</Button>
                            </>
                          ) : (
                            <>
                              <Button size="sm" variant="outline" onClick={() => {
                                const teacher = teachers.find(t => t.email === user.email);
                                setEditingTeacherId(teacher ? teacher.id : null);
                                setIsTeacherFormOpen(true);
                              }}>
                                Editar docente
                              </Button>
                              <Button size="sm" variant="secondary" onClick={() => setChangingPasswordUser(user)}>
                                Contraseña
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <UserForm
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSuccess={handleSuccess}
        editingUser={editingUser}
      />

      <ChangePasswordModal
        isOpen={!!changingPasswordUser}
        onClose={() => setChangingPasswordUser(null)}
        user={changingPasswordUser}
        onSuccess={handleSuccess}
      />

      <TeacherForm
        isOpen={isTeacherFormOpen}
        onClose={() => setIsTeacherFormOpen(false)}
        onSuccess={() => {
          handleSuccess();
          loadTeachers();
        }}
        schoolId="main-school"
        editingTeacher={editingTeacherId ? teachers.find(t => t.id === editingTeacherId) : null}
      />
    </div>
  );
}
