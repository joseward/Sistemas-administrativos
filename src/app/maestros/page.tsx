'use client';

import React, { useState, Suspense } from 'react';
import { TeacherList, TeacherForm } from '@/components/teachers';
import { TeacherDetailDrawer } from '@/components/teachers/TeacherDetailDrawer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, LoadingSpinner } from '@/components/ui';
import { Plus } from 'lucide-react';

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
  const [refreshList, setRefreshList] = useState(0);

  const handleOpenForm = (teacher?: Teacher) => {
    setEditingTeacher(teacher || null);
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingTeacher(null);
  };

  const handleFormSuccess = () => {
    setRefreshList(prev => prev + 1);
    setSelectedTeacher(null);
  };

  return (
    <div className="max-w-[1380px] mx-auto px-5 sm:px-7 py-5">
      <PageHeader
        section="Planeación"
        title="Maestros"
        subtitle="Padrón de plantilla docente, estado de acceso y consulta de expedientes."
        actions={
          <Button onClick={() => handleOpenForm()}>
            <Plus className="w-4 h-4" />
            Nuevo maestro
          </Button>
        }
      />

      <Suspense fallback={<LoadingSpinner />}>
        <TeacherList
          key={refreshList}
          onEdit={teacher => handleOpenForm(teacher)}
          onDelete={() => {
            setRefreshList(prev => prev + 1);
            setSelectedTeacher(null);
          }}
          onSelectTeacher={teacher => setSelectedTeacher(teacher)}
        />
      </Suspense>

      <TeacherForm
        isOpen={isFormOpen}
        onClose={handleCloseForm}
        onSuccess={handleFormSuccess}
        editingTeacher={editingTeacher}
      />

      <TeacherDetailDrawer
        teacher={selectedTeacher}
        onClose={() => setSelectedTeacher(null)}
        onEdit={teacher => {
          setSelectedTeacher(null);
          handleOpenForm(teacher);
        }}
      />
    </div>
  );
}
