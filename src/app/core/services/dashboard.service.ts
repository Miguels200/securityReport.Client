import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, BehaviorSubject, of, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { Reportstats, AnálisisIA, EstadísticaGráfico } from '../models';
import { environment } from '../../../environments/environment';

/**
 * Servicio para obtener datos del dashboard
 */
@Injectable({
  providedIn: 'root'
})
export class DashboardService {
  private summaryApiUrl = `${environment.apiBaseUrl}/reportssummary`;
  private reportesApiUrl = `${environment.apiBaseUrl}/reportes`;

  private statsSubject = new BehaviorSubject<Reportstats | null>(null);
  public stats$ = this.statsSubject.asObservable();

  private alertasIASubject = new BehaviorSubject<AnálisisIA[]>([]);
  public alertasIA$ = this.alertasIASubject.asObservable();

  constructor(private http: HttpClient) {
    this.cargarDatos();
  }

  /**
   * Cargar datos del dashboard
   */
  cargarDatos(): void {
    this.obtenerEstadísticas().subscribe(stats => {
      this.statsSubject.next(stats);
    });

    this.obtenerAlertasIA().subscribe(alertas => {
      this.alertasIASubject.next(alertas);
    });
  }

  /**
   * Obtener estadísticas de reportes
   * Retorna valores por defecto (0) si hay error
   */
  obtenerEstadísticas(): Observable<Reportstats> {
    return this.http.get<any[]>(`${this.reportesApiUrl}`).pipe(
      map(reportes => {
        if (!Array.isArray(reportes)) {
          return {
            totalReportes: 0,
            reportesPendientes: 0,
            reportesResueltos: 0,
            reportesCriticos: 0,
            trendWeek: 0
          } as Reportstats;
        }

        const totalReportes = reportes.length;
        const reportesPendientes = reportes.filter(r => {
          const estado = this.obtenerNombreEstado(r).toLowerCase();
          return estado.includes('abierto') || estado.includes('progreso') || estado.includes('revisi');
        }).length;
        const reportesResueltos = reportes.filter(r => {
          const estado = this.obtenerNombreEstado(r).toLowerCase();
          return estado.includes('cerrado') || estado.includes('resuelto');
        }).length;

        return {
          totalReportes,
          reportesPendientes,
          reportesResueltos,
          reportesCriticos: 0,
          trendWeek: 0
        } as Reportstats;
      }),
      catchError(error => {
        console.error('Error cargando estadísticas:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Obtener alertas y análisis de IA
   * Retorna array vacío si hay error
   */
  obtenerAlertasIA(): Observable<AnálisisIA[]> {
    return this.http.get<any>(`${this.summaryApiUrl}/predictivo`).pipe(
      map(response => {
        if (Array.isArray(response)) {
          return response as AnálisisIA[];
        }
        return [];
      }),
      catchError(error => {
        // 403 = sin permiso (Operario); retornar vacío sin propagar error
        if (error?.status === 403 || error?.status === 401) {
          return of([]);
        }
        console.error('Error cargando alertas IA:', error);
        return of([]);
      })
    );
  }

  /**
   * Obtener datos para gráfico de reportes por estado
   */
  obtenerGráficoEstado(): Observable<EstadísticaGráfico[]> {
    return this.http.get<any[]>(`${this.reportesApiUrl}`).pipe(
      map(items => {
        if (!Array.isArray(items) || items.length === 0) {
          return [];
        }

        const grouped = new Map<string, number>();
        items.forEach(item => {
          const estado = this.obtenerNombreEstado(item);
          grouped.set(estado, (grouped.get(estado) ?? 0) + 1);
        });

        return Array.from(grouped.entries()).map(([label, valor]) => ({ label, valor }));
      }),
      catchError(error => {
        // 403 = sin permiso (Operario); retornar vacío sin propagar error
        if (error?.status === 403 || error?.status === 401) {
          return of([]);
        }
        console.error('Error cargando gráfico estado:', error);
        return of([]);
      })
    );
  }

  /**
   * Obtener datos para gráfico de tendencia temporal
   */
  obtenerGráficoTendencia(periodo: 'semana' | 'mes' | 'trimestre'): Observable<EstadísticaGráfico[]> {
    const days = periodo === 'semana' ? 7 : periodo === 'mes' ? 30 : 90;
    const fromDate = new Date(Date.now() - days * 86_400_000);

    return this.http.get<any[]>(`${this.reportesApiUrl}`).pipe(
      map(items => {
        if (!Array.isArray(items) || items.length === 0) {
          return [];
        }

        const grouped = new Map<string, number>();
        items
          .filter(item => new Date(item.fechaReporte ?? item.createdAt ?? Date.now()) >= fromDate)
          .forEach(item => {
            const d = new Date(item.fechaReporte ?? item.createdAt ?? Date.now());
            const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
            grouped.set(key, (grouped.get(key) ?? 0) + 1);
          });

        return Array.from(grouped.entries())
          .sort((a, b) => a[0].localeCompare(b[0]))
          .slice(-10)
          .map(([label, valor]) => ({ label, valor }));
      }),
      catchError(error => {
        console.error('Error cargando gráfico tendencia:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Obtener reportes por área
   */
  obtenerGráficoÁrea(): Observable<EstadísticaGráfico[]> {
    return this.http.get<any[]>(`${this.reportesApiUrl}`).pipe(
      map(items => {
        if (!Array.isArray(items) || items.length === 0) {
          return [];
        }

        const grouped = new Map<string, number>();
        items.forEach(item => {
          const area = this.obtenerNombreArea(item);
          grouped.set(area, (grouped.get(area) ?? 0) + 1);
        });

        return Array.from(grouped.entries()).map(([label, valor]) => ({ label, valor }));
      }),
      catchError(error => {
        console.error('Error cargando gráfico área:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Obtener reportes por nivel de riesgo
   */
  obtenerGráficoRiesgo(): Observable<EstadísticaGráfico[]> {
    return this.http.get<any[]>(`${this.summaryApiUrl}/repetitivas`).pipe(
      map(items => {
        if (!Array.isArray(items) || items.length === 0) {
          return [];
        }

        const grouped = new Map<string, number>();
        items.forEach(item => {
          const nivel = item?.nivelRiesgo ?? 'Sin nivel';
          const ocurrencias = Number(item?.ocurrencias ?? 1);
          grouped.set(nivel, (grouped.get(nivel) ?? 0) + ocurrencias);
        });

        return Array.from(grouped.entries()).map(([label, valor]) => ({ label, valor }));
      }),
      catchError(error => {
        console.error('Error cargando gráfico riesgo:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Marcar alerta como vista
   */
  marcarAlertaComoVista(alertaId: string): Observable<any> {
    return throwError(() => new Error(`No existe endpoint para marcar alerta como vista (alertaId=${alertaId})`));
  }

  private obtenerNombreEstado(item: any): string {
    const estadoRaw =
      item?.estadoReporte?.nombre ??
      item?.estado?.nombre ??
      item?.estado ??
      item?.Estado ??
      item?.estadoNombre;

    const estado = (estadoRaw ?? '').toString().trim();
    if (!estado) return 'Sin estado';

    const estadoNormalizado = estado.toLowerCase();
    if (estadoNormalizado === 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' || estadoNormalizado === 'aaaaaaaa') return 'Abierto';
    if (estadoNormalizado === 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb' || estadoNormalizado === 'bbbbbbbb') return 'En progreso';
    if (estadoNormalizado === 'cccccccc-cccc-cccc-cccc-cccccccccccc' || estadoNormalizado === 'cccccccc') return 'Cerrado';

    return estado;
  }

  private obtenerNombreArea(item: any): string {
    const areaRaw =
      item?.area?.nombre ??
      item?.Area ??
      item?.area ??
      item?.areaNombre;

    const area = (areaRaw ?? '').toString().trim();
    return area || 'Sin área';
  }
}
