import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, BehaviorSubject, throwError } from 'rxjs';
import { tap, catchError, map } from 'rxjs/operators';
import { Reporte, ReporteEstado, ApiResponse, Area, TipoReporte, PlanAccionIA, AnalisisClasificacionIA } from '../models';
import { environment } from '../../../environments/environment';

/**
 * Servicio para gestionar reportes de condiciones inseguras
 */
@Injectable({
  providedIn: 'root'
})
export class ReporteService {
  private apiUrl = `${environment.apiBaseUrl}/reportes`;

  private reportesSubject = new BehaviorSubject<Reporte[]>([]);
  public reportes$ = this.reportesSubject.asObservable();

  private reportesPendientesSubject = new BehaviorSubject<number>(0);
  public reportesPendientes$ = this.reportesPendientesSubject.asObservable();

  constructor(private http: HttpClient) {}

  /**
   * Crear un nuevo reporte
   */
  crear(reporte: Partial<Reporte> | { titulo: string; descripcion: string; areaId: string; tipoReporteId?: string; personasAfectadas?: number; tieneTestigos?: boolean }): Observable<Reporte> {
    return this.http.post<Reporte>(`${this.apiUrl}`, reporte).pipe(
      tap(nuevoReporte => {
        const reportes = this.reportesSubject.value;
        this.reportesSubject.next([nuevoReporte, ...reportes]);
      }),
      catchError(error => {
        console.error('Error al crear reporte:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Consultar el resultado de un analisis de clasificacion de riesgo por IA.
   */
  obtenerAnalisis(analysisId: string): Observable<AnalisisClasificacionIA> {
    return this.http.get<AnalisisClasificacionIA>(`${environment.apiBaseUrl}/analisis/${analysisId}`).pipe(
      catchError(error => {
        console.error('Error al consultar el analisis IA:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Generar plan de acción con IA para un reporte
   */
  generarPlanAccion(reporteId: string): Observable<PlanAccionIA> {
    return this.http.post<PlanAccionIA>(`${this.apiUrl}/${reporteId}/plan-accion`, {}).pipe(
      map((raw: any) => ({
        acciones:           raw.acciones ?? raw.Acciones ?? [],
        recursos: {
          economicos: raw.recursos?.economicos ?? raw.Recursos?.Economicos ?? '',
          tiempo:     raw.recursos?.tiempo ?? raw.Recursos?.Tiempo ?? '',
          personal:   raw.recursos?.personal ?? raw.Recursos?.Personal ?? ''
        },
        responsable:        raw.responsable ?? raw.Responsable ?? '',
        tiempoEjecucion: {
          tipo:           raw.tiempoEjecucion?.tipo ?? raw.TiempoEjecucion?.Tipo ?? 'CORTO_PLAZO',
          descripcion:    raw.tiempoEjecucion?.descripcion ?? raw.TiempoEjecucion?.Descripcion ?? '',
          diasEstimados:  raw.tiempoEjecucion?.diasEstimados ?? raw.TiempoEjecucion?.DiasEstimados ?? 7
        },
        normativaAplicable: raw.normativaAplicable ?? raw.NormativaAplicable ?? [],
        disclaimer:         raw.disclaimer ?? raw.Disclaimer ?? '',
        generadoConIA:      raw.generadoConIA ?? raw.GeneradoConIA ?? false,
        origen:             raw.origen ?? raw.Origen ?? undefined
      } as PlanAccionIA)),
      catchError(error => {
        console.error('Error al generar plan de acción:', error);
        return throwError(() => error);
      })
    );
  }

  guardarPlanAccion(reporteId: string, planAccion: PlanAccionIA): Observable<PlanAccionIA> {
    return this.http.patch<PlanAccionIA>(`${this.apiUrl}/${reporteId}/plan-accion`, { planAccion }).pipe(
      map((raw: any) => ({
        acciones: raw.acciones ?? raw.Acciones ?? [],
        recursos: {
          economicos: raw.recursos?.economicos ?? raw.Recursos?.Economicos ?? '',
          tiempo: raw.recursos?.tiempo ?? raw.Recursos?.Tiempo ?? '',
          personal: raw.recursos?.personal ?? raw.Recursos?.Personal ?? ''
        },
        responsable: raw.responsable ?? raw.Responsable ?? '',
        tiempoEjecucion: {
          tipo: raw.tiempoEjecucion?.tipo ?? raw.TiempoEjecucion?.Tipo ?? 'CORTO_PLAZO',
          descripcion: raw.tiempoEjecucion?.descripcion ?? raw.TiempoEjecucion?.Descripcion ?? '',
          diasEstimados: raw.tiempoEjecucion?.diasEstimados ?? raw.TiempoEjecucion?.DiasEstimados ?? 7
        },
        normativaAplicable: raw.normativaAplicable ?? raw.NormativaAplicable ?? [],
        disclaimer: raw.disclaimer ?? raw.Disclaimer ?? '',
        generadoConIA: raw.generadoConIA ?? raw.GeneradoConIA ?? false,
        origen: raw.origen ?? raw.Origen ?? undefined
      } as PlanAccionIA)),
      catchError(error => {
        console.error('Error al guardar plan de acción:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Obtener catálogo de tipos de reporte
   */
  obtenerTiposReporte(): Observable<TipoReporte[]> {
    return this.http.get<any[]>(`${this.apiUrl}/tipos`).pipe(
      map(list => list.map(t => ({
        id: t.id ?? t.Id ?? '',
        nombre: t.nombre ?? t.Nombre ?? '',
        descripcion: t.descripcion ?? t.Descripcion ?? ''
      } as TipoReporte))),
      catchError(error => {
        console.error('Error al obtener tipos de reporte:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Obtener catálogo de áreas
   */
  obtenerAreas(): Observable<Area[]> {
    return this.http.get<Area[]>(`${environment.apiBaseUrl}/areas`).pipe(
      catchError(error => {
        console.error('Error al obtener áreas:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Obtener todos los reportes del usuario actual / equipo
   */
  obtener(filtros?: {
    estado?: ReporteEstado;
    fechaInicio?: Date;
    fechaFin?: Date;
    area?: string;
    page?: number;
    limit?: number;
  }): Observable<ApiResponse<{ reportes: Reporte[]; total: number }>> {
    let params = new HttpParams();

    if (filtros) {
      if (filtros.estado) params = params.set('estado', filtros.estado);
      if (filtros.fechaInicio) params = params.set('fechaInicio', filtros.fechaInicio.toISOString());
      if (filtros.fechaFin) params = params.set('fechaFin', filtros.fechaFin.toISOString());
      if (filtros.area) params = params.set('area', filtros.area);
      if (filtros.page) params = params.set('page', filtros.page.toString());
      if (filtros.limit) params = params.set('limit', filtros.limit.toString());
    }

    return this.http.get<ApiResponse<{ reportes: Reporte[]; total: number }>>(
      `${this.apiUrl}`,
      { params }
    ).pipe(
      map((response: any) => {
        if (Array.isArray(response)) {
          const reportes = response.map((r: any) => this.normalizarReporteLista(r));
          return {
            success: true,
            data: {
              reportes,
              total: reportes.length
            }
          } as ApiResponse<{ reportes: Reporte[]; total: number }>;
        }

        if (Array.isArray(response?.data?.reportes)) {
          const reportes = response.data.reportes.map((r: any) => this.normalizarReporteLista(r));
          return {
            ...response,
            data: {
              ...response.data,
              reportes,
              total: response?.data?.total ?? reportes.length
            }
          } as ApiResponse<{ reportes: Reporte[]; total: number }>;
        }

        return response;
      }),
      tap(response => {
        if (response.data?.reportes) {
          this.reportesSubject.next(response.data.reportes);
        }
      }),
      catchError(error => {
        console.error('Error al obtener reportes:', error);
        return throwError(() => error);
      })
    );
  }

  private normalizarReporteLista(raw: any): Reporte {
    const areaNombre = typeof raw?.area === 'string'
      ? raw.area
      : (raw?.area?.nombre ?? raw?.areaNombre ?? raw?.Area ?? 'N/A');

    const estado = this.normalizarEstado(raw?.estado ?? raw?.Estado ?? raw?.estadoOriginal ?? 'NUEVO');
    const nivelRiesgo = this.normalizarRiesgo(raw?.nivelRiesgo ?? raw?.NivelRiesgo ?? 'MEDIO');

    return {
      id: raw?.id ?? '',
      titulo: raw?.titulo ?? 'Sin título',
      descripcion: raw?.descripcion ?? '',
      ubicacion: raw?.ubicacion ?? raw?.Ubicacion ?? this.extraerUbicacionDesdeDescripcion(raw?.descripcion),
      area: {
        id: raw?.area?.id ?? raw?.areaId ?? '',
        nombre: areaNombre,
        descripcion: raw?.area?.descripcion
      },
      condicion: {
        id: '',
        nombre: 'Sin condición registrada',
        descripcion: 'Sin condición registrada',
        nivelRiesgo
      },
      nivelRiesgo,
      tipoReporte: raw?.tipoReporte ? {
        id: raw.tipoReporte.id ?? raw.tipoReporte.Id ?? '',
        nombre: raw.tipoReporte.nombre ?? raw.tipoReporte.Nombre ?? ''
      } : undefined,
      estado,
      fechaReporte: this.parseFecha(raw?.fechaReporte),
      personasAfectadas: Number(raw?.personasAfectadas ?? raw?.PersonasAfectadas ?? 1) || 1,
      tieneTestigos: !!(raw?.tieneTestigos ?? raw?.TieneTestigos),
      tienePlanAccion: !!(raw?.tienePlanAccion ?? raw?.TienePlanAccion),
      reportadoPor: {
        id: raw?.reportadoPor?.id ?? raw?.reportadoPorId ?? raw?.ReportadoPorId ?? '',
        nombre: typeof raw?.reportadoPor === 'string'
          ? raw.reportadoPor
          : (raw?.reportadoPor?.nombre ?? raw?.reportadoPorNombre ?? raw?.ReportadoPorNombre ?? 'Anónimo'),
        email: raw?.reportadoPor?.email ?? raw?.reportadoPorEmail ?? raw?.ReportadoPorEmail ?? '',
        telefono: '',
        departamento: '',
        rol: 'OPERARIO' as any,
        activo: true
      },
      asignadoA: raw?.asignadoA,
      evidencias: [],
      observaciones: raw?.observaciones ?? ''
    };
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

  private normalizarRiesgo(riesgoRaw: any): 'BAJO' | 'MEDIO' | 'ALTO' | 'CRÍTICO' {
    const riesgo = (riesgoRaw ?? '').toString().trim().toUpperCase();

    if (riesgo.includes('CRIT')) return 'CRÍTICO';
    if (riesgo.includes('ALTO')) return 'ALTO';
    if (riesgo.includes('BAJO')) return 'BAJO';
    if (riesgo.includes('MEDIO')) return 'MEDIO';

    return 'MEDIO';
  }

  private parseFecha(value: any): Date {
    if (!value) {
      return new Date();
    }

    if (value instanceof Date) {
      return value;
    }

    const text = value.toString();
    const isoWithoutTimezone = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(text);

    if (isoWithoutTimezone) {
      return new Date(`${text}Z`);
    }

    return new Date(text);
  }

  private normalizarUrlArchivo(value: any): string | undefined {
    if (!value) {
      return undefined;
    }

    const raw = value.toString().trim();
    if (!raw) {
      return undefined;
    }

    if (/^https?:\/\//i.test(raw) || raw.startsWith('data:') || raw.startsWith('blob:')) {
      return raw;
    }

    try {
      return new URL(raw, environment.apiBaseUrl).toString();
    } catch {
      return raw;
    }
  }

  /**
   * Obtener reporte por ID
   */
  obtenerPorId(id: string): Observable<Reporte> {
    return this.http.get<any>(`${this.apiUrl}/${id}`).pipe(
      map((raw) => this.normalizarDetalleReporte(raw)),
      catchError(error => {
        console.error('Error al obtener reporte:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Normalizar respuesta de detalle para soportar distintos formatos del API
   */
  private normalizarDetalleReporte(raw: any): Reporte {
    const areaNombre = typeof raw?.area === 'string'
      ? raw.area
      : (raw?.area?.nombre ?? 'N/A');

    const reportadoPorNombre = typeof raw?.reportadoPor === 'string'
      ? raw.reportadoPor
      : (raw?.reportadoPor?.nombre ?? 'Anónimo');

    const condicionNombre = raw?.condicion?.nombre
      ?? raw?.condicion?.descripcion
      ?? 'Sin condición registrada';

    const evidencias = Array.isArray(raw?.evidencias)
      ? raw.evidencias.map((e: any) => {
          const nombre = e?.nombre ?? e?.fileName ?? e?.archivoNombre ?? 'Archivo';
          const url = this.normalizarUrlArchivo(e?.url ?? e?.blobUrl ?? e?.archivoUrl ?? e?.fileUrl);
          const tipoCrudo = (e?.tipo ?? e?.tipoArchivo ?? '').toString().toUpperCase();
          const tipo: 'IMAGEN' | 'DOCUMENTO' = tipoCrudo.includes('IMAGEN')
            || tipoCrudo.startsWith('IMAGE/')
            || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(nombre)
            ? 'IMAGEN'
            : 'DOCUMENTO';

          return {
            id: e?.id,
            tipo,
            nombre,
            url,
            data: e?.data,
            fechaCarga: e?.fechaCarga ? new Date(e.fechaCarga) : new Date(),
            tamaño: e?.tamaño ?? e?.size
          };
        })
      : [];

    const planAccionNormalizado = this.normalizarPlanAccion(raw?.planAccion ?? raw?.PlanAccion);

    return {
      id: raw?.id ?? '',
      titulo: raw?.titulo ?? 'Sin título',
      descripcion: raw?.descripcion ?? '',
      ubicacion: raw?.ubicacion ?? raw?.Ubicacion ?? this.extraerUbicacionDesdeDescripcion(raw?.descripcion),
      area: {
        id: raw?.area?.id ?? raw?.areaId ?? '',
        nombre: areaNombre,
        descripcion: raw?.area?.descripcion
      },
      condicion: {
        id: raw?.condicion?.id ?? '',
        nombre: condicionNombre,
        descripcion: raw?.condicion?.descripcion ?? condicionNombre,
        nivelRiesgo: (raw?.nivelRiesgo ?? 'MEDIO') as 'BAJO' | 'MEDIO' | 'ALTO' | 'CRÍTICO'
      },
      nivelRiesgo: (raw?.nivelRiesgo ?? 'MEDIO') as 'BAJO' | 'MEDIO' | 'ALTO' | 'CRÍTICO',
      tipoReporte: raw?.tipoReporte ? {
        id: raw.tipoReporte.id ?? raw.tipoReporte.Id ?? '',
        nombre: raw.tipoReporte.nombre ?? raw.tipoReporte.Nombre ?? ''
      } : undefined,
      estado: (raw?.estado ?? 'NUEVO') as ReporteEstado,
      fechaReporte: this.parseFecha(raw?.fechaReporte),
      personasAfectadas: Number(raw?.personasAfectadas ?? raw?.PersonasAfectadas ?? 1) || 1,
      tieneTestigos: !!(raw?.tieneTestigos ?? raw?.TieneTestigos),
      tienePlanAccion: !!(raw?.tienePlanAccion ?? raw?.TienePlanAccion ?? planAccionNormalizado),
      planAccion: planAccionNormalizado,
      reportadoPor: {
        id: raw?.reportadoPor?.id ?? raw?.reportadoPorId ?? '',
        nombre: reportadoPorNombre,
        email: raw?.reportadoPor?.email ?? '',
        telefono: raw?.reportadoPor?.telefono ?? '',
        departamento: raw?.reportadoPor?.departamento ?? '',
        rol: (raw?.reportadoPor?.rol ?? 'OPERARIO') as any,
        activo: raw?.reportadoPor?.activo ?? true
      },
      asignadoA: raw?.asignadoA,
      evidencias,
      observaciones: raw?.observaciones ?? '',
      analysisId: raw?.analysisId ?? undefined
    };
  }

  private normalizarPlanAccion(value: any): PlanAccionIA | undefined {
    if (!value) {
      return undefined;
    }

    let source: any = value;
    for (let i = 0; i < 2 && typeof source === 'string'; i++) {
      try {
        source = JSON.parse(source);
      } catch {
        break;
      }
    }

    if (!source || typeof source !== 'object') {
      return undefined;
    }

    return {
      acciones: source.acciones ?? source.Acciones ?? [],
      recursos: {
        economicos: source.recursos?.economicos ?? source.Recursos?.Economicos ?? '',
        tiempo: source.recursos?.tiempo ?? source.Recursos?.Tiempo ?? '',
        personal: source.recursos?.personal ?? source.Recursos?.Personal ?? ''
      },
      responsable: source.responsable ?? source.Responsable ?? '',
      tiempoEjecucion: {
        tipo: source.tiempoEjecucion?.tipo ?? source.TiempoEjecucion?.Tipo ?? 'CORTO_PLAZO',
        descripcion: source.tiempoEjecucion?.descripcion ?? source.TiempoEjecucion?.Descripcion ?? '',
        diasEstimados: source.tiempoEjecucion?.diasEstimados ?? source.TiempoEjecucion?.DiasEstimados ?? 7
      },
      normativaAplicable: source.normativaAplicable ?? source.NormativaAplicable ?? [],
      disclaimer: source.disclaimer ?? source.Disclaimer ?? '',
      generadoConIA: !!(source.generadoConIA ?? source.GeneradoConIA),
      origen: source.origen ?? source.Origen ?? undefined
    };
  }

  private extraerUbicacionDesdeDescripcion(descripcionRaw: any): string {
    const descripcion = (descripcionRaw ?? '').toString();
    if (!descripcion.trim()) {
      return 'No especificada';
    }

    const lineas = descripcion.split(/\r?\n/).map((linea: string) => linea.trim());
    const ubicacionLinea = lineas.find((linea: string) =>
      /^ubicacion\s*:/i.test(linea) || /^ubicación\s*:/i.test(linea)
    );

    if (!ubicacionLinea) {
      return 'No especificada';
    }

    const partes = ubicacionLinea.split(':');
    const valor = partes.slice(1).join(':').trim();
    return valor || 'No especificada';
  }

  /**
   * Actualizar un reporte
   */
  actualizar(id: string, datos: Partial<Reporte>): Observable<Reporte> {
    return this.http.put<Reporte>(`${this.apiUrl}/${id}`, datos).pipe(
      tap(reporteActualizado => {
        const reportes = this.reportesSubject.value;
        const index = reportes.findIndex(r => r.id === id);
        if (index !== -1) {
          reportes[index] = reporteActualizado;
          this.reportesSubject.next([...reportes]);
        }
      }),
      catchError(error => {
        console.error('Error al actualizar reporte:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Cambiar estado del reporte
   */
  cambiarEstado(id: string, nuevoEstado: ReporteEstado): Observable<Reporte> {
    return this.http.patch<any>(`${this.apiUrl}/${id}/estado`, { estadoNombre: nuevoEstado }).pipe(
      map(res => ({ estado: res.estado } as any)),
      catchError(error => {
        console.error('Error al cambiar estado:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Agregar observaciones o acciones correctivas
   */
  agregarObservaciones(id: string, observaciones: string): Observable<Reporte> {
    return this.http.patch<any>(`${this.apiUrl}/${id}/observaciones`, { observaciones }).pipe(
      map(res => ({ observaciones: res?.observaciones ?? observaciones } as any)),
      catchError(error => {
        console.error('Error al guardar observaciones:', error);
        return throwError(() => error);
      })
    );
  }

  eliminar(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`).pipe(
      tap(() => {
        const reportes = this.reportesSubject.value.filter(r => r.id !== id);
        this.reportesSubject.next(reportes);
      }),
      catchError(error => {
        console.error('Error al eliminar reporte:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Subir evidencia a un reporte
   */
  subirEvidencia(reporteId: string, archivo: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', archivo);

    return this.http.post(
      `${this.apiUrl}/${reporteId}/evidencia`,
      formData
    ).pipe(
      catchError(error => {
        console.error('Error al subir evidencia:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Obtener estadísticas de reportes
   */
  obtenerEstadísticas(): Observable<any> {
    return this.http.get<Reporte[]>(`${this.apiUrl}`).pipe(
      map(reportes => {
        const items = Array.isArray(reportes) ? reportes : [];
        const totalReportes = items.length;
        const reportesPendientes = items.filter(r => {
          const estado = (r as any)?.estadoReporte?.nombre?.toString().toLowerCase() ?? '';
          return estado.includes('abierto') || estado.includes('progreso');
        }).length;
        const reportesResueltos = items.filter(r => {
          const estado = (r as any)?.estadoReporte?.nombre?.toString().toLowerCase() ?? '';
          return estado.includes('cerrado') || estado.includes('resuelto');
        }).length;

        return {
          totalReportes,
          reportesPendientes,
          reportesResueltos,
          reportesCriticos: 0
        };
      }),
      catchError(error => {
        console.error('Error al obtener estadísticas:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Actualizar contador de reportes pendientes
   */
  actualizarReportesPendientes(cantidad: number): void {
    this.reportesPendientesSubject.next(cantidad);
  }

  /**
   * Obtener el contador observador
   */
  getReportesPendientesObserver(): BehaviorSubject<number> {
    return this.reportesPendientesSubject;
  }

  /**
   * Limpiar cache local
   */
  limpiarCache(): void {
    this.reportesSubject.next([]);
  }
}
