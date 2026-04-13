import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { UserRole } from '../models';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class PermissionService {
  private readonly storageKey = 'admin-role-permissions-v1';
  private readonly apiUrl = `${environment.apiBaseUrl}/role-permissions`;

  private readonly defaultRolePermissions: Record<UserRole, string[]> = {
    [UserRole.OPERARIO]: ['crear_reporte'],
    [UserRole.SUPERVISOR]: ['crear_reporte', 'editar_reporte', 'ver_dashboard', 'ver_reportes'],
    [UserRole.RESPONSABLE_SST]: ['crear_reporte', 'editar_reporte', 'eliminar_reporte', 'ver_dashboard', 'ver_reportes', 'generar_plan_ia'],
    [UserRole.ADMINISTRADOR]: ['crear_reporte', 'editar_reporte', 'eliminar_reporte', 'ver_dashboard', 'gestionar_usuarios', 'ver_reportes', 'generar_plan_ia', 'acceder_administracion']
  };

  constructor(private http: HttpClient) {}

  hasPermission(role: UserRole | string | undefined, permissionId: string): boolean {
    if (!role || !permissionId) {
      return false;
    }

    const roleKey = this.normalizeRole(role);
    if (!roleKey) {
      return false;
    }

    const map = this.getRolePermissionsMap();
    const permisos = map[roleKey] ?? [];
    return permisos.includes(permissionId);
  }

  private normalizeRole(role: UserRole | string): UserRole | null {
    const value = role.toString().trim().toUpperCase();

    if (value.includes('ADMIN')) return UserRole.ADMINISTRADOR;
    if (value.includes('RESPONSABLE') || value.includes('SST')) return UserRole.RESPONSABLE_SST;
    if (value.includes('SUPERVISOR')) return UserRole.SUPERVISOR;
    if (value.includes('OPERARIO') || value.includes('COLABORADOR')) return UserRole.OPERARIO;

    return null;
  }

  private getRolePermissionsMap(): Record<string, string[]> {
    try {
      const saved = localStorage.getItem(this.storageKey);
      if (!saved) {
        return this.defaultRolePermissions;
      }

      const parsed = JSON.parse(saved);
      if (!parsed || typeof parsed !== 'object') {
        return this.defaultRolePermissions;
      }

      const result: Record<string, string[]> = { ...this.defaultRolePermissions };
      for (const role of Object.keys(this.defaultRolePermissions)) {
        if (Array.isArray(parsed[role])) {
          result[role] = parsed[role];
        }
      }

      return result;
    } catch {
      return this.defaultRolePermissions;
    }
  }

  getRolePermissionsMapSnapshot(): Record<string, string[]> {
    return this.getRolePermissionsMap();
  }

  setRolePermissionsMap(map: Record<string, string[]>): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(map));
    } catch {
      // no-op
    }
  }

  loadRolePermissionsFromApi(): Observable<Record<string, string[]>> {
    return this.http.get<any>(this.apiUrl).pipe(
      map(resp => {
        const roles = (resp?.roles && typeof resp.roles === 'object') ? resp.roles : {};
        const result: Record<string, string[]> = { ...this.defaultRolePermissions };

        for (const key of Object.keys(result)) {
          const incoming = roles[key];
          if (Array.isArray(incoming)) {
            result[key] = incoming;
          }
        }

        return result;
      }),
      tap(map => this.setRolePermissionsMap(map)),
      catchError(() => of(this.getRolePermissionsMap()))
    );
  }

  saveRolePermissionsToApi(permissionMap: Record<string, string[]>): Observable<boolean> {
    return this.http.put<any>(this.apiUrl, { roles: permissionMap }).pipe(
      tap(() => this.setRolePermissionsMap(permissionMap)),
      map(() => true),
      catchError(() => of(false))
    );
  }
}
