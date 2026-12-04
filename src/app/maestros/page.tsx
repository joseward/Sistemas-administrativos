'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { TeacherList, TeacherForm, AvailabilityGrid } from '@/components/teachers';
import { Modal, Button, LoadingSpinner } from '@/components/ui';
import { ArrowLeft, Users, X } from 'lucide-react';

interface Teacher {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  cedula?: string;
  contractStatus: 'active' | 'inactive' | 'pending';
}

export default function TeachersPage() {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [selectedTeacher, setSelectedTeacher] = useState<Teacher | null>(null);
  const [showAvailability, setShowAvailability] = useState(false);
  const [refreshList, setRefreshList] = useState(0);

  const handleOpenForm = (teacher?: Teacher) => {
    if (teacher) {
      setEditingTeacher(teacher);
    } else {
      setEditingTeacher(null);
    }
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingTeacher(null);
  };

  const handleFormSuccess = () => {
    setRefreshList((prev) => prev + 1);
  };

  const handleEdit = (teacher: Teacher) => {
    handleOpenForm(teacher);
  };

  const handleDelete = () => {
    setRefreshList((prev) => prev + 1);
  };

  const handleOpenAvailability = (teacher: Teacher) => {
    setSelectedTeacher(teacher);
    setShowAvailability(true);
  };

  return (
    <div className="min-h-screen bg-transparent p-6">
      <div className="max-w-7xl mx-auto">
        {/* Botón Regresar */}
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-800 font-medium mb-6 transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          Regresar al inicio
        </Link>

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold text-[#061266] flex items-center gap-3">
              <Users className="w-8 h-8 text-blue-600" />
              Gestión de Maestros
            </h1>
            <p className="text-gray-600 mt-1.5">
              Administra los maestros de la institución, sus perfiles y disponibilidad horaria
            </p>
          </div>
          <Button
            size="lg"
            onClick={() => handleOpenForm()}
            className="shadow-lg"
          >
            + Nuevo Maestro
          </Button>
        </div>

        {/* Tabs/Sections */}
        <div className="space-y-8">
          {/* Sección: Listado de Maestros */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-5">
              Maestros Registrados
            </h2>
            <Suspense fallback={<LoadingSpinner />}>
              <TeacherList
                key={refreshList}
                onEdit={handleEdit}
                onDelete={handleDelete}
              />
            </Suspense>
          </div>

          {/* Sección: Gestión de Disponibilidad */}
          {selectedTeacher && (
            <div className="bg-white rounded-lg shadow-md p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">
                    Disponibilidad Horaria
                  </h2>
                  <p className="text-gray-600 mt-1">
                    {selectedTeacher.firstName} {selectedTeacher.lastName}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSelectedTeacher(null);
                    setShowAvailability(false);
                  }}
                  className="flex items-center gap-1.5"
                >
                  <X className="w-4 h-4" />
                  Cerrar
                </Button>
              </div>
              <AvailabilityGrid teacherId={selectedTeacher.id} />
            </div>
          )}
        </div>
      </div>

      {/* Modal: Formulario de Maestro */}
      <TeacherForm
        isOpen={isFormOpen}
        onClose={handleCloseForm}
        onSuccess={handleFormSuccess}
        editingTeacher={editingTeacher}
      />

      {/* Modal: Gestión Rápida de Disponibilidad */}
      <Modal
        isOpen={showAvailability && selectedTeacher !== null}
        onClose={() => setShowAvailability(false)}
        title={`Disponibilidad: ${selectedTeacher?.firstName} ${selectedTeacher?.lastName}`}
        size="lg"
      >
        {selectedTeacher && <AvailabilityGrid teacherId={selectedTeacher.id} />}
      </Modal>
    </div>
  );
}
