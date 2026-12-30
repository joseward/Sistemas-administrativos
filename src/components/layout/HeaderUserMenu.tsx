'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LogOut,
  ChevronDown,
  BookOpen,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';
import { showToast } from '@/components/ui/ToastProvider';

interface SessionUser {
  authenticated: boolean;
  role: string | null;
  email?: string;
  fullName?: string;
  initials?: string;
}

interface HeaderUserMenuProps {
  variant?: 'light' | 'dark';
}

export function HeaderUserMenu({ variant = 'light' }: HeaderUserMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [session, setSession] = useState<SessionUser>({ authenticated: false, role: null });
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (pathname === '/login') {
      setSession({ authenticated: false, role: null });
      return;
    }

    let cancelled = false;
    fetch(`/api/auth/me?t=${Date.now()}`, { cache: 'no-store' })
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (!cancelled && data) {
          setSession(data);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [pathname]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setIsOpen(false);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      console.error('Error logging out');
    }
    window.location.href = '/login';
  };

  const resetPasswordModal = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordError('');
    setShowPasswords(false);
    setIsPasswordModalOpen(false);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError('Completa todos los campos.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('La confirmación no coincide con la nueva contraseña.');
      return;
    }
    if (!/^(?=.*[A-Z])(?=.*\d).{8,}$/.test(newPassword)) {
      setPasswordError('Debe tener al menos 8 caracteres, una letra mayúscula y un número.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch('/api/users/change-password', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPasswordError(data.error || 'No se pudo actualizar la contraseña.');
        return;
      }
      resetPasswordModal();
      showToast('Contraseña actualizada.', 'success');
    } catch {
      setPasswordError('Error de conexión al cambiar la contraseña.');
    } finally {
      setSavingPassword(false);
    }
  };

  const isDocenteView = session.role === 'docente' || pathname?.startsWith('/portal-docente');
  const manualHref = isDocenteView ? '/manual?role=docente' : '/manual';
  const displayInitials = session.initials || (isDocenteView ? 'DO' : 'AD');
  const displayName = session.fullName || (isDocenteView ? 'Docente' : 'Administrador');
  const displayRoleLabel = isDocenteView ? 'Docente' : 'Coordinación';

  if (pathname === '/login') return null;

  const isDark = variant === 'dark';

  return (
    <>
      <div className="relative" ref={dropdownRef}>
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-2.5 text-sm font-medium hover:opacity-85 transition-opacity focus:outline-none cursor-pointer"
        >
          <div className="hidden sm:flex flex-col items-end leading-tight">
            <span
              className={`text-xs font-semibold max-w-[160px] truncate ${
                isDark ? 'text-white' : 'text-[#1a1d24]'
              }`}
            >
              {displayName}
            </span>
            <span className={`text-[10px] ${isDark ? 'text-blue-200' : 'text-[#6b7280]'}`}>
              {displayRoleLabel}
            </span>
          </div>
          <div
            className={`w-7 h-7 rounded-[4px] flex items-center justify-center font-bold text-xs ${
              isDark
                ? 'bg-[#fdb515] text-[#061266]'
                : 'bg-[#061266] text-white'
            }`}
          >
            {displayInitials}
          </div>
          <ChevronDown
            className={`w-3.5 h-3.5 hidden sm:inline ${isDark ? 'text-blue-200' : 'text-[#6b7280]'}`}
          />
        </button>

        {isOpen && (
          <div className="absolute right-0 mt-2 w-56 bg-white rounded-[6px] shadow-md border border-[#dcd9d0] overflow-hidden z-50 text-[#1a1d24]">
            <div className="px-3.5 py-2.5 bg-[#f8f7f4] border-b border-[#e8e6e0]">
              <p className="text-xs font-semibold text-[#1a1d24] truncate">{displayName}</p>
              {session.email && (
                <p className="text-[11px] text-[#6b7280] truncate">{session.email}</p>
              )}
            </div>
            <div className="py-1 divide-y divide-[#efede8]">
              <Link
                href={manualHref}
                onClick={() => setIsOpen(false)}
                className="w-full text-left px-3.5 py-2 text-xs text-[#1a1d24] hover:bg-[#f6f5f2] flex items-center gap-2 font-medium"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#565b66]" /> Manual de uso
              </Link>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  setIsPasswordModalOpen(true);
                }}
                className="w-full text-left px-3.5 py-2 text-xs text-[#1a1d24] hover:bg-[#f6f5f2] flex items-center gap-2 font-medium cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#565b66]" /> Cambiar contraseña
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full text-left px-3.5 py-2 text-xs text-[#b91c1c] hover:bg-[#fef2f2] flex items-center gap-2 cursor-pointer font-medium"
              >
                <LogOut className="w-3.5 h-3.5" /> Cerrar sesión
              </button>
            </div>
          </div>
        )}
      </div>

      {isPasswordModalOpen && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#0e1326]/45"
            onClick={resetPasswordModal}
          />
          <div className="relative bg-white rounded-[6px] shadow-lg border border-[#dcd9d0] w-full max-w-md overflow-hidden text-[#1a1d24]">
            <div className="px-5 py-3.5 border-b border-[#e8e6e0] flex items-center justify-between">
              <h3 className="font-semibold text-base text-[#1a1d24]">Cambiar contraseña</h3>
              <button
                type="button"
                onClick={resetPasswordModal}
                className="text-[#6b7280] hover:text-[#1a1d24] p-1 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleChangePassword} className="p-5 space-y-4">
              {passwordError && (
                <div className="p-3 rounded-[5px] bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-xs font-medium flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{passwordError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#474c57] mb-1">
                  Contraseña actual
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={e => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm border border-[#cfccc4] rounded-[5px] focus:outline-none focus:border-[#061266]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#474c57] mb-1">
                  Nueva contraseña
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm border border-[#cfccc4] rounded-[5px] focus:outline-none focus:border-[#061266]"
                  required
                />
                <div className="mt-1.5 flex flex-wrap gap-3 text-[11px]">
                  <span
                    className={`inline-flex items-center gap-1 ${
                      newPassword.length >= 8 ? 'text-[#15803d] font-medium' : 'text-[#8b909a]'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" /> 8+ caracteres
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 ${
                      /[A-Z]/.test(newPassword) ? 'text-[#15803d] font-medium' : 'text-[#8b909a]'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" /> 1 mayúscula
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 ${
                      /\d/.test(newPassword) ? 'text-[#15803d] font-medium' : 'text-[#8b909a]'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" /> 1 número
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#474c57] mb-1">
                  Confirmar nueva contraseña
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm border border-[#cfccc4] rounded-[5px] focus:outline-none focus:border-[#061266]"
                  required
                />
              </div>

              <button
                type="button"
                onClick={() => setShowPasswords(!showPasswords)}
                className="inline-flex items-center gap-1.5 text-xs text-[#565b66] hover:text-[#1a1d24] cursor-pointer"
              >
                {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showPasswords ? 'Ocultar contraseñas' : 'Mostrar contraseñas'}
              </button>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#e8e6e0]">
                <button
                  type="button"
                  onClick={resetPasswordModal}
                  className="px-3.5 py-1.5 text-xs font-medium text-[#474c57] bg-[#efede8] hover:bg-[#e5e2da] rounded-[5px] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#061266] hover:bg-[#0c1e8c] rounded-[5px] cursor-pointer disabled:opacity-50"
                >
                  {savingPassword ? 'Guardando…' : 'Guardar contraseña'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
