-- Habilita Row Level Security (RLS) en todas las tablas del esquema public.
-- Esta plataforma accede a PostgreSQL exclusivamente desde el servidor vía Prisma (rol postgres con BYPASSRLS).
-- Con RLS habilitado y sin políticas públicas, se bloquea cualquier acceso directo no autorizado desde la API PostgREST (anon/authenticated).

ALTER TABLE public.teacher_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.careers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.template_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bimestres ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cuatrimestres ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classrooms ENABLE ROW LEVEL SECURITY;
