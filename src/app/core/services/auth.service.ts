import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, throwError } from 'rxjs';
import { tap, catchError, map } from 'rxjs/operators';
import { jwtDecode } from 'jwt-decode';
import { User, LoginRequest, LoginResponse, JwtToken, UserRole } from '../models';
import { environment } from '../../../environments/environment';

/**
 * Servicio de autenticación
 * Maneja login, logout, token JWT y sesiones de usuario
 */
@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = `${environment.apiBaseUrl}/auth`;
  private platformId = inject(PLATFORM_ID);
  private isBrowser = isPlatformBrowser(this.platformId);

  private currentUserSubject = new BehaviorSubject<User | null>(this.getUserFromStorage());
  public currentUser$ = this.currentUserSubject.asObservable();

  private tokenSubject = new BehaviorSubject<string | null>(this.getTokenFromStorage());
  public token$ = this.tokenSubject.asObservable();

  private isAuthenticatedSubject = new BehaviorSubject<boolean>(!!this.getTokenFromStorage());
  public isAuthenticated$ = this.isAuthenticatedSubject.asObservable();

  constructor(
    private http: HttpClient,
    private router: Router
  ) {
    if (this.isBrowser) {
      this.checkTokenExpiry();
    }
  }

  /**
   * Realiza el login del usuario
   */
  login(credentials: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/login`, credentials).pipe(
      map((response: any) => {
        const base = this.buildLoginResponseFromToken(response?.token, credentials.email);
        const backendUser = this.normalizarUsuarioBackend(response?.usuario ?? response?.user, base.usuario);

        return {
          token: response?.token,
          usuario: backendUser,
          expiresIn: response?.expiresIn ?? response?.exp ?? base.expiresIn
        } as LoginResponse;
      }),
      tap((response: LoginResponse) => {
        this.setToken(response.token);
        this.setCurrentUser(response.usuario);
        this.isAuthenticatedSubject.next(true);

        if (credentials.rememberMe && this.isBrowser) {
          localStorage.setItem('rememberMe', 'true');
        }
      }),
      catchError(error => {
        console.error('Error de autenticación:', error);
        return throwError(() => new Error('Credenciales inválidas'));
      })
    );
  }

  private buildLoginResponseFromToken(token: string, fallbackEmail: string): LoginResponse {
    const decoded = this.decodeToken(token) as any;
    const roleClaim =
      decoded?.role ??
      decoded?.roles ??
      decoded?.rol ??
      decoded?.Role ??
      decoded?.['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] ??
      decoded?.['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/role'];

    const email = decoded?.email ?? decoded?.sub ?? fallbackEmail;
    const expiresIn = decoded?.exp ? Math.max(decoded.exp * 1000 - Date.now(), 0) : 3600000;

    const usuario: User = {
      id: decoded?.sub ?? email,
      nombre: email,
      email,
      telefono: '',
      departamento: '',
      rol: this.mapBackendRole(roleClaim),
      activo: true
    };

    return {
      token,
      usuario,
      expiresIn
    };
  }

  private normalizarUsuarioBackend(rawUser: any, tokenUser: User): User {
    if (!rawUser || typeof rawUser !== 'object') {
      return tokenUser;
    }

    const email = rawUser?.email ?? rawUser?.correo ?? tokenUser.email;
    const nombre = rawUser?.nombre ?? rawUser?.name ?? tokenUser.nombre;
    const roleRaw = rawUser?.rol ?? rawUser?.role ?? rawUser?.perfil ?? tokenUser.rol;

    return {
      id: rawUser?.id ?? tokenUser.id,
      nombre,
      email,
      telefono: rawUser?.telefono ?? tokenUser.telefono,
      departamento: rawUser?.departamento ?? tokenUser.departamento,
      rol: this.mapBackendRole(roleRaw),
      activo: rawUser?.activo ?? tokenUser.activo
    };
  }

  private mapBackendRole(role?: string | string[]): UserRole {
    const normalized = Array.isArray(role)
      ? role.join(' ').toLowerCase()
      : (role ?? '').toString().toLowerCase();

    if (normalized.includes('admin')) return UserRole.ADMINISTRADOR;
    if (normalized.includes('responsablesst') || normalized.includes('sst')) return UserRole.RESPONSABLE_SST;
    if (normalized.includes('supervisor')) return UserRole.SUPERVISOR;
    return UserRole.OPERARIO;
  }

  /**
   * Registra un nuevo usuario
   */
  register(user: Partial<User>): Observable<User> {
    return this.http.post<User>(`${this.apiUrl}/register`, user).pipe(
      catchError(error => {
        console.error('Error en registro:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Refresh del token JWT
   */
  refreshToken(): Observable<LoginResponse> {
    return throwError(() => new Error('Refresh token no disponible en el backend actual'));
  }

  /**
   * Logout del usuario
   */
  logout(): void {
    if (this.isBrowser) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('rememberMe');
    }
    this.tokenSubject.next(null);
    this.currentUserSubject.next(null);
    this.isAuthenticatedSubject.next(false);

    // Redirigir al login
    this.router.navigate(['/auth/login']);
  }

  /**
   * Recuperar contraseña
   */
  resetPassword(email: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/reset-password`, { email }).pipe(
      catchError(error => {
        console.error('Error al solicitar reset:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Confirmar cambio de contraseña
   */
  confirmResetPassword(token: string, newPassword: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/confirm-reset`, { token, newPassword }).pipe(
      catchError(error => throwError(() => error))
    );
  }

  /**
   * Cambiar contraseña del usuario autenticado
   */
  changePassword(currentPassword: string, newPassword: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/change-password`, { currentPassword, newPassword }).pipe(
      catchError(error => {
        console.error('Error al cambiar contraseña:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Obtener usuario actual
   */
  getCurrentUser(): User | null {
    return this.currentUserSubject.value;
  }

  /**
   * Obtener token actual
   */
  getToken(): string | null {
    return this.tokenSubject.value;
  }

  /**
   * Verificar si está autenticado
   */
  isAuthenticated(): boolean {
    return this.isAuthenticatedSubject.value;
  }

  /**
   * Verificar si el usuario tiene un rol específico
   */
  hasRole(role: UserRole): boolean {
    return this.getCurrentUser()?.rol === role;
  }

  /**
   * Verificar si el usuario tiene uno de varios roles
   */
  hasAnyRole(roles: UserRole[]): boolean {
    const userRole = this.getCurrentUser()?.rol;
    return roles.includes(userRole as UserRole);
  }

  /**
   * Decodificar JWT
   */
  private decodeToken(token: string): JwtToken | null {
    try {
      return jwtDecode<JwtToken>(token);
    } catch (error) {
      console.error('Error al decodificar token:', error);
      return null;
    }
  }

  /**
   * Verificar expiración del token
   */
  private checkTokenExpiry(): void {
    const token = this.getTokenFromStorage();
    if (token) {
      const decoded = this.decodeToken(token);
      if (decoded) {
        const expiryDate = new Date(decoded.exp * 1000);
        const now = new Date();
        const timeUntilExpiry = expiryDate.getTime() - now.getTime();

        if (timeUntilExpiry < 60000) { // Menos de 1 minuto
          this.logout();
        } else if (timeUntilExpiry < 300000) { // Menos de 5 minutos
          // El backend actual no expone refresh endpoint.
          this.logout();
        }
      }
    }
  }

  /**
   * Guardar token en storage
   */
  private setToken(token: string): void {
    if (this.isBrowser) {
      localStorage.setItem('token', token);
    }
    this.tokenSubject.next(token);
  }

  /**
   * Obtener token de storage
   */
  private getTokenFromStorage(): string | null {
    if (this.isBrowser) {
      return localStorage.getItem('token');
    }
    return null;
  }

  /**
   * Guardar usuario en storage
   */
  private setCurrentUser(user: User): void {
    if (this.isBrowser) {
      localStorage.setItem('user', JSON.stringify(user));
    }
    this.currentUserSubject.next(user);
  }

  /**
   * Obtener usuario de storage
   */
  private getUserFromStorage(): User | null {
    if (this.isBrowser) {
      const userStr = localStorage.getItem('user');
      return userStr ? JSON.parse(userStr) : null;
    }
    return null;
  }
}
