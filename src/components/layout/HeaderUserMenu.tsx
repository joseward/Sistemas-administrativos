'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut, ChevronDown, BookOpen, KeyRound, Eye, EyeOff, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { showToast } from '@/components/ui/ToastProvider';

interface SessionUser {
  authenticated: boolean;
  role: string | null;
  email?: string;
  fullName?: string;
  initials?: string;
}

export function HeaderUserMenu() {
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
      showToast('Contraseña actualizada correctamente.', 'success');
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
  const displayRoleLabel = isDocenteView ? 'Docente' : 'Administrador';

  if (pathname === '/login') return null;

  return (
    <>
      <div className="relative" ref={dropdownRef}>
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-3 text-sm font-medium hover:opacity-90 transition-opacity focus:outline-none cursor-pointer"
        >
          <span className="text-gray-300 hidden lg:inline text-xs">
            Sede: <strong className="text-white">Playa del Carmen</strong>
          </span>
          <div className="hidden sm:flex flex-col items-end leading-tight">
            <span className="text-xs font-bold text-white max-w-[160px] truncate">
              {displayName}
            </span>
            <span className="text-[10px] text-blue-200">{displayRoleLabel}</span>
          </div>
          <div className="w-8 h-8 rounded-full bg-[#fdb515] flex items-center justify-center text-[#061266] font-extrabold text-xs shadow-sm">
            {displayInitials}
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-gray-300 -ml-1.5 hidden sm:inline" />
        </button>

        {/* Menú desplegable */}
        {isOpen && (
          <div className="absolute right-0 mt-3 w-60 bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden z-50">
            <div className="px-4 py-3 bg-gray-50 border-b border-gray-100">
              <p className="text-xs font-bold text-[#061266] truncate">{displayName}</p>
              {session.email && (
                <p className="text-[11px] text-gray-500 truncate">{session.email}</p>
              )}
            </div>
            <div className="py-1 divide-y divide-gray-100">
              <Link
                href={manualHref}
                onClick={() => setIsOpen(false)}
                className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 flex items-center gap-2 transition-colors font-medium"
              >
                <BookOpen className="w-4 h-4 text-[#061266]" /> Manual de Usuario
              </Link>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  setIsPasswordModalOpen(true);
                }}
                className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 flex items-center gap-2 transition-colors font-medium cursor-pointer"
              >
                <KeyRound className="w-4 h-4 text-blue-600" /> Cambiar contraseña
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2 transition-colors cursor-pointer font-medium"
              >
                <LogOut className="w-4 h-4 text-red-500" /> Cerrar sesión
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal: Cambiar mi contraseña */}
      {isPasswordModalOpen && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={resetPasswordModal}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-md overflow-hidden text-gray-900">
            <div className="bg-[#061266] text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <KeyRound className="w-5 h-5 text-[#fdb515]" />
                <h3 className="font-bold text-base">Cambiar mi contraseña</h3>
              </div>
              <button
                type="button"
                onClick={resetPasswordModal}
                className="text-white/80 hover:text-white p-1 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleChangePassword} className="p-5 space-y-4">
              {passwordError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{passwordError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Contraseña actual
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={e => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Nueva contraseña
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
                <div className="mt-1.5 flex flex-wrap gap-2 text-[11px]">
                  <span
                    className={`inline-flex items-center gap-1 ${
                      newPassword.length >= 8 ? 'text-emerald-600 font-semibold' : 'text-gray-400'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" /> 8+ caracteres
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 ${
                      /[A-Z]/.test(newPassword) ? 'text-emerald-600 font-semibold' : 'text-gray-400'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" /> 1 mayúscula
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 ${
                      /\d/.test(newPassword) ? 'text-emerald-600 font-semibold' : 'text-gray-400'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" /> 1 número
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Confirmar nueva contraseña
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <button
                type="button"
                onClick={() => setShowPasswords(!showPasswords)}
                className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-800 cursor-pointer"
              >
                {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showPasswords ? 'Ocultar contraseñas' : 'Mostrar contraseñas'}
              </button>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={resetPasswordModal}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="px-4 py-2 text-xs font-bold text-white bg-[#061266] hover:bg-blue-900 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {savingPassword ? 'Guardando...' : 'Actualizar contraseña'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
