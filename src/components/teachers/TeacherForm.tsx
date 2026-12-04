'use client';

import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, Input, Select, Modal } from '@/components/ui';
import { Info } from 'lucide-react';
import { showToast } from '@/components/ui/ToastProvider';

// Esquema de validación
const TeacherFormSchema = z.object({
  firstName: z.string().min(2, 'Nombre debe tener al menos 2 caracteres'),
  lastName: z.string().min(2, 'Apellido debe tener al menos 2 caracteres'),
  email: z.string().email('Email inválido'),
  phone: z.string().optional().or(z.literal('')),
  cedula: z.string().optional().or(z.literal('')),
  contractStatus: z.enum(['active', 'inactive', 'pending']),
});

type TeacherFormData = z.infer<typeof TeacherFormSchema>;

interface TeacherFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  schoolId?: string;
  editingTeacher?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    cedula?: string;
    contractStatus: 'active' | 'inactive' | 'pending';
  } | null;
}

export function TeacherForm({
  isOpen,
  onClose,
  onSuccess,
  schoolId,
  editingTeacher,
}: TeacherFormProps) {
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TeacherFormData>({
    resolver: zodResolver(TeacherFormSchema),
    defaultValues: editingTeacher
      ? {
          firstName: editingTeacher.firstName,
          lastName: editingTeacher.lastName,
          email: editingTeacher.email,
          phone: editingTeacher.phone || '',
          cedula: editingTeacher.cedula || '',
          contractStatus: editingTeacher.contractStatus,
        }
      : {
          firstName: '',
          lastName: '',
          email: '',
          phone: '',
          cedula: '',
          contractStatus: 'active',
        },
  });

  // Reset form cuando se abre/cierra o cambia editingTeacher
  useEffect(() => {
    if (isOpen) {
      if (editingTeacher) {
        reset({
          firstName: editingTeacher.firstName,
          lastName: editingTeacher.lastName,
          email: editingTeacher.email,
          phone: editingTeacher.phone || '',
          cedula: editingTeacher.cedula || '',
          contractStatus: editingTeacher.contractStatus,
        });
      } else {
        reset({
          firstName: '',
          lastName: '',
          email: '',
          phone: '',
          cedula: '',
          contractStatus: 'active',
        });
      }
      setSubmitError(null);
    }
  }, [isOpen, editingTeacher, reset]);

  const onSubmit = async (data: TeacherFormData) => {
    setSubmitting(true);
    setSubmitError(null);

    try {
      let response;
      if (editingTeacher) {
        response = await fetch(`/api/teachers/${editingTeacher.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
      } else {
        response = await fetch('/api/teachers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
      }

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Error al guardar el maestro');
      }

      showToast(
        editingTeacher
          ? data.contractStatus === 'active'
            ? 'Maestro actualizado (acceso al Portal Docente habilitado).'
            : `Maestro actualizado como ${data.contractStatus === 'inactive' ? 'Inactivo' : 'Pendiente'} (acceso al Portal Docente deshabilitado).`
          : 'Maestro registrado correctamente.',
        'success'
      );

      reset();
      onClose();
      onSuccess?.();
    } catch (err: any) {
      setSubmitError(err.message || 'Error al guardar el maestro');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingTeacher ? 'Editar Maestro' : 'Crear Nuevo Maestro'}
      size="md"
      footer={
        <div className="flex gap-3 justify-end">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button isLoading={submitting} onClick={handleSubmit(onSubmit)}>
            {editingTeacher ? 'Actualizar' : 'Crear'} Maestro
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {submitError && (
          <div className="p-3 bg-red-50 border border-red-300 rounded-lg text-red-700 text-sm">
            {submitError}
          </div>
        )}

        {/* Nombre */}
        <Input
          label="Nombre *"
          placeholder="Ej: Juan"
          {...register('firstName')}
          error={errors.firstName?.message}
        />

        {/* Apellido */}
        <Input
          label="Apellido *"
          placeholder="Ej: Pérez García"
          {...register('lastName')}
          error={errors.lastName?.message}
        />

        {/* Email */}
        <Input
          label="Email *"
          type="email"
          placeholder="Ej: juan.perez@escuela.edu"
          {...register('email')}
          error={errors.email?.message}
        />

        {/* Teléfono */}
        <Input
          label="Teléfono"
          placeholder="Ej: +506-8765-4321"
          {...register('phone')}
          error={errors.phone?.message}
        />

        {/* Cédula */}
        <Input
          label="Cédula"
          placeholder="Ej: 1-2345-6789"
          {...register('cedula')}
          error={errors.cedula?.message}
        />

        {/* Estado del Contrato */}
        <div>
          <Select
            label="Estado del Contrato *"
            {...register('contractStatus')}
            error={errors.contractStatus?.message}
            options={[
              { value: 'active', label: 'Activo (acceso habilitado)' },
              { value: 'pending', label: 'Pendiente (acceso pausado)' },
              { value: 'inactive', label: 'Inactivo (sin acceso al portal)' },
            ]}
          />
          <p className="text-[11px] text-gray-500 mt-1">
            Solo los docentes en estado <strong>Activo</strong> pueden iniciar sesión en el Portal Docente.
          </p>
        </div>

        {!editingTeacher && (
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg mt-4">
            <p className="text-xs text-blue-800 flex items-start gap-2">
              <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <span>
                <strong>Contraseña por Defecto:</strong> Se generará una cuenta de acceso para el portal docente con la contraseña <code>docente123</code>. El docente podrá cambiarla desde su portal.
              </span>
            </p>
          </div>
        )}
      </form>
    </Modal>
  );
}
