'use client';

import React, { useState } from 'react';
import { User, Phone, Mail, Award, KeyRound, Eye, EyeOff, CheckCircle2, AlertCircle, Save } from 'lucide-react';
import { showToast } from '@/components/ui/ToastProvider';

interface TeacherOwnProfileCardProps {
  firstName: string;
  lastName: string;
  email: string;
  initialPhone: string;
  cedula: string;
}

export function TeacherOwnProfileCard({
  firstName,
  lastName,
  email,
  initialPhone,
  cedula,
}: TeacherOwnProfileCardProps) {
  const [phone, setPhone] = useState(initialPhone || '');
  const [savingPhone, setSavingPhone] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  const handleSavePhone = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPhone(true);
    try {
      const res = await fetch('/api/portal-docente/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        showToast(data.error || 'No se pudo guardar el teléfono.', 'error');
        return;
      }
      showToast('Teléfono de contacto actualizado correctamente.', 'success');
    } catch {
      showToast('Error de conexión al guardar el teléfono.', 'error');
    } finally {
      setSavingPhone(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');

    if (newPassword !== confirmPassword) {
      setPasswordError('La confirmación no coincide con la nueva contraseña.');
      return;
    }
    if (!/^(?=.*[A-Z])(?=.*\d).{8,}$/.test(newPassword)) {
      setPasswordError('La nueva contraseña debe tener al menos 8 caracteres, 1 mayúscula y 1 número.');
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
        setPasswordError(data.error || 'No se pudo cambiar la contraseña.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Contraseña actualizada con éxito.', 'success');
    } catch {
      setPasswordError('Error de conexión al actualizar la contraseña.');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Datos de Perfil */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-5">
        <div className="flex items-center gap-3 pb-3 border-b border-gray-100">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <User className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-gray-900">Datos Registrados</h3>
            <p className="text-xs text-gray-500">Verifica tu información y mantén tu teléfono actualizado</p>
          </div>
        </div>

        <div className="space-y-3 text-sm">
          <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
            <span className="text-[11px] font-bold text-gray-400 uppercase block">Nombre completo</span>
            <span className="font-semibold text-gray-900 uppercase">
              {firstName} {lastName}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-gray-50 border border-gray-100 flex items-center gap-2.5">
            <Mail className="w-4 h-4 text-gray-400 shrink-0" />
            <div>
              <span className="text-[11px] font-bold text-gray-400 uppercase block">Correo institucional</span>
              <span className="font-medium text-gray-800">{email}</span>
            </div>
          </div>
          <div className="p-3 rounded-xl bg-gray-50 border border-gray-100 flex items-center gap-2.5">
            <Award className="w-4 h-4 text-gray-400 shrink-0" />
            <div>
              <span className="text-[11px] font-bold text-gray-400 uppercase block">Cédula profesional</span>
              <span className="font-medium text-gray-800">{cedula || 'No registrada'}</span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSavePhone} className="pt-2 space-y-3">
          <div>
            <label className="text-xs font-bold text-gray-700 mb-1 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-blue-600" />
              Teléfono de contacto
            </label>
            <input
              type="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder="Ej. 984 123 4567"
              maxLength={20}
              className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            type="submit"
            disabled={savingPhone}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#061266] hover:bg-blue-900 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {savingPhone ? 'Guardando...' : 'Guardar teléfono'}
          </button>
        </form>
      </div>

      {/* Seguridad y Cambio de Contraseña */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-5">
        <div className="flex items-center gap-3 pb-3 border-b border-gray-100">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-gray-900">Seguridad de mi Cuenta</h3>
            <p className="text-xs text-gray-500">Cambia tu contraseña inicial por una clave personal segura</p>
          </div>
        </div>

        <form onSubmit={handleChangePassword} className="space-y-4">
          {passwordError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{passwordError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Contraseña actual</label>
            <input
              type={showPasswords ? 'text' : 'password'}
              value={currentPassword}
              onChange={e => setCurrentPassword(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Nueva contraseña</label>
            <input
              type={showPasswords ? 'text' : 'password'}
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="mt-1.5 flex flex-wrap gap-2.5 text-[11px]">
              <span
                className={`inline-flex items-center gap-1 ${
                  newPassword.length >= 8 ? 'text-emerald-600 font-semibold' : 'text-gray-400'
                }`}
              >
                <CheckCircle2 className="w-3 h-3" /> Mínimo 8 caracteres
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
            <label className="block text-xs font-bold text-gray-700 mb-1">Confirmar nueva contraseña</label>
            <input
              type={showPasswords ? 'text' : 'password'}
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => setShowPasswords(!showPasswords)}
              className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-800 cursor-pointer"
            >
              {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {showPasswords ? 'Ocultar' : 'Mostrar contraseñas'}
            </button>

            <button
              type="submit"
              disabled={savingPassword}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              <KeyRound className="w-4 h-4" />
              {savingPassword ? 'Actualizando...' : 'Actualizar contraseña'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
