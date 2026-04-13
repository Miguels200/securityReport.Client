import { Injectable } from '@angular/core';
import { CanActivate, ActivatedRouteSnapshot, RouterStateSnapshot, Router, CanActivateChild } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { PermissionService } from '../services/permission.service';
import { UserRole } from '../models';

/**
 * Guard para proteger rutas que requieren autenticación
 */
@Injectable({
  providedIn: 'root'
})
export class AuthGuard implements CanActivate {
  constructor(
    private authService: AuthService,
    private permissionService: PermissionService,
    private router: Router
  ) {}

  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): boolean {
    if (!this.authService.isAuthenticated()) {
      // No autenticado, redirigir a login
      this.router.navigate(['/auth/login'], { queryParams: { returnUrl: state.url } });
      return false;
    }

    const requiredPermission = route.data?.['permission'] as string | undefined;
    if (requiredPermission) {
      const currentUser = this.authService.getCurrentUser();
      const hasPermission = this.permissionService.hasPermission(currentUser?.rol, requiredPermission);
      if (!hasPermission) {
        const canCreate = this.permissionService.hasPermission(currentUser?.rol, 'crear_reporte');
        const canViewHistorial = this.permissionService.hasPermission(currentUser?.rol, 'ver_reportes');

        if (canViewHistorial || canCreate) {
          this.router.navigate(['/reportes/historial']);
        } else {
          this.router.navigate(['/configuracion']);
        }
        return false;
      }
    }

    return true;
  }
}

/**
 * Guard para proteger rutas por rol
 */
@Injectable({
  providedIn: 'root'
})
export class RoleGuard implements CanActivate, CanActivateChild {
  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): boolean {
    return this.checkRole(route);
  }

  canActivateChild(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): boolean {
    return this.checkRole(route);
  }

  /**
   * Verificar si el usuario tiene el rol requerido
   */
  private checkRole(route: ActivatedRouteSnapshot): boolean {
    const requiredRoles: UserRole[] = route.data['roles'];

    if (!requiredRoles) {
      return true; // No hay restricción de rol
    }

    const currentUser = this.authService.getCurrentUser();

    if (!currentUser) {
      this.router.navigate(['/auth/login']);
      return false;
    }

    if (requiredRoles.includes(currentUser.rol)) {
      return true;
    }

    // Rol insuficiente
    this.router.navigate(['/acceso-denegado']);
    return false;
  }
}

/**
 * Guard para evitar salir sin guardar cambios
 */
@Injectable({
  providedIn: 'root'
})
export class UnsavedChangesGuard implements CanActivate {
  canActivate(route: ActivatedRouteSnapshot): boolean {
    const component = route.component as any;

    if (component && component.prototype && component.prototype.hasUnsavedChanges) {
      if (component.prototype.hasUnsavedChanges()) {
        return confirm('Tiene cambios sin guardar. ¿Está seguro que desea salir?');
      }
    }

    return true;
  }
}
