'use client';

import React, { useState } from 'react';
import { Modal, Button, Input } from '@/components/ui';
import { Building2, Plus, Trash2, Loader2 } from 'lucide-react';
import { showToast } from '@/components/ui/ToastProvider';

interface QuickClassroomsModalProps {
  isOpen: boolean;
  onClose: () => void;
  classrooms: any[];
  onUpdated: () => void;
}

export function QuickClassroomsModal({
  isOpen,
  onClose,
  classrooms,
  onUpdated,
}: QuickClassroomsModalProps) {
  const [newRoom, setNewRoom] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const notifySync = () => {
    onUpdated();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('catalog-updated'));
    }
  };

  const handleAdd = async () => {
    const name = newRoom.trim();
    if (!name || saving) return;
    setSaving(true);
    try {
      const res = await fetch('/api/classrooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) {
        showToast(data.error || 'No se pudo agregar el aula.', 'error');
        return;
      }
      setNewRoom('');
      showToast(`Aula "${name}" agregada y sincronizada.`, 'success');
      notifySync();
    } catch {
      showToast('Error de conexión al crear aula.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (deletingId) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/classrooms?id=${id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) {
        showToast(data.error || 'No se pudo eliminar el aula.', 'error');
        return;
      }
      showToast(`Aula "${name}" eliminada del catálogo.`, 'success');
      notifySync();
    } catch {
      showToast('Error de conexión al eliminar aula.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Catálogo Rápido de Aulas" size="md">
      <div className="space-y-4">
        <p className="text-xs text-gray-600 flex items-center gap-1.5">
          <Building2 className="w-4 h-4 text-purple-600 shrink-0" />
          Agrega o quita salones directamente desde Horarios. Los cambios se sincronizan al instante con 2. Grupos.
        </p>

        <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
          {classrooms.length === 0 ? (
            <p className="text-xs text-gray-500 text-center py-6 bg-gray-50 rounded-lg border border-dashed border-gray-200">
              No hay aulas registradas aún.
            </p>
          ) : (
            classrooms.map((c: any) => (
              <div
                key={c.id}
                className="flex items-center justify-between px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm"
              >
                <span className="font-mono font-semibold text-gray-800">{c.name}</span>
                <button
                  type="button"
                  onClick={() => handleDelete(c.id, c.name)}
                  disabled={deletingId === c.id}
                  className="text-red-500 hover:text-red-700 hover:bg-red-50 p-1 rounded cursor-pointer disabled:opacity-40"
                  title="Eliminar aula"
                >
                  {deletingId === c.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            ))
          )}
        </div>

        <div className="flex gap-2 pt-3 border-t border-gray-200">
          <Input
            placeholder="Nueva aula (ej. B13, LAB 2, VIRTUAL)..."
            value={newRoom}
            onChange={e => setNewRoom(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAdd()}
            className="flex-1"
          />
          <Button
            onClick={handleAdd}
            disabled={saving || !newRoom.trim()}
            className="bg-[#061266] hover:bg-blue-900 text-white inline-flex items-center gap-1.5"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Agregar
          </Button>
        </div>
      </div>
    </Modal>
  );
}
