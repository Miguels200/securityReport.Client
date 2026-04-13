import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatButtonModule } from '@angular/material/button';
import { MatListModule, MatSelectionListChange } from '@angular/material/list';
import { ReactiveFormsModule } from '@angular/forms';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { PermissionService } from '../../../core/services/permission.service';

/**
 * Componente de Gestión de Roles y Permisos
 */
@Component({
  selector: 'app-roles',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatCheckboxModule,
    MatButtonModule,
    MatListModule,
    MatSnackBarModule
  ],
  templateUrl: './roles.component.html',
  styleUrls: ['./roles.component.scss']
})
export class RolesComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  private snackBar = inject(MatSnackBar);
  private permissionService = inject(PermissionService);
  private readonly storageKey = 'admin-role-permissions-v1';

  roles = [
    { name: 'OPERARIO', description: 'Usuario básico del sistema' },
    { name: 'SUPERVISOR', description: 'Supervisor de reportes' },
    { name: 'RESPONSABLE_SST', description: 'Responsable de Seguridad y Salud en el Trabajo' },
    { name: 'ADMINISTRADOR', description: 'Administrador del sistema' }
  ];

  permisos = [
    { id: 'crear_reporte',    nombre: 'Crear Reportes' },
    { id: 'editar_reporte',   nombre: 'Editar Reportes' },
    { id: 'eliminar_reporte', nombre: 'Eliminar Reportes' },
    { id: 'ver_dashboard',    nombre: 'Ver Dashboard' },
    { id: 'gestionar_usuarios', nombre: 'Gestionar Usuarios' },
    { id: 'ver_reportes',     nombre: 'Ver Reportes otros usuarios' },
    { id: 'generar_plan_ia',  nombre: 'Generar Plan de Acción con IA' },
    { id: 'acceder_administracion', nombre: 'Acceder a Administración' }
  ];

  defaultRolePermissions: { [key: string]: string[] } = {
    OPERARIO: ['crear_reporte'],
    SUPERVISOR: ['crear_reporte', 'editar_reporte', 'ver_dashboard', 'ver_reportes'],
    RESPONSABLE_SST: ['crear_reporte', 'editar_reporte', 'eliminar_reporte', 'ver_dashboard', 'ver_reportes', 'generar_plan_ia'],
    ADMINISTRADOR: ['crear_reporte', 'editar_reporte', 'eliminar_reporte', 'ver_dashboard', 'gestionar_usuarios', 'ver_reportes', 'generar_plan_ia', 'acceder_administracion']
  };

  rolePermissions: { [key: string]: string[] } = this.clonePermissions(this.defaultRolePermissions);
  roleDirty: { [key: string]: boolean } = {};

  ngOnInit(): void {
    this.cargarPermisosGuardados();
    this.permissionService.loadRolePermissionsFromApi()
      .pipe(takeUntil(this.destroy$))
      .subscribe(map => {
        this.rolePermissions = this.clonePermissions(map);
      });
  }

  onPermisoSelectionChange(role: string, event: MatSelectionListChange): void {
    const changedOption: any = (event as any)?.options?.[0] ?? (event as any)?.option;
    const permisoId = changedOption?.value;
    const isSelected = !!changedOption?.selected;

    if (!permisoId) {
      return;
    }

    const permisosActuales = [...(this.rolePermissions[role] || [])];
    const index = permisosActuales.indexOf(permisoId);

    if (isSelected && index === -1) {
      permisosActuales.push(permisoId);
    }

    if (!isSelected && index > -1) {
      permisosActuales.splice(index, 1);
    }

    this.rolePermissions[role] = permisosActuales;
    this.roleDirty[role] = true;
  }

  guardarCambios(role: string): void {
    if (!this.roleDirty[role]) {
      this.snackBar.open('No hay cambios para guardar', 'Cerrar', { duration: 2200 });
      return;
    }

    this.permissionService.saveRolePermissionsToApi(this.rolePermissions)
      .pipe(takeUntil(this.destroy$))
      .subscribe(ok => {
        if (ok) {
          this.guardarPermisosEnStorage();
          this.roleDirty[role] = false;
          this.snackBar.open(`Permisos de ${role} guardados en base de datos`, 'Cerrar', { duration: 2600 });
        } else {
          this.snackBar.open('No se pudo guardar en base de datos', 'Cerrar', { duration: 3000 });
        }
      });
  }

  isRoleDirty(role: string): boolean {
    return !!this.roleDirty[role];
  }

  hasPermiso(role: string, permisoId: string): boolean {
    return (this.rolePermissions[role] || []).includes(permisoId);
  }

  private cargarPermisosGuardados(): void {
    try {
      const saved = localStorage.getItem(this.storageKey);
      if (!saved) {
        return;
      }

      const parsed = JSON.parse(saved);
      if (!parsed || typeof parsed !== 'object') {
        return;
      }

      for (const role of Object.keys(this.defaultRolePermissions)) {
        const permisos = parsed?.[role];
        if (Array.isArray(permisos)) {
          this.rolePermissions[role] = permisos.filter((p: string) =>
            this.permisos.some(x => x.id === p)
          );
        }
      }
    } catch {
      this.rolePermissions = this.clonePermissions(this.defaultRolePermissions);
    }
  }

  private guardarPermisosEnStorage(): void {
    localStorage.setItem(this.storageKey, JSON.stringify(this.rolePermissions));
  }

  private clonePermissions(source: { [key: string]: string[] }): { [key: string]: string[] } {
    return Object.keys(source).reduce((acc, key) => {
      acc[key] = [...source[key]];
      return acc;
    }, {} as { [key: string]: string[] });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
