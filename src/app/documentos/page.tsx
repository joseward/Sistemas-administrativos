import prisma from '@/lib/prisma';
import { PageHeader } from '@/components/layout/PageHeader';
import { ExpedientesMatrixClient } from '@/components/documentos/ExpedientesMatrixClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function DocumentosPage({
  searchParams,
}: {
  searchParams?: { filter?: string };
}) {
  const teachers = await prisma.teacher.findMany({
    where: {
      contractStatus: { not: 'inactive' },
    },
    include: {
      documents: true,
    },
    orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
  });

  // Serializar fechas para pasar al componente cliente
  const serializedTeachers = teachers.map(t => ({
    id: t.id,
    firstName: t.firstName,
    lastName: t.lastName,
    email: t.email,
    phone: t.phone,
    documents: t.documents.map(d => ({
      id: d.id,
      type: d.type,
      fileUrl: d.fileUrl,
      fileName: d.fileName,
      description: d.description,
      uploadedAt: d.uploadedAt.toISOString(),
    })),
  }));

  return (
    <div className="max-w-[1380px] mx-auto px-5 sm:px-7 py-5">
      <PageHeader
        section="Documentación"
        title="Expedientes"
        subtitle="Matriz de control de los 10 documentos oficiales por docente."
      />
      <ExpedientesMatrixClient
        initialTeachers={serializedTeachers}
        initialFilter={searchParams?.filter || 'all'}
      />
    </div>
  );
}
