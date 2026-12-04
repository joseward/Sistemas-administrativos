import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret';
const encoder = new TextEncoder();

// Rutas de páginas exclusivas para Administradores
const ADMIN_PAGE_PREFIXES = [
  '/maestros',
  '/grupos',
  '/fusion-grupos',
  '/horarios',
  '/documentos',
  '/asistencia',
  '/usuarios',
];

// Rutas de API permitidas para el rol 'docente' (todas las demás APIs requieren rol 'admin')
function isDocenteAllowedApi(pathname: string): boolean {
  if (pathname.startsWith('/api/auth/')) return true;
  if (pathname.startsWith('/api/availability')) return true;
  if (pathname === '/api/users/change-password') return true;
  if (pathname === '/api/portal-docente/profile') return true;
  if (/^\/api\/teachers\/[^/]+\/documents$/.test(pathname)) return true;
  return false;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Archivos estáticos o rutas internas de Next.js
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/static') ||
    pathname.startsWith('/public') ||
    pathname.match(/\.(png|jpg|jpeg|gif|svg|ico)$/)
  ) {
    return NextResponse.next();
  }

  // Rutas públicas de autenticación
  if (pathname.startsWith('/api/auth/login') || pathname.startsWith('/api/auth/logout')) {
    return NextResponse.next();
  }

  // Leer la cookie de sesión
  const token = request.cookies.get('auth-token')?.value;

  // Si no hay token y quiere entrar a cualquier página o API protegida
  if (!token && pathname !== '/login') {
    if (pathname.startsWith('/api')) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // Si hay token, verificar su firma criptográfica y permisos por rol (RBAC)
  if (token) {
    try {
      const { payload } = await jwtVerify(token, encoder.encode(JWT_SECRET));
      const role = payload.role as string;

      // Si ya tiene sesión activa e intenta ir a /login, redirigir a su panel correspondiente
      if (pathname === '/login') {
        if (role === 'admin') {
          return NextResponse.redirect(new URL('/', request.url));
        } else if (role === 'docente') {
          return NextResponse.redirect(new URL('/portal-docente', request.url));
        }
        return NextResponse.redirect(new URL('/', request.url));
      }

      // 1. Protección de APIs según el rol (previene accesos directos a endpoints administrativos)
      if (pathname.startsWith('/api')) {
        if (role === 'docente' && !isDocenteAllowedApi(pathname)) {
          return NextResponse.json(
            { error: 'Acceso denegado: Se requieren permisos de administrador' },
            { status: 403 }
          );
        }
        return NextResponse.next();
      }

      // 2. Protección de páginas web según el rol
      const isAdminPage =
        pathname === '/' ||
        ADMIN_PAGE_PREFIXES.some(
          prefix => pathname === prefix || pathname.startsWith(prefix + '/')
        );
      const isDocentePage = pathname.startsWith('/portal-docente');

      if (role === 'docente' && isAdminPage) {
        return NextResponse.redirect(new URL('/portal-docente', request.url));
      }

      if (role === 'admin' && isDocentePage) {
        return NextResponse.redirect(new URL('/', request.url));
      }

      return NextResponse.next();
    } catch {
      // Si el token es inválido, fue manipulado o expiró
      request.cookies.delete('auth-token');
      if (pathname !== '/login') {
        if (pathname.startsWith('/api')) {
          return NextResponse.json({ error: 'Sesión expirada o inválida' }, { status: 401 });
        }
        return NextResponse.redirect(new URL('/login', request.url));
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
