import { ChangeDetectorRef, Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatStepper } from '@angular/material/stepper';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject, firstValueFrom } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';
import { Condicion, Area, Reporte, ReporteEstado, TipoReporte } from '../../core/models/index';
import { ReporteService } from '../../core/services/reporte.service';
import { OfflineService } from '../../core/offline/offline.service';
import { NetworkService } from '../../core/services/network.service';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-crear-reporte',
  standalone: false,
  templateUrl: './crear-reporte.component.html',
  styleUrls: ['./crear-reporte.component.scss']
})
export class CrearReporteComponent implements OnInit, OnDestroy {
  @ViewChild('stepper') stepper!: MatStepper;

  formularioUbicacion!: FormGroup;
  formularioCondicion!: FormGroup;
  formularioDetalles!: FormGroup;
  formularioEvidencias!: FormGroup;

  areas: Area[] = [];
  condiciones: Condicion[] = [];
  tiposReporte: TipoReporte[] = [];
  archivosSeleccionados: File[] = [];

  isLoading = false;
  isOnline = true;
  isGettingGps = false;
  tiempoInicio = new Date();
  tiempoTranscurrido = '0m 0s';
  draftId = 'reporte-' + Date.now();

  private destroy$ = new Subject<void>();
  private intervaloTiempoId: ReturnType<typeof setInterval> | null = null;

  constructor(
    private fb: FormBuilder,
    private reporteService: ReporteService,
    private offlineService: OfflineService,
    private networkService: NetworkService,
    private authService: AuthService,
    private router: Router,
    private snackBar: MatSnackBar,
    private cdr: ChangeDetectorRef
  ) {
    this.createForms();
  }

  ngOnInit(): void {
    this.monitorearConexion();
    this.iniciarTemporizador();
    this.cargarDatos();
    void this.cargarDraft();
  }

  ngOnDestroy(): void {
    if (this.intervaloTiempoId) {
      clearInterval(this.intervaloTiempoId);
      this.intervaloTiempoId = null;
    }

    this.destroy$.next();
    this.destroy$.complete();
  }

  private createForms(): void {
    this.formularioUbicacion = this.fb.group({
      area: ['', Validators.required],
      ubicacion: ['', [Validators.required, Validators.minLength(3)]],
      coordenadas: ''
    });

    this.formularioCondicion = this.fb.group({
      tipoReporte: ['', Validators.required],
      condicion: ['', Validators.required],
      nivelRiesgo: ['', Validators.required],
      descripcion: ['', [Validators.required, Validators.minLength(10)]]
    });

    this.formularioDetalles = this.fb.group({
      titulo: ['', [Validators.required, Validators.minLength(5)]],
      observaciones: ['', Validators.minLength(5)],
      personasAfectadas: [1, [Validators.required, Validators.min(1)]],
      tieneTestigo: [false]
    });

    this.formularioEvidencias = this.fb.group({
      tieneImagen: [false],
      tieneDocumento: [false]
    });
  }

  private monitorearConexion(): void {
    this.networkService.isOnline$
      .pipe(takeUntil(this.destroy$))
      .subscribe(isOnline => {
        this.isOnline = isOnline;
        if (isOnline) {
          this.snackBar.open('Conexion recuperada', 'Cerrar', { duration: 2000 });
        } else {
          this.snackBar.open('Sin conexion - El reporte sera guardado localmente', 'Cerrar', {
            duration: 3000,
            panelClass: ['warning-snackbar']
          });
        }
      });
  }

  private iniciarTemporizador(): void {
    this.actualizarTiempoTranscurrido();
    this.intervaloTiempoId = setInterval(() => {
      this.actualizarTiempoTranscurrido();
      this.cdr.detectChanges();
    }, 1000);
  }

  private actualizarTiempoTranscurrido(): void {
    const segundos = Math.round((Date.now() - this.tiempoInicio.getTime()) / 1000);
    const minutos = Math.floor(segundos / 60);
    const segs = segundos % 60;
    this.tiempoTranscurrido = `${minutos}m ${segs}s`;
  }

  private cargarDatos(): void {
    this.reporteService.obtenerTiposReporte().pipe(takeUntil(this.destroy$)).subscribe({
      next: (tipos) => {
        this.tiposReporte = tipos;
        this.cdr.detectChanges();
      },
      error: () => {
        // Fallback offline
        this.tiposReporte = [
          { id: 'd1d1d1d1-d1d1-d1d1-d1d1-d1d1d1d1d1d1', nombre: 'Condición Insegura' },
          { id: 'd2d2d2d2-d2d2-d2d2-d2d2-d2d2d2d2d2d2', nombre: 'Acto Inseguro' },
          { id: 'd3d3d3d3-d3d3-d3d3-d3d3-d3d3d3d3d3d3', nombre: 'Incidente / Accidente' }
        ];
        this.cdr.detectChanges();
      }
    });

    this.reporteService.obtenerAreas().pipe(takeUntil(this.destroy$)).subscribe({
      next: (areas) => {
        this.areas = areas;
        this.cdr.detectChanges();
      },
      error: (err) => {
        const status = err?.status ?? err?.error?.status ?? '';
        this.snackBar.open(`Error al cargar áreas (${status}). Verifique que la API esté activa.`, 'Cerrar', {
          duration: 6000,
          panelClass: ['error-snackbar']
        });
      }
    });

    // Catalogo temporal de condiciones hasta exponer endpoint en backend.
    this.condiciones = [
      { id: '1', nombre: 'Pisos mojados/resbalosos', descripcion: '', nivelRiesgo: 'MEDIO' },
      { id: '2', nombre: 'Equipo danado', descripcion: '', nivelRiesgo: 'ALTO' },
      { id: '3', nombre: 'Falta de senalizacion', descripcion: '', nivelRiesgo: 'BAJO' },
      { id: '4', nombre: 'Exposicion quimica', descripcion: '', nivelRiesgo: 'CR\u00CDTICO' }
    ];
  }

  private async cargarDraft(): Promise<void> {
    const draft = await this.offlineService.cargarFormularioDraft(this.draftId);
    if (draft) {
      this.formularioUbicacion.patchValue(draft.datos.ubicacion || {});
      this.formularioCondicion.patchValue(draft.datos.condicion || {});
      this.formularioDetalles.patchValue(draft.datos.detalles || {});
      this.formularioEvidencias.patchValue(draft.datos.evidencias || {});

      this.snackBar.open('Reporte guardado previamente cargado', 'Cerrar', { duration: 2000 });
    }
  }

  guardarDraft(): void {
    const datosFormulario = {
      ubicacion: this.formularioUbicacion.value,
      condicion: this.formularioCondicion.value,
      detalles: this.formularioDetalles.value,
      evidencias: this.formularioEvidencias.value
    };

    this.offlineService.guardarFormularioDraft(this.draftId, datosFormulario).then(() => {
      console.log('Draft guardado');
    });
  }

  validarPaso(stepIndex: number): boolean {
    switch (stepIndex) {
      case 0:
        return this.formularioUbicacion.valid;
      case 1:
        return this.formularioCondicion.valid;
      case 2:
        return this.formularioDetalles.valid;
      case 3:
        return true;
      default:
        return false;
    }
  }

  siguientePaso(): void {
    this.guardarDraft();
    if (this.stepper) {
      this.stepper.next();
    }
  }

  pasoAnterior(): void {
    if (this.stepper) {
      this.stepper.previous();
    }
  }

  onArchivoSeleccionado(event: Event): void {
    const input = event.target as HTMLInputElement;
    const archivos = input?.files;

    if (archivos) {
      for (let i = 0; i < Math.min(archivos.length, 3); i++) {
        if (archivos[i].size <= 5 * 1024 * 1024) {
          this.archivosSeleccionados.push(archivos[i]);
        } else {
          this.snackBar.open(`Archivo ${archivos[i].name} es muy grande (max 5MB)`, 'Cerrar', {
            duration: 3000,
            panelClass: ['error-snackbar']
          });
        }
      }
    }
  }

  eliminarArchivo(index: number): void {
    this.archivosSeleccionados.splice(index, 1);
  }

  async enviarReporte(): Promise<void> {
    if (!this.validarFormulario()) {
      this.snackBar.open('Por favor, complete todos los campos requeridos', 'Cerrar', {
        duration: 3000,
        panelClass: ['error-snackbar']
      });
      return;
    }

    this.isLoading = true;
    const nuevoReporte = this.construirReporte();

    try {
      if (this.isOnline) {
        const reporteCreado = await firstValueFrom(
          this.reporteService.crear(this.construirPayloadCrear())
        );

        await this.subirEvidenciasSiAplica(reporteCreado?.id);

        this.snackBar.open('Reporte enviado exitosamente', 'Cerrar', {
          duration: 3000,
          panelClass: ['success-snackbar']
        });

        await this.offlineService.eliminarFormularioDraft(this.draftId);

        setTimeout(() => {
          void this.router.navigate(['/reportes/historial']);
        }, 1500);
      } else {
        await this.guardarReporteOffline(nuevoReporte);
        this.isLoading = false;
        this.cdr.detectChanges();

        this.snackBar.open(
          'Reporte guardado localmente. Se sincronizara cuando tenga conexion.',
          'Cerrar',
          {
            duration: 4000,
            panelClass: ['warning-snackbar']
          }
        );

        setTimeout(() => {
          void this.router.navigate(['/reportes/historial']);
        }, 1500);
      }
    } catch {
      this.isLoading = false;
      this.cdr.detectChanges();
      this.manejarErrorEnvio(null, nuevoReporte);
    } finally {
      this.isLoading = false;
      this.cdr.detectChanges();
    }
  }

  private async subirEvidenciasSiAplica(reporteId?: string): Promise<void> {
    if (!reporteId || this.archivosSeleccionados.length === 0) {
      return;
    }

    let subidas = 0;
    for (const archivo of this.archivosSeleccionados) {
      try {
        await firstValueFrom(this.reporteService.subirEvidencia(reporteId, archivo));
        subidas += 1;
      } catch {
        // Continúa con el resto de evidencias para no bloquear el envío completo.
      }
    }

    if (subidas < this.archivosSeleccionados.length) {
      this.snackBar.open(
        `Se subieron ${subidas} de ${this.archivosSeleccionados.length} evidencias`,
        'Cerrar',
        { duration: 3500, panelClass: ['warning-snackbar'] }
      );
    }
  }

  private construirPayloadCrear(): { titulo: string; descripcion: string; areaId: string; tipoReporteId?: string; personasAfectadas?: number; tieneTestigos?: boolean } {
    return {
      titulo: this.formularioDetalles.get('titulo')?.value ?? '',
      descripcion: this.construirDescripcionParaApi(),
      areaId: this.formularioUbicacion.get('area')?.value ?? '',
      tipoReporteId: this.formularioCondicion.get('tipoReporte')?.value || undefined,
      personasAfectadas: Number(this.formularioDetalles.get('personasAfectadas')?.value ?? 1) || 1,
      tieneTestigos: !!this.formularioDetalles.get('tieneTestigo')?.value
    };
  }

  private construirDescripcionParaApi(): string {
    const descripcion = this.formularioCondicion.get('descripcion')?.value ?? '';
    const ubicacion = this.formularioUbicacion.get('ubicacion')?.value ?? '';
    const coordenadas = this.formularioUbicacion.get('coordenadas')?.value ?? '';
    const nivelRiesgo = this.formularioCondicion.get('nivelRiesgo')?.value ?? '';
    const observaciones = this.formularioDetalles.get('observaciones')?.value ?? '';

    const partes = [
      descripcion,
      `Ubicacion: ${ubicacion}`,
      `Nivel de riesgo: ${nivelRiesgo}`
    ];

    if (coordenadas) {
      partes.push(`Coordenadas GPS: ${coordenadas}`);
    }

    if (observaciones) {
      partes.push(`Observaciones: ${observaciones}`);
    }

    return partes.join('\n');
  }

  private construirReporte(): Partial<Reporte> {
    const currentUser = this.authService.getCurrentUser();

    return {
      id: 'TEMP_' + Date.now(),
      titulo: this.formularioDetalles.get('titulo')?.value,
      descripcion: this.formularioCondicion.get('descripcion')?.value,
      ubicacion: this.formularioUbicacion.get('ubicacion')?.value,
      area: this.areas.find(a => a.id === this.formularioUbicacion.get('area')?.value),
      condicion: this.condiciones.find(c => c.id === this.formularioCondicion.get('condicion')?.value),
      nivelRiesgo: this.formularioCondicion.get('nivelRiesgo')?.value,
      tipoReporte: this.tiposReporte.find(t => t.id === this.formularioCondicion.get('tipoReporte')?.value),
      estado: ReporteEstado.NUEVO,
      fechaReporte: new Date(),
      personasAfectadas: Number(this.formularioDetalles.get('personasAfectadas')?.value ?? 1) || 1,
      tieneTestigos: !!this.formularioDetalles.get('tieneTestigo')?.value,
      reportadoPor: currentUser || undefined,
      evidencias: [],
      observaciones: this.formularioDetalles.get('observaciones')?.value,
      estado_sincronizacion: 'PENDIENTE'
    };
  }

  private async guardarReporteOffline(reporte: Partial<Reporte>): Promise<void> {
    const reportePendiente = {
      id: reporte.id || 'TEMP_' + Date.now(),
      reporte,
      fechaCreacion: new Date(),
      intentosFallidos: 0
    };

    await this.offlineService.agregarReportePendiente(reportePendiente);
    await this.offlineService.eliminarFormularioDraft(this.draftId);
  }

  private manejarErrorEnvio(error: any, reporte: Partial<Reporte>): void {
    console.error('Error enviando reporte:', error);

    const status = error?.status ?? null;
    const message = error?.error?.message || error?.message || 'Intente de nuevo';

    if (status === 0 || status === null) {
      this.offlineService
        .agregarReportePendiente({
          id: reporte.id || 'TEMP_' + Date.now(),
          reporte,
          fechaCreacion: new Date(),
          intentosFallidos: 1
        })
        .then(() => {
          this.snackBar.open(
            'Error de conexion. Reporte guardado localmente y se sincronizara despues.',
            'Cerrar',
            { duration: 4000, panelClass: ['warning-snackbar'] }
          );
        });
    } else {
      this.snackBar.open('Error al enviar: ' + message, 'Cerrar', {
        duration: 5000,
        panelClass: ['error-snackbar']
      });
    }
  }

  private validarFormulario(): boolean {
    return (
      this.formularioUbicacion.valid &&
      this.formularioCondicion.valid &&
      this.formularioDetalles.valid
    );
  }

  cancelar(): void {
    if (confirm('Descartar reporte? Se perdera el borrador.')) {
      void this.offlineService.eliminarFormularioDraft(this.draftId);
      void this.router.navigate(['/dashboard']);
    }
  }

  agregarUbicacionGps(): void {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      this.snackBar.open('El navegador no soporta geolocalizacion', 'Cerrar', {
        duration: 3500,
        panelClass: ['warning-snackbar']
      });
      return;
    }

    this.isGettingGps = true;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude.toFixed(6);
        const lng = position.coords.longitude.toFixed(6);
        const coordenadas = `${lat}, ${lng}`;

        this.formularioUbicacion.patchValue({ coordenadas });
        this.guardarDraft();

        this.snackBar.open('Ubicacion GPS agregada correctamente', 'Cerrar', {
          duration: 2500,
          panelClass: ['success-snackbar']
        });

        this.isGettingGps = false;
        this.cdr.detectChanges();
      },
      (error) => {
        let mensaje = 'No se pudo obtener la ubicacion';

        if (error.code === error.PERMISSION_DENIED) {
          mensaje = 'Permiso de ubicacion denegado';
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          mensaje = 'Ubicacion no disponible';
        } else if (error.code === error.TIMEOUT) {
          mensaje = 'Tiempo de espera agotado al obtener ubicacion';
        }

        this.snackBar.open(mensaje, 'Cerrar', {
          duration: 3500,
          panelClass: ['warning-snackbar']
        });

        this.isGettingGps = false;
        this.cdr.detectChanges();
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0
      }
    );
  }
}
