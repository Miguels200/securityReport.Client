import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject, interval } from 'rxjs';
import { takeUntil, switchMap, takeWhile } from 'rxjs/operators';
import { ReporteService } from '../../core/services';
import { OfflineService } from '../../core/offline/offline.service';
import { Evidencia, Reporte, ReporteEstado, PlanAccionIA, AnalisisClasificacionIA } from '../../core/models';
import { AuthService } from '../../core/services/auth.service';
import { PermissionService } from '../../core/services/permission.service';

const ANALISIS_ESTADOS_EN_PROCESO = ['Pending', 'Processing'];
const ANALISIS_POLLING_INTERVALO_MS = 4000;

/**
 * Componente Detalle de Reporte
 * Permite ver información completa y agregar observaciones
 */
@Component({
  selector: 'app-detalle-reporte',
  standalone: false,
  templateUrl: './detalle-reporte.component.html',
  styleUrls: ['./detalle-reporte.component.scss']
})
export class DetalleReporteComponent implements OnInit, OnDestroy {
  reporte: Reporte | null = null;
  observacionesForm!: FormGroup;
  planAccionForm!: FormGroup;
  isLoading = true;
  imagenAmpliadaUrl = '';
  imagenAmpliadaNombre = '';
  coordenadasGps = '';
  mapaCoordenadasUrl = '';
  isEditingObservaciones = false;
  canEditReporte = false;
  canDeleteReporte = false;
  canGenerarPlanIA = false;
  planAccionIA: PlanAccionIA | null = null;
  isEditingPlanAccion = false;
  isSavingPlanAccion = false;
  isGenerandoPlan = false;
  planAccionError = '';
  estadoOptions = Object.values(ReporteEstado);
  private evidenciasConErrorPreview = new Set<string>();

  // Analisis IA (clasificacion de riesgo)
  analisisIA: AnalisisClasificacionIA | null = null;
  private analisisPollingActivo = false;
  // Configurable solo para pruebas (permite polling rapido sin fakeAsync/zone.js en un proyecto zoneless).
  private analisisPollingIntervaloMs = ANALISIS_POLLING_INTERVALO_MS;

  private destroy$ = new Subject<void>();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private fb: FormBuilder,
    private reporteService: ReporteService,
    private offlineService: OfflineService,
    private authService: AuthService,
    private permissionService: PermissionService,
    private snackBar: MatSnackBar,
    private cdr: ChangeDetectorRef
  ) {
    this.createForm();
  }

  ngOnInit(): void {
    this.permissionService.loadRolePermissionsFromApi()
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.configurarPermisos());

    this.configurarPermisos();
    this.cargarReporte();
  }

  private configurarPermisos(): void {
    const rol = this.authService.getCurrentUser()?.rol;
    this.canEditReporte = this.permissionService.hasPermission(rol, 'editar_reporte');
    this.canDeleteReporte = this.permissionService.hasPermission(rol, 'eliminar_reporte');
    this.canGenerarPlanIA = this.permissionService.hasPermission(rol, 'generar_plan_ia');
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Consulta el analisis IA una vez, y si sigue Pending/Processing, hace polling moderado
   * hasta que quede Completed/Failed o el componente se destruya. Nunca hace polling infinito.
   */
  private iniciarPollingAnalisisIA(analysisId: string): void {
    if (this.analisisPollingActivo) return;
    this.analisisPollingActivo = true;

    interval(this.analisisPollingIntervaloMs).pipe(
      switchMap(() => this.reporteService.obtenerAnalisis(analysisId)),
      takeWhile(a => ANALISIS_ESTADOS_EN_PROCESO.includes(a.status), true),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (analisis) => {
        this.analisisIA = analisis;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error consultando analisis IA:', error);
        this.analisisPollingActivo = false;
      }
    });

    // Primera consulta inmediata, sin esperar el primer intervalo.
    this.reporteService.obtenerAnalisis(analysisId).pipe(takeUntil(this.destroy$)).subscribe({
      next: (analisis) => {
        this.analisisIA = analisis;
        this.cdr.detectChanges();
      },
      error: (error) => console.error('Error consultando analisis IA:', error)
    });
  }

  private createForm(): void {
    this.observacionesForm = this.fb.group({
      observaciones: ['', Validators.minLength(10)],
      estado: ['']
    });

    this.planAccionForm = this.fb.group({
      accionesTexto: ['', Validators.required],
      recursosEconomicos: ['', Validators.required],
      recursosTiempo: ['', Validators.required],
      recursosPersonal: ['', Validators.required],
      responsable: ['', Validators.required],
      tiempoTipo: ['CORTO_PLAZO', Validators.required],
      tiempoDescripcion: ['', Validators.required],
      tiempoDias: [7, [Validators.required, Validators.min(0)]],
      normativaTexto: ['', Validators.required],
      disclaimer: ['']
    });
  }

  /**
   * Cargar datos del reporte
   */
  private cargarReporte(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.router.navigate(['/reportes/historial']);
      return;
    }

    this.reporteService.obtenerPorId(id).subscribe({
      next: (reporte) => {
        this.reporte = reporte;
        this.planAccionIA = reporte.planAccion ?? null;
        this.patchPlanAccionForm(this.planAccionIA);
        this.coordenadasGps = this.extraerCoordenadas(reporte);
        this.mapaCoordenadasUrl = this.coordenadasGps
          ? `https://www.google.com/maps?q=${encodeURIComponent(this.coordenadasGps)}`
          : '';
        this.observacionesForm.patchValue({
          observaciones: reporte.observaciones || '',
          estado: reporte.estado
        });
        this.isLoading = false;
        this.cdr.detectChanges();

        if (reporte.analysisId) {
          this.iniciarPollingAnalisisIA(reporte.analysisId);
        }
      },
      error: (error) => {
        console.error('Error cargando reporte:', error);
        this.isLoading = false;
        this.cdr.detectChanges();
        this.snackBar.open('Error cargando el reporte', 'Cerrar', {
          duration: 3000,
          panelClass: ['error-snackbar']
        });
      }
    });
  }

  /**
   * Guardar observaciones
   */
  guardarObservaciones(): void {
    if (!this.reporte) return;
    if (!this.canEditReporte) return;

    const observaciones = this.observacionesForm.get('observaciones')?.value;
    this.reporteService.agregarObservaciones(this.reporte.id, observaciones).subscribe({
      next: (reporteActualizado) => {
        this.reporte = {
          ...this.reporte!,
          observaciones: reporteActualizado?.observaciones ?? observaciones
        };
        this.isEditingObservaciones = false;
        this.snackBar.open('Observaciones guardadas', 'Cerrar', {
          duration: 2000,
          panelClass: ['success-snackbar']
        });
      },
      error: () => {
        this.snackBar.open('Error al guardar', 'Cerrar', {
          duration: 3000,
          panelClass: ['error-snackbar']
        });
      }
    });
  }

  /**
   * Cambiar estado del reporte
   */
  cambiarEstado(nuevoEstado: ReporteEstado): void {
    if (!this.reporte) return;
    if (!this.canEditReporte) return;

    this.reporteService.cambiarEstado(this.reporte.id, nuevoEstado).subscribe({
      next: () => {
        this.reporte = { ...this.reporte!, estado: nuevoEstado };
        this.cdr.detectChanges();
        this.snackBar.open('Estado actualizado', 'Cerrar', {
          duration: 2000,
          panelClass: ['success-snackbar']
        });
      },
      error: (error) => {
        const message = error?.error?.message || 'Error actualizando estado';
        this.snackBar.open(message, 'Cerrar', {
          duration: 3000,
          panelClass: ['error-snackbar']
        });
      }
    });
  }

  /**
   * Cancelar edición
   */
  cancelar(): void {
    this.isEditingObservaciones = false;
    if (this.reporte) {
      this.observacionesForm.patchValue({
        observaciones: this.reporte.observaciones
      });
    }
  }

  /**
   * Volver atrás
   */
  volver(): void {
    this.router.navigate(['/reportes/historial']);
  }

  eliminarReporte(): void {
    if (!this.reporte) return;
    if (!this.canDeleteReporte) return;

    const confirmado = confirm('¿Seguro que deseas eliminar este reporte? Esta acción no se puede deshacer.');
    if (!confirmado) return;

    this.reporteService.eliminar(this.reporte.id).subscribe({
      next: () => {
        this.snackBar.open('Reporte eliminado correctamente', 'Cerrar', {
          duration: 2500,
          panelClass: ['success-snackbar']
        });
        this.router.navigate(['/reportes/historial']);
      },
      error: (error) => {
        const message = error?.error?.message || 'No fue posible eliminar el reporte';
        this.snackBar.open(message, 'Cerrar', {
          duration: 3500,
          panelClass: ['error-snackbar']
        });
      }
    });
  }

  /**
   * Obtener clase para nivel de riesgo
   */
  getRiesgoClass(): string {
    if (!this.reporte) return '';
    switch (this.reporte.nivelRiesgo) {
      case 'BAJO':
        return 'riesgo-bajo';
      case 'MEDIO':
        return 'riesgo-medio';
      case 'ALTO':
        return 'riesgo-alto';
      case 'CRÍTICO':
        return 'riesgo-critico';
      default:
        return '';
    }
  }

  /**
   * Obtener clase para estado
   */
  getEstadoClass(): string {
    if (!this.reporte) return '';
    switch (this.reporte.estado) {
      case ReporteEstado.NUEVO:
        return 'estado-nuevo';
      case ReporteEstado.EN_REVISIÓN:
        return 'estado-revision';
      case ReporteEstado.RESUELTO:
        return 'estado-resuelto';
      case ReporteEstado.RECHAZADO:
        return 'estado-rechazado';
      default:
        return 'estado-asignado';
    }
  }

  getEstadoSlug(estado: ReporteEstado | string): string {
    return estado.toString()
      .toLowerCase()
      .replace(/[áàä]/g, 'a')
      .replace(/[éèë]/g, 'e')
      .replace(/[íìï]/g, 'i')
      .replace(/[óòö]/g, 'o')
      .replace(/[úùü]/g, 'u')
      .replace(/[ñ]/g, 'n')
      .replace(/[^a-z0-9]/g, '-');
  }

  esEstadoActual(estado: ReporteEstado | string): boolean {
    if (!this.reporte) return false;
    const estadoActual = (this.reporte.estado ?? '').toString().toLowerCase().trim();
    const estadoOpcion = estado.toString().toLowerCase().trim();
    return estadoActual === estadoOpcion
      || estadoActual.replace(/[^a-z]/g, '') === estadoOpcion.replace(/[^a-z]/g, '');
  }

  getTipoClass(nombre?: string): string {
    if (!nombre) return 'tipo-sin-tipo';
    const n = nombre.toLowerCase();
    if (n.includes('condici')) return 'tipo-condicion';
    if (n.includes('acto')) return 'tipo-acto';
    if (n.includes('incidente') || n.includes('accidente')) return 'tipo-incidente';
    return 'tipo-default';
  }

  getTipoIcon(nombre?: string): string {
    if (!nombre) return 'help_outline';
    const n = nombre.toLowerCase();
    if (n.includes('condici')) return 'construction';
    if (n.includes('acto')) return 'person_remove';
    if (n.includes('incidente') || n.includes('accidente')) return 'emergency';
    return 'category';
  }

  getEvidenciaUrl(evidencia: Evidencia): string {
    return evidencia?.url || evidencia?.data || '';
  }

  esImagen(evidencia: Evidencia): boolean {
    const tipo = ((evidencia as any)?.tipo ?? '').toString().toUpperCase();
    if (tipo.includes('IMAGEN') || tipo.startsWith('IMAGE/')) return true;

    const nombre = ((evidencia as any)?.nombre ?? '').toString().toLowerCase();
    const url = this.getEvidenciaUrl(evidencia).toLowerCase();
    return /\.(png|jpe?g|gif|webp|bmp|svg)(\?|#|$)/i.test(nombre)
      || /\.(png|jpe?g|gif|webp|bmp|svg)(\?|#|$)/i.test(url)
      || url.startsWith('data:image/');
  }

  onImagenError(evidencia: Evidencia): void {
    this.evidenciasConErrorPreview.add(this.getEvidenciaKey(evidencia));
  }

  tieneErrorPreview(evidencia: Evidencia): boolean {
    return this.evidenciasConErrorPreview.has(this.getEvidenciaKey(evidencia));
  }

  private getEvidenciaKey(evidencia: Evidencia): string {
    return `${evidencia?.id ?? ''}|${evidencia?.nombre ?? ''}|${evidencia?.url ?? evidencia?.data ?? ''}`;
  }

  private extraerCoordenadas(reporte: Reporte): string {
    const fuentes = [
      (reporte?.descripcion ?? '').toString(),
      (reporte?.ubicacion ?? '').toString()
    ];

    for (const texto of fuentes) {
      if (!texto) continue;

      const matchConEtiqueta = texto.match(/coordenadas\s*gps\s*:\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/i);
      if (matchConEtiqueta) {
        return `${matchConEtiqueta[1]}, ${matchConEtiqueta[2]}`;
      }

      const matchSimple = texto.match(/(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/);
      if (matchSimple) {
        const lat = Number(matchSimple[1]);
        const lng = Number(matchSimple[2]);

        if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
          return `${lat}, ${lng}`;
        }
      }
    }

    return '';
  }

  esPdf(evidencia: Evidencia): boolean {
    const tipo = ((evidencia as any)?.tipo ?? '').toString().toLowerCase();
    if (tipo.includes('pdf') || tipo.includes('application/pdf')) return true;

    const nombre = (evidencia?.nombre || '').toLowerCase();
    const url = this.getEvidenciaUrl(evidencia).toLowerCase();
    return nombre.endsWith('.pdf') || url.includes('.pdf') || url.startsWith('data:application/pdf');
  }

  getTipoArchivoLabel(evidencia: Evidencia): string {
    const nombre = (evidencia?.nombre || '').toLowerCase();
    if (nombre.endsWith('.pdf')) return 'PDF';
    if (nombre.endsWith('.doc') || nombre.endsWith('.docx')) return 'WORD';
    if (nombre.endsWith('.xls') || nombre.endsWith('.xlsx')) return 'EXCEL';
    if (nombre.endsWith('.ppt') || nombre.endsWith('.pptx')) return 'PPT';
    if (nombre.endsWith('.txt')) return 'TXT';
    if (nombre.endsWith('.zip') || nombre.endsWith('.rar')) return 'ZIP';
    return 'DOC';
  }

  descargarEvidencia(evidencia: Evidencia): void {
    const url = this.getEvidenciaUrl(evidencia);
    if (!url) {
      this.snackBar.open('No hay archivo disponible para descargar', 'Cerrar', {
        duration: 2500,
        panelClass: ['error-snackbar']
      });
      return;
    }

    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.download = evidencia?.nombre || (this.esPdf(evidencia) ? 'evidencia.pdf' : 'evidencia');
    link.click();
  }

  abrirImagenAmpliada(evidencia: Evidencia): void {
    const url = this.getEvidenciaUrl(evidencia);
    if (!url) {
      return;
    }

    this.imagenAmpliadaUrl = url;
    this.imagenAmpliadaNombre = evidencia?.nombre || 'Evidencia';
  }

  cerrarImagenAmpliada(): void {
    this.imagenAmpliadaUrl = '';
    this.imagenAmpliadaNombre = '';
  }

  /**
   * Obtener icono para estado
   */
  getEstadoIcon(estado: ReporteEstado | string): string {
    const est = estado.toString().toUpperCase();
    if (est.includes('NUEVO')) return 'fiber_new';
    if (est.includes('REVISIÓN')) return 'history';
    if (est.includes('ASIGNADO')) return 'assignment';
    if (est.includes('CORRECCIÓN')) return 'build';
    if (est.includes('RESUELTO')) return 'check_circle';
    if (est.includes('CERRADO')) return 'done_all';
    if (est.includes('RECHAZADO')) return 'highlight_off';
    return 'help';
  }

  /**
   * Obtener label legible para estado
   */
  getEstadoLabel(estado: ReporteEstado | string): string {
    const est = estado.toString();
    const labels: { [key: string]: string } = {
      [ReporteEstado.NUEVO]: 'Nuevo',
      [ReporteEstado.EN_REVISIÓN]: 'En Revisión',
      [ReporteEstado.ASIGNADO]: 'Asignado',
      [ReporteEstado.EN_CORRECCIÓN]: 'En Corrección',
      [ReporteEstado.RESUELTO]: 'Resuelto',
      [ReporteEstado.CERRADO]: 'Cerrado',
      [ReporteEstado.RECHAZADO]: 'Rechazado'
    };
    return labels[est] || est;
  }

  // ─── Plan de Acción IA ──────────────────────────────────────────────────────

  generarPlanAccion(): void {
    if (!this.canGenerarPlanIA) {
      this.snackBar.open('No tienes permiso para generar plan con IA', 'Cerrar', { duration: 2500 });
      return;
    }

    if (!this.reporte?.id) return;
    this.isGenerandoPlan = true;
    this.planAccionError = '';
    this.planAccionIA = null;
    this.isEditingPlanAccion = false;

    this.reporteService.generarPlanAccion(this.reporte.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: plan => {
          this.planAccionIA = plan;
          this.patchPlanAccionForm(plan);
          this.isGenerandoPlan = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.planAccionError = 'No se pudo generar el plan de acción. Verifique la conexión e intente nuevamente.';
          this.isGenerandoPlan = false;
          this.cdr.markForCheck();
        }
      });
  }

  getTiempoLabel(tipo: string): string {
    const labels: Record<string, string> = {
      'INMEDIATO':     'Acción Inmediata',
      'CORTO_PLAZO':   'Corto Plazo',
      'MEDIANO_PLAZO': 'Mediano Plazo'
    };
    return labels[tipo] ?? tipo;
  }

  editarPlanAccion(): void {
    if (!this.canGenerarPlanIA || !this.canEditReporte) {
      return;
    }

    this.patchPlanAccionForm(this.planAccionIA);
    this.isEditingPlanAccion = true;
  }

  cancelarEdicionPlanAccion(): void {
    this.patchPlanAccionForm(this.planAccionIA);
    this.isEditingPlanAccion = false;
  }

  guardarCorreccionesPlanAccion(): void {
    if (!this.canGenerarPlanIA || !this.canEditReporte) {
      this.snackBar.open('No tienes permiso para editar el plan de IA', 'Cerrar', { duration: 2500 });
      return;
    }

    if (!this.reporte?.id || this.planAccionForm.invalid) {
      this.planAccionForm.markAllAsTouched();
      return;
    }

    const plan = this.buildPlanAccionFromForm();
    this.isSavingPlanAccion = true;

    this.reporteService.guardarPlanAccion(this.reporte.id, plan)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: saved => {
          this.planAccionIA = saved;
          this.patchPlanAccionForm(saved);
          this.isEditingPlanAccion = false;
          this.isSavingPlanAccion = false;
          this.reporte = {
            ...this.reporte!,
            planAccion: saved,
            tienePlanAccion: true
          };
          this.snackBar.open('Correcciones del plan guardadas', 'Cerrar', {
            duration: 2500,
            panelClass: ['success-snackbar']
          });
          this.cdr.markForCheck();
        },
        error: () => {
          this.isSavingPlanAccion = false;
          this.snackBar.open('No se pudo guardar el plan corregido', 'Cerrar', {
            duration: 3000,
            panelClass: ['error-snackbar']
          });
          this.cdr.markForCheck();
        }
      });
  }

  private patchPlanAccionForm(plan: PlanAccionIA | null): void {
    this.planAccionForm.patchValue({
      accionesTexto: plan?.acciones?.join('\n') ?? '',
      recursosEconomicos: plan?.recursos?.economicos ?? '',
      recursosTiempo: plan?.recursos?.tiempo ?? '',
      recursosPersonal: plan?.recursos?.personal ?? '',
      responsable: plan?.responsable ?? '',
      tiempoTipo: plan?.tiempoEjecucion?.tipo ?? 'CORTO_PLAZO',
      tiempoDescripcion: plan?.tiempoEjecucion?.descripcion ?? '',
      tiempoDias: plan?.tiempoEjecucion?.diasEstimados ?? 7,
      normativaTexto: plan?.normativaAplicable?.join('\n') ?? '',
      disclaimer: plan?.disclaimer ?? ''
    }, { emitEvent: false });
  }

  private buildPlanAccionFromForm(): PlanAccionIA {
    const value = this.planAccionForm.getRawValue();
    return {
      acciones: (value.accionesTexto ?? '')
        .split(/\r?\n/)
        .map((item: string) => item.trim())
        .filter((item: string) => !!item),
      recursos: {
        economicos: value.recursosEconomicos ?? '',
        tiempo: value.recursosTiempo ?? '',
        personal: value.recursosPersonal ?? ''
      },
      responsable: value.responsable ?? '',
      tiempoEjecucion: {
        tipo: value.tiempoTipo ?? 'CORTO_PLAZO',
        descripcion: value.tiempoDescripcion ?? '',
        diasEstimados: Number(value.tiempoDias ?? 0) || 0
      },
      normativaAplicable: (value.normativaTexto ?? '')
        .split(/\r?\n/)
        .map((item: string) => item.trim())
        .filter((item: string) => !!item),
      disclaimer: value.disclaimer ?? '',
      generadoConIA: this.planAccionIA?.generadoConIA ?? false
    };
  }
}
