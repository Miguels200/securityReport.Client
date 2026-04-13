import { inject } from '@angular/core';
import { HttpInterceptorFn, HttpErrorResponse, HttpEvent, HttpRequest } from '@angular/common/http';
import { Observable, throwError, BehaviorSubject } from 'rxjs';
import { catchError, filter, take, switchMap, finalize } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';

let isRefreshing = false;
const refreshTokenSubject = new BehaviorSubject<any>(null);

/**
 * Interceptor HTTP funcional para:
 * - Agregar token JWT a todas las peticiones
 * - Manejar refresh automático de token expirado
 * - Manejar errores de autenticación
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);

  // Agregar token si existe
  const token = authService.getToken();
  if (token && !isTokenRequest(req.url)) {
    req = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    });
  }

  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        return handle401Error(req, next, authService);
      } else {
        return throwError(() => error);
      }
    })
  );
};

/**
 * Verificar si es una petición de token
 */
function isTokenRequest(url: string): boolean {
  return url.includes('login') || url.includes('refresh') || url.includes('register');
}

/**
 * Manejar error 401
 */
function handle401Error(
  req: HttpRequest<unknown>,
  next: (req: HttpRequest<unknown>) => Observable<HttpEvent<unknown>>,
  authService: AuthService
): Observable<HttpEvent<unknown>> {
  authService.logout();
  return throwError(() => new Error('Sesión expirada. Inicie sesión nuevamente.'));
}

/**
 * Interceptor funcional para manejar errores HTTP globalmente
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      let errorMessage = 'Error desconocido en la solicitud';

      if (error.error instanceof ErrorEvent) {
        // Error del cliente
        errorMessage = `Error: ${error.error.message}`;
      } else {
        // Error del servidor
        switch (error.status) {
          case 0:
            errorMessage = 'No hay conexión disponible. Verifique su internet.';
            break;
          case 400:
            errorMessage = error.error?.message || 'Solicitud inválida';
            break;
          case 401:
            errorMessage = 'Su sesión ha expirado. Por favor, inicie sesión nuevamente.';
            authService.logout();
            break;
          case 403:
            // Mensaje informativo sobre permisos requeridos
            const recurso = req.url.split('/').pop() || req.url;

            // Mapeo de recursos a permisos requeridos
            const permisosRequeridos: { [key: string]: string } = {
              'estadistico': 'ResponsableSST',
              'predictivo': 'ResponsableSST',
              'repetitivas': 'ResponsableSST',
              'riesgos-no-resueltos': 'ResponsableSST',
              'excel': 'ResponsableSST',
              'report': 'ResponsableSST',
              'users': 'Administrador',
              'areas': 'Administrador'
            };

            let rolRequerido = permisosRequeridos[recurso] || 'Permisos requeridos';
            console.log(`⚠️ [PERMISOS] Para acceder a "${recurso}" necesitas rol: ${rolRequerido}`);
            errorMessage = `Rol requerido: ${rolRequerido}. Contacta con administrador.`;
            break;
          case 404:
            errorMessage = 'Recurso no encontrado.';
            break;
          case 500:
            errorMessage = 'Error del servidor. Intente más tarde.';
            break;
          case 503:
            errorMessage = 'El servidor no está disponible. Intente más tarde.';
            break;
          default:
            errorMessage = `Error: ${error.status} - ${error.statusText}`;
        }
      }

      // NO loguear como error los 403 y 401 (son esperados en algunos casos)
      if (error.status !== 403 && error.status !== 401) {
        console.error('Error HTTP:', errorMessage, error);
      }

      // Preserve the original HttpErrorResponse so callers can inspect status
      return throwError(() => error);
    })
  );
};
