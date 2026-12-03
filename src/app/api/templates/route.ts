export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret';

async function getUserId() {
  const cookieStore = cookies();
  const token = cookieStore.get('auth-token')?.value;
  if (token) {
    try {
      const { payload } = await jwtVerify(token, new TextEncoder().encode(JWT_SECRET));
      return payload.id as string;
    } catch (e) {
      return undefined;
    }
  }
  return undefined;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const groupId = searchParams.get('groupId');
    const modulo = searchParams.get('modulo');

    // Auto-sincronizar grupos existentes que aún no tengan plantilla (GroupTemplate)
    if (!groupId && !modulo) {
      try {
        const [allGroups, existingTpls, allSubjects, allClassrooms] = await Promise.all([
          prisma.group.findMany(),
          prisma.groupTemplate.findMany({
            include: { subjects: true },
          }),
          prisma.subject.findMany(),
          prisma.classroom.findMany({ orderBy: { name: 'asc' } }),
        ]);

        allClassrooms.sort((a, b) =>
          a.name.localeCompare(b.name, 'es', { numeric: true, sensitivity: 'base' })
        );
        const defaultClassroom = allClassrooms[0]?.name || '';

        const groupsWithTpl = new Set(existingTpls.map(t => t.groupId));

        for (const grp of allGroups) {
          const careerSubjs = allSubjects.filter(s => s.careerId === grp.careerId);
          const gradeSubjs = careerSubjs.filter(
            s => s.cuatrimestre === grp.cuatrimestre
          );
          const defaultSubjs = (
            gradeSubjs.length > 0 ? gradeSubjs : careerSubjs
          ).slice(0, 4);

          if (!groupsWithTpl.has(grp.id)) {
            await prisma.groupTemplate.create({
              data: {
                groupId: grp.id,
                modulo: 1,
                turno: grp.modality || 'MATUTINO',
                classroom: defaultClassroom,
                subjects:
                  defaultSubjs.length > 0
                    ? {
                        create: defaultSubjs.map(s => ({
                          subject: { connect: { id: s.id } },
                        })),
                      }
                    : undefined,
              },
            });
          } else {
            // Si el grupo tiene una sola plantilla vacía (0 materias) y el catálogo sí tiene materias para esa carrera, poblarlas
            const grpTpls = existingTpls.filter(t => t.groupId === grp.id);
            const hasAnySubject = grpTpls.some(t => t.subjects.length > 0);
            if (!hasAnySubject && defaultSubjs.length > 0 && grpTpls[0]) {
              await prisma.groupTemplate.update({
                where: { id: grpTpls[0].id },
                data: {
                  subjects: {
                    create: defaultSubjs.map(s => ({
                      subject: { connect: { id: s.id } },
                    })),
                  },
                },
              });
            }
          }
        }
      } catch (syncErr) {
        console.warn('Auto-sync group templates warning:', syncErr);
      }
    }

    const where: any = {};
    if (groupId) where.groupId = groupId;
    if (modulo) where.modulo = parseInt(modulo);

    const templates = await prisma.groupTemplate.findMany({
      where,
      include: {
        subjects: {
          include: {
            subject: true
          }
        },
        group: {
          include: {
            career: true
          }
        },
        createdBy: true
      },
      orderBy: [{ modulo: 'asc' }],
    });
    
    // Transformar a un formato más amigable para el frontend
    const formatted = templates.map(t => ({
      id: t.id,
      groupId: t.groupId,
      modulo: t.modulo,
      turno: t.turno,
      classroom: t.classroom,
      startTime: t.startTime,
      endTime: t.endTime,
      subjectIds: t.subjects.map(s => s.subjectId),
      subjects: t.subjects.map(s => s.subject),
      group: t.group,
      createdBy: t.createdBy
    }));

    return NextResponse.json(formatted);
  } catch (error) {
    console.error('Error fetching templates:', error);
    return NextResponse.json({ error: 'Failed to fetch templates' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const userId = await getUserId();
    
    // Verificar si ya existe una plantilla para este grupo y módulo
    const existing = await prisma.groupTemplate.findFirst({
      where: {
        groupId: body.groupId,
        modulo: body.modulo
      }
    });

    if (existing) {
      // Reemplazar o actualizar la plantilla existente en lugar de crear un duplicado
      await prisma.templateSubject.deleteMany({
        where: { templateId: existing.id }
      });

      const template = await prisma.groupTemplate.update({
        where: { id: existing.id },
        data: {
          turno: body.turno,
          classroom: body.classroom,
          startTime: body.startTime,
          endTime: body.endTime,
          createdById: userId,
          subjects: {
            create: body.subjectIds.map((id: string) => ({
              subject: { connect: { id } }
            }))
          }
        }
      });
      return NextResponse.json(template);
    }

    const template = await prisma.groupTemplate.create({
      data: {
        groupId: body.groupId,
        modulo: body.modulo,
        turno: body.turno,
        classroom: body.classroom,
        startTime: body.startTime,
        endTime: body.endTime,
        createdById: userId,
        subjects: {
          create: body.subjectIds.map((id: string) => ({
            subject: { connect: { id } }
          }))
        }
      }
    });

    return NextResponse.json(template);
  } catch (error) {
    console.error('Error creating template:', error);
    return NextResponse.json({ error: 'Failed to create template' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const userId = await getUserId();
    
    // First, delete existing subjects for this template
    await prisma.templateSubject.deleteMany({
      where: { templateId: body.id }
    });

    // Then update the template and recreate the subject relationships
    // Actualizamos el createdById también por si fue editado
    const template = await prisma.groupTemplate.update({
      where: { id: body.id },
      data: {
        groupId: body.groupId,
        modulo: body.modulo,
        turno: body.turno,
        classroom: body.classroom,
        startTime: body.startTime,
        endTime: body.endTime,
        createdById: userId, // Dejamos huella de quién fue el último que la modificó/guardó
        subjects: {
          create: body.subjectIds.map((id: string) => ({
            subject: { connect: { id } }
          }))
        }
      }
    });

    return NextResponse.json(template);
  } catch (error) {
    console.error('Error updating template:', error);
    return NextResponse.json({ error: 'Failed to update template' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

    await prisma.groupTemplate.delete({
      where: { id }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting template:', error);
    return NextResponse.json({ error: 'Failed to delete template' }, { status: 500 });
  }
}
