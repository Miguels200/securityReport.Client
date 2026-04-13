import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, BehaviorSubject, throwError } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { User, UserRole, Area } from '../models';
import { environment } from '../../../environments/environment';

/**
 * Servicio para administración de usuarios, roles y configuración
 */
@Injectable({
  providedIn: 'root'
})
export class AdminService {
  private usersApiUrl = `${environment.apiBaseUrl}/users`;
  private areasApiUrl = `${environment.apiBaseUrl}/areas`;
  private auditApiUrl = `${environment.apiBaseUrl}/admin`;

  private readonly roleIdByFrontendRole: Record<string, string> = {
    ADMINISTRADOR: '11111111-1111-1111-1111-111111111111',
    RESPONSABLE_SST: '22222222-2222-2222-2222-222222222222',
    SUPERVISOR: '55555555-5555-5555-5555-555555555555',
    OPERARIO: '33333333-3333-3333-3333-333333333333'
  };

  private usuariosSubject = new BehaviorSubject<User[]>([]);
  public usuarios$ = this.usuariosSubject.asObservable();

  private areasSubject = new BehaviorSubject<Area[]>([]);
  public areas$ = this.areasSubject.asObservable();

  constructor(private http: HttpClient) {
    this.cargarDatos();
  }

  /**
   * Cargar datos iniciales
   */
  private cargarDatos(): void {
    this.obtenerUsuarios().subscribe();
    this.obtenerAreas().subscribe();
  }

  // ============ USUARIOS ============

  /**
   * Obtener todos los usuarios
   */
  obtenerUsuarios(filtros?: { rol?: UserRole; activo?: boolean }): Observable<User[]> {
    let params = new HttpParams();
    if (filtros?.rol) params = params.set('rol', filtros.rol);
    if (filtros?.activo !== undefined) params = params.set('activo', filtros.activo);

    return this.http.get<any[]>(`${this.usersApiUrl}`, { params }).pipe(
      map(usuarios => (Array.isArray(usuarios) ? usuarios : []).map(u => this.mapBackendUser(u))),
      tap(usuarios => this.usuariosSubject.next(usuarios))
    );
  }

  /**
   * Obtener usuario por ID
   */
  obtenerUsuarioPorId(id: string): Observable<User> {
    return this.http.get<any>(`${this.usersApiUrl}/${id}`).pipe(
      map(user => this.mapBackendUser(user))
    );
  }

  /**
   * Crear nuevo usuario
   */
  crearUsuario(usuario: Partial<User>): Observable<User> {
    const payload = {
      nombre: usuario.nombre ?? '',
      email: usuario.email ?? '',
      password: (usuario as any).password ?? '',
      rolId: this.getRoleIdFromFrontendRole(usuario.rol)
    };

    return this.http.post<any>(`${this.usersApiUrl}`, payload).pipe(
      map(created => this.mapBackendUser(created)),
      tap(nuevoUsuario => {
        const usuarios = this.usuariosSubject.value;
        this.usuariosSubject.next([...usuarios, nuevoUsuario]);
      }),
      catchError(error => {
        console.error('Error al crear usuario:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Actualizar usuario
   */
  actualizarUsuario(id: string, datos: Partial<User>): Observable<User> {
    const payload = {
      nombre: datos.nombre,
      email: datos.email,
      rolId: this.getRoleIdFromFrontendRole(datos.rol),
      activo: datos.activo
    };

    return this.http.put<any>(`${this.usersApiUrl}/${id}`, payload).pipe(
      map(updated => this.mapBackendUser(updated)),
      tap(usuarioActualizado => {
        const usuarios = this.usuariosSubject.value;
        const index = usuarios.findIndex(u => u.id === id);
        if (index !== -1) {
          usuarios[index] = usuarioActualizado;
          this.usuariosSubject.next([...usuarios]);
        }
      }),
      catchError(error => {
        console.error('Error al actualizar usuario:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Cambiar rol de usuario
   */
  cambiarRol(usuarioId: string, nuevoRol: UserRole): Observable<User> {
    return this.actualizarUsuario(usuarioId, { rol: nuevoRol });
  }

  /**
   * Desactivar/Activar usuario
   */
  cambiarEstadoUsuario(usuarioId: string, activo: boolean): Observable<User> {
    return this.actualizarUsuario(usuarioId, { activo });
  }

  /**
   * Resetear contraseña de usuario (admin)
   */
  resetearContraseña(usuarioId: string): Observable<any> {
    return this.http.post(`${this.usersApiUrl}/${usuarioId}/resetear-contraseña`, {});
  }

  // ============ ÁREAS ============

  /**
   * Obtener todas las áreas
   */
  obtenerAreas(): Observable<Area[]> {
    return this.http.get<Area[]>(`${this.areasApiUrl}`).pipe(
      tap(areas => this.areasSubject.next(areas))
    );
  }

  /**
   * Crear nueva área
   */
  crearArea(area: Partial<Area>): Observable<Area> {
    return this.http.post<Area>(`${this.areasApiUrl}`, area).pipe(
      tap(nuevaArea => {
        const areas = this.areasSubject.value;
        this.areasSubject.next([...areas, nuevaArea]);
      })
    );
  }

  /**
   * Actualizar área
   */
  actualizarArea(id: string, datos: Partial<Area>): Observable<Area> {
    return this.http.put<Area>(`${this.areasApiUrl}/${id}`, datos).pipe(
      tap(areaActualizada => {
        const areas = this.areasSubject.value;
        const index = areas.findIndex(a => a.id === id);
        if (index !== -1) {
          areas[index] = areaActualizada;
          this.areasSubject.next([...areas]);
        }
      })
    );
  }

  /**
   * Eliminar área
   */
  eliminarArea(id: string): Observable<any> {
    return this.http.delete(`${this.areasApiUrl}/${id}`).pipe(
      tap(() => {
        const areas = this.areasSubject.value.filter(a => a.id !== id);
        this.areasSubject.next(areas);
      })
    );
  }

  // ============ CONFIGURACIÓN ============

  /**
   * Obtener configuración del sistema
   */
  obtenerConfiguración(): Observable<any> {
    return this.http.get(`${this.auditApiUrl}/configuracion`);
  }

  /**
   * Actualizar configuración
   */
  actualizarConfiguración(config: any): Observable<any> {
    return this.http.put(`${this.auditApiUrl}/configuracion`, config);
  }

  /**
   * Obtener logs de auditoría
   */
  obtenerAuditoría(filtros?: {
    usuarioId?: string;
    acción?: string;
    fechaInicio?: Date;
    fechaFin?: Date;
  }): Observable<any[]> {
    let params = new HttpParams();
    if (filtros?.usuarioId) params = params.set('usuarioId', filtros.usuarioId);
    if (filtros?.acción) params = params.set('acción', filtros.acción);
    if (filtros?.fechaInicio) params = params.set('fechaInicio', filtros.fechaInicio.toISOString());
    if (filtros?.fechaFin) params = params.set('fechaFin', filtros.fechaFin.toISOString());

    return this.http.get<any[]>(`${this.auditApiUrl}/auditoria`, { params });
  }

  private getRoleIdFromFrontendRole(role?: UserRole): string {
    return this.roleIdByFrontendRole[role ?? UserRole.OPERARIO] ?? this.roleIdByFrontendRole[UserRole.OPERARIO];
  }

  private mapBackendUser(user: any): User {
    return {
      id: user?.id ?? '',
      nombre: user?.nombre ?? user?.name ?? '',
      email: user?.email ?? '',
      telefono: user?.telefono ?? '',
      departamento: user?.departamento ?? '',
      rol: this.mapBackendRole(user?.rol ?? user?.rolNombre),
      area: user?.area ?? '',
      activo: user?.activo ?? true
    };
  }

  private mapBackendRole(role?: string): UserRole {
    const normalized = (role ?? '').toLowerCase();
    if (normalized.includes('admin')) return UserRole.ADMINISTRADOR;
    if (normalized.includes('responsablesst') || normalized.includes('sst')) return UserRole.RESPONSABLE_SST;
    if (normalized.includes('supervisor')) return UserRole.SUPERVISOR;
    return UserRole.OPERARIO;
  }
}
