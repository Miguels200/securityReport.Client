import { Component, OnInit, OnDestroy, AfterViewInit, ViewChild, ChangeDetectorRef } from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { Router } from '@angular/router';
import { ReporteService } from '../../core/services/reporte.service';
import { OfflineService } from '../../core/offline/offline.service';
import { NetworkService } from '../../core/services/network.service';
import { Reporte, ReporteEstado, UserRole } from '../../core/models/index';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

/**
 * Componente Historial de Reportes
 * Muestra tabla responsive con filtros, búsqueda y paginación
 */
@Component({
  selector: 'app-historial-reportes',
  standalone: false,
  templateUrl: './historial-reportes.component.html',
  styleUrls: ['./historial-reportes.component.scss']
})
export class HistorialReportesComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  // Tabla y datos
  displayedColumns: string[] = ['fecha', 'titulo', 'tipo', 'estado', 'riesgo', 'area', 'acciones'];
  dataSource!: MatTableDataSource<Reporte>;
  reportes: Reporte[] = [];
  reportesPendientesSincronizacion: number = 0;
  canViewAllReportes = false;
  private currentUserId = '';
  private currentUserEmail = '';
  private currentUserName = '';

  // Filtros
  filtroForm!: FormGroup;
  estadoOptions = Object.values(ReporteEstado);
  isLoading = false;
  isOnline = true;

  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    private reporteService: ReporteService,
    private offlineService: OfflineService,
    private networkService: NetworkService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {
    this.createFilterForm();
  }

  ngOnInit(): void {
    const currentUser = this.getCurrentUserFromStorage();
    this.currentUserId = (currentUser?.id ?? '').toString().trim().toLowerCase();
    this.currentUserEmail = (currentUser?.email ?? '').toString().trim().toLowerCase();
    this.currentUserName = (currentUser?.nombre ?? '').toString().trim().toLowerCase();
    this.canViewAllReportes = this.hasCrossUserPermission(currentUser?.rol);

    this.cargarReportes();
    this.monitorearConexion();
    this.monitorearReportesPendientes();
  }

  ngAfterViewInit(): void {
    if (this.dataSource) {
      this.dataSource.paginator = this.paginator;
      this.dataSource.sort = this.sort;
      this.cdr.detectChanges();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Crear formulario de filtros
   */
  private createFilterForm(): void {
    this.filtroForm = this.fb.group({
      busqueda: [''],
      estado: [''],
      fechaInicio: [null],
      fechaFin: [null],
      area: ['']
    });
  }

  /**
   * Cargar reportes del servidor
   */
  private cargarReportes(): void {
    this.isLoading = true;

    this.reporteService.obtener().subscribe({
      next: (response) => {
        if (response.data?.reportes) {
          this.reportes = this.filtrarReportesSegunPermiso(response.data.reportes);
          this.dataSource = new MatTableDataSource(this.reportes);
          if (this.paginator) this.dataSource.paginator = this.paginator;
          if (this.sort) this.dataSource.sort = this.sort;
        }
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error cargando reportes:', error);
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  /**
   * Monitorear cambios de conectividad
   */
  private monitorearConexion(): void {
    this.networkService.isOnline$
      .pipe(takeUntil(this.destroy$))
      .subscribe(isOnline => {
        this.isOnline = isOnline;
      });
  }

  /**
   * Monitorear reportes pendientes de sincronización
   */
  private monitorearReportesPendientes(): void {
    this.offlineService.reportesPendientes$
      .pipe(takeUntil(this.destroy$))
      .subscribe(reportes => {
        this.reportesPendientesSincronizacion = reportes.length;
        this.cdr.detectChanges();
      });
  }

  /**
   * Eliminar todos los reportes pendientes de sincronización
   */
  async eliminarPendientesSincronizacion(): Promise<void> {
    if (this.reportesPendientesSincronizacion === 0) return;

    const confirmar = window.confirm(
      'Se eliminaran todos los reportes pendientes de sincronizacion. Desea continuar?'
    );

    if (!confirmar) return;

    await this.offlineService.eliminarTodosLosReportesPendientes();
    this.cdr.detectChanges();
  }

  /**
   * Aplicar filtros a la tabla
   */
  aplicarFiltros(): void {
    const { busqueda, estado, fechaInicio, fechaFin, area } = this.filtroForm.value;

    let filtrosApi: any = {};
    if (estado) filtrosApi.estado = estado;
    if (fechaInicio) filtrosApi.fechaInicio = fechaInicio;
    if (fechaFin) filtrosApi.fechaFin = fechaFin;
    if (area) filtrosApi.area = area;

    this.reporteService.obtener(filtrosApi).subscribe({
      next: (response) => {
        this.reportes = this.filtrarReportesSegunPermiso(response.data?.reportes || []);
        this.dataSource = new MatTableDataSource(this.reportes);

        // Filtrar por búsqueda local
        if (busqueda) {
          this.dataSource.filterPredicate = (data: Reporte, filter: string) => {
            return data.titulo.toLowerCase().includes(filter.toLowerCase()) ||
              data.descripcion.toLowerCase().includes(filter.toLowerCase());
          };
          this.dataSource.filter = busqueda;
        }

        this.dataSource.paginator = this.paginator;
        this.dataSource.sort = this.sort;
      }
    });
  }

  /**
   * Limpiar filtros
   */
  limpiarFiltros(): void {
    this.filtroForm.reset();
    this.cargarReportes();
  }

  /**
   * Ver detalle de reporte
   */
  verDetalle(reporte: Reporte): void {
    this.router.navigate(['/reportes', reporte.id]);
  }

  /**
   * Crear nuevo reporte
   */
  crearNuevo(): void {
    this.router.navigate(['/reportes/crear']);
  }

  /**
   * Obtener clase CSS para tipo de reporte
   */
  getTipoClass(nombre?: string): string {
    if (!nombre) return 'tipo-sin-tipo';
    const n = nombre.toLowerCase();
    if (n.includes('condici')) return 'tipo-condicion';
    if (n.includes('acto')) return 'tipo-acto';
    if (n.includes('incidente') || n.includes('accidente')) return 'tipo-incidente';
    return 'tipo-default';
  }

  /**
   * Obtener ícono para tipo de reporte
   */
  getTipoIcon(nombre?: string): string {
    if (!nombre) return 'help_outline';
    const n = nombre.toLowerCase();
    if (n.includes('condici')) return 'construction';
    if (n.includes('acto')) return 'person_remove';
    if (n.includes('incidente') || n.includes('accidente')) return 'emergency';
    return 'category';
  }

  /**
   * Obtener clase de color para el estado
   */
  getEstadoClass(estado: ReporteEstado | string): string {
    const estadoNormalizado = this.normalizarEstado(estado);
    switch (estadoNormalizado) {
      case ReporteEstado.NUEVO:
        return 'estado-nuevo';
      case ReporteEstado.EN_REVISIÓN:
        return 'estado-revision';
      case ReporteEstado.ASIGNADO:
        return 'estado-asignado';
      case ReporteEstado.EN_CORRECCIÓN:
        return 'estado-correccion';
      case ReporteEstado.RESUELTO:
        return 'estado-resuelto';
      case ReporteEstado.CERRADO:
        return 'estado-cerrado';
      case ReporteEstado.RECHAZADO:
        return 'estado-rechazado';
      default:
        return 'estado-nuevo';
    }
  }

  /**
   * Obtener clase de color para nivel de riesgo
   */
  getRiesgoClass(riesgo: string): string {
    const riesgoNormalizado = this.normalizarRiesgo(riesgo);
    switch (riesgoNormalizado) {
      case 'BAJO':
        return 'riesgo-bajo';
      case 'MEDIO':
        return 'riesgo-medio';
      case 'ALTO':
        return 'riesgo-alto';
      case 'CRÍTICO':
        return 'riesgo-critico';
      default:
        return 'riesgo-medio';
    }
  }

  /**
   * Obtener ícono para el estado
   */
  getEstadoIcon(estado: ReporteEstado | string): string {
    const estadoNormalizado = this.normalizarEstado(estado);
    switch (estadoNormalizado) {
      case ReporteEstado.NUEVO:
        return 'fiber_new';
      case ReporteEstado.EN_REVISIÓN:
        return 'history';
      case ReporteEstado.ASIGNADO:
        return 'assignment';
      case ReporteEstado.EN_CORRECCIÓN:
        return 'build';
      case ReporteEstado.RESUELTO:
        return 'check_circle';
      case ReporteEstado.CERRADO:
        return 'done_all';
      case ReporteEstado.RECHAZADO:
        return 'highlight_off';
      default:
        return 'pending';
    }
  }

  /**
   * Obtener label legible para estado
   */
  getEstadoLabel(estado: ReporteEstado | string): string {
    const estadoNormalizado = this.normalizarEstado(estado);
    const labels: { [key: string]: string } = {
      [ReporteEstado.NUEVO]: 'Nuevo',
      [ReporteEstado.EN_REVISIÓN]: 'En Revisión',
      [ReporteEstado.ASIGNADO]: 'Asignado',
      [ReporteEstado.EN_CORRECCIÓN]: 'En Corrección',
      [ReporteEstado.RESUELTO]: 'Resuelto',
      [ReporteEstado.CERRADO]: 'Cerrado',
      [ReporteEstado.RECHAZADO]: 'Rechazado'
    };
    return labels[estadoNormalizado] || 'Pendiente';
  }

  getRiesgoLabel(riesgo: string): string {
    return this.normalizarRiesgo(riesgo);
  }

  getRiesgoIcon(riesgo: string): string {
    const riesgoNormalizado = this.normalizarRiesgo(riesgo);
    switch (riesgoNormalizado) {
      case 'BAJO':
        return 'south';
      case 'MEDIO':
        return 'remove';
      case 'ALTO':
        return 'north';
      case 'CRÍTICO':
        return 'warning';
      default:
        return 'warning_amber';
    }
  }

  getAreaNombre(reporte: any): string {
    if (!reporte) return 'Sin área';
    if (typeof reporte?.area === 'string') return reporte.area || 'Sin área';
    return reporte?.area?.nombre ?? reporte?.areaNombre ?? reporte?.Area ?? 'Sin área';
  }

  private normalizarEstado(estadoRaw: any): ReporteEstado {
    const estado = (estadoRaw ?? '').toString().trim().toLowerCase();

    if (estado.includes('abierto') || estado.includes('nuevo')) return ReporteEstado.NUEVO;
    if (estado.includes('revisi')) return ReporteEstado.EN_REVISIÓN;
    if (estado.includes('asign')) return ReporteEstado.ASIGNADO;
    if (estado.includes('corre')) return ReporteEstado.EN_CORRECCIÓN;
    if (estado.includes('resuelt')) return ReporteEstado.RESUELTO;
    if (estado.includes('cerr')) return ReporteEstado.CERRADO;
    if (estado.includes('rechaz')) return ReporteEstado.RECHAZADO;

    return ReporteEstado.NUEVO;
  }

  private normalizarRiesgo(riesgoRaw: any): string {
    const riesgo = (riesgoRaw ?? '')
      .toString()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toUpperCase();

    if (riesgo.includes('CRIT')) return 'CRÍTICO';
    if (riesgo.includes('ALTO')) return 'ALTO';
    if (riesgo.includes('BAJO')) return 'BAJO';
    if (riesgo.includes('MEDIO')) return 'MEDIO';

    if (riesgo === '4') return 'CRÍTICO';
    if (riesgo === '3') return 'ALTO';
    if (riesgo === '2') return 'MEDIO';
    if (riesgo === '1') return 'BAJO';

    return 'MEDIO';
  }

  private filtrarReportesSegunPermiso(reportes: Reporte[]): Reporte[] {
    if (this.canViewAllReportes) {
      return reportes;
    }

    // Fallback: if local identity cannot be read, avoid hiding all rows on client.
    if (!this.currentUserId && !this.currentUserEmail && !this.currentUserName) {
      return reportes;
    }

    return reportes.filter(reporte => this.esReporteDelUsuarioActivo(reporte));
  }

  private esReporteDelUsuarioActivo(reporte: Reporte): boolean {
    if (!this.currentUserId && !this.currentUserEmail && !this.currentUserName) {
      return false;
    }

    const reportadoPor: any = (reporte as any)?.reportadoPor;
    const reporteUserId = (reportadoPor?.id ?? (reporte as any)?.reportadoPorId ?? '').toString().trim().toLowerCase();
    const reporteUserEmail = (reportadoPor?.email ?? (reporte as any)?.reportadoPorEmail ?? '').toString().trim().toLowerCase();
    const reporteUserName = (reportadoPor?.nombre ?? reportadoPor ?? '').toString().trim().toLowerCase();

    const coincideId = !!this.currentUserId && !!reporteUserId && reporteUserId === this.currentUserId;
    const coincideEmail = !!this.currentUserEmail && !!reporteUserEmail && reporteUserEmail === this.currentUserEmail;
    const coincideNombre = !!this.currentUserName && !!reporteUserName && reporteUserName === this.currentUserName;

    return coincideId || coincideEmail || coincideNombre;
  }

  private getCurrentUserFromStorage(): any {
    try {
      const raw = localStorage.getItem('user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  private hasCrossUserPermission(roleRaw: string | undefined): boolean {
    const role = this.normalizarRol(roleRaw);
    if (!role) {
      return false;
    }

    if (role === UserRole.ADMINISTRADOR) {
      return true;
    }

    const defaultRolePermissions: Record<UserRole, string[]> = {
      [UserRole.OPERARIO]: ['crear_reporte'],
      [UserRole.SUPERVISOR]: ['crear_reporte', 'editar_reporte', 'ver_dashboard', 'ver_reportes'],
      [UserRole.RESPONSABLE_SST]: ['crear_reporte', 'editar_reporte', 'eliminar_reporte', 'ver_dashboard', 'ver_reportes'],
      [UserRole.ADMINISTRADOR]: ['crear_reporte', 'editar_reporte', 'eliminar_reporte', 'ver_dashboard', 'gestionar_usuarios', 'ver_reportes']
    };

    try {
      const saved = localStorage.getItem('admin-role-permissions-v1');
      if (!saved) {
        return defaultRolePermissions[role].includes('ver_reportes');
      }

      const parsed = JSON.parse(saved);
      const permissions = Array.isArray(parsed?.[role]) ? parsed[role] : defaultRolePermissions[role];
      return permissions.includes('ver_reportes');
    } catch {
      return defaultRolePermissions[role].includes('ver_reportes');
    }
  }

  private normalizarRol(roleRaw: string | undefined): UserRole | null {
    const value = (roleRaw ?? '').toString().trim().toUpperCase();

    if (value.includes('ADMIN')) return UserRole.ADMINISTRADOR;
    if (value.includes('RESPONSABLE') || value.includes('SST')) return UserRole.RESPONSABLE_SST;
    if (value.includes('SUPERVISOR')) return UserRole.SUPERVISOR;
    if (value.includes('OPERARIO') || value.includes('COLABORADOR')) return UserRole.OPERARIO;

    return null;
  }
}
