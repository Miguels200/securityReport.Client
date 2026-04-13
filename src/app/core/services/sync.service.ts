import { Injectable, inject } from '@angular/core';
import { NetworkService } from './network.service';
import { OfflineService } from '../offline/offline.service';
import { ReporteService } from './reporte.service';
import {
  BehaviorSubject,
  interval,
  Subscription,
  Observable,
  from,
} from 'rxjs';
import { filter, switchMap } from 'rxjs/operators';

/**
 * Servicio para gestionar sincronización automática de datos offline
 */
@Injectable({
  providedIn: 'root',
})
export class SyncService {
  private networkService = inject(NetworkService);
  private offlineService = inject(OfflineService);
  private reporteService = inject(ReporteService);

  private syncInProgressSubject = new BehaviorSubject<boolean>(false);
  public syncInProgress$ = this.syncInProgressSubject.asObservable();

  private lastSyncTimeSubject = new BehaviorSubject<Date | null>(null);
  public lastSyncTime$ = this.lastSyncTimeSubject.asObservable();

  private syncErrorsSubject = new BehaviorSubject<string[]>([]);
  public syncErrors$ = this.syncErrorsSubject.asObservable();

  private syncSubscription: Subscription | null = null;

  constructor() {
    this.initAutoSync();
  }

  /**
   * Inicializar sincronización automática
   */
  private initAutoSync(): void {
    // Sincronizar cuando se recupera la conexión
    this.networkService.isOnline$
      .pipe(
        filter((isOnline) => isOnline),
        switchMap(() => this.sincronizar()),
      )
      .subscribe({
        next: () => {
          console.log('Sincronización completada');
        },
        error: (error) => {
          console.error('Error en sincronización:', error);
        },
      });

    // Sincronización periódica cada 5 minutos si está online
    this.syncSubscription = interval(300000).subscribe(() => {
      if (this.networkService.isOnlineNow()) {
        this.sincronizar().subscribe();
      }
    });
  }

  /**
   * Sincronizar todos los datos pendientes
   */
  sincronizar(): Observable<void> {
    return from(this.sincronizarAsync());
  }

  /**
   * Método interno de sincronización
   */
  private async sincronizarAsync(): Promise<void> {
    if (this.syncInProgressSubject.value) {
      return; // Evitar sincronizaciones concurrentes
    }

    this.syncInProgressSubject.next(true);
    const errors: string[] = [];

    try {
      // Sincronizar reportes pendientes
      const reportesPendientes =
        await this.offlineService.reportesPendientes$.toPromise();

      if (reportesPendientes && reportesPendientes.length > 0) {
        for (const reportePendiente of reportesPendientes) {
          try {
            const reporte: any = reportePendiente.reporte;

            if (reporte.id.startsWith('TEMP_')) {
              // Es un reporte nuevo, crear en servidor
              await this.reporteService.crear({
                titulo: reporte.titulo,
                descripcion: reporte.descripcion,
                areaId: reporte.area?.id,
                tipoReporteId: reporte.tipoReporte?.id,
                personasAfectadas: reporte.personasAfectadas,
                tieneTestigos: reporte.tieneTestigos
              }).toPromise();
            } else {
              // Es una actualización, actualizar en servidor
              await this.reporteService
                .actualizar(reporte.id, reporte)
                .toPromise();
            }

            // Eliminar de reportes pendientes
            await this.offlineService.eliminarReportePendiente(
              reportePendiente.id,
            );
          } catch (error) {
            errors.push(`Error sincronizando reporte ${reportePendiente.id}`);

            // Incrementar intentos fallidos
            reportePendiente.intentosFallidos++;
            reportePendiente.ultimoError = (error as Error).message;

            if (reportePendiente.intentosFallidos < 3) {
              await this.offlineService.agregarReportePendiente(
                reportePendiente,
              );
            }
          }
        }
      }

      // Sincronizar acciones de la queue
      const accionesSync = await this.offlineService.obtenerAccionePendientes();
      for (const accion of accionesSync) {
        try {
          // Procesar según tipo de acción
          await this.procesarAcciónSync(accion);
          await this.offlineService.eliminarAcciónSync(accion.id);
        } catch (error) {
          errors.push(`Error procesando acción ${accion.id}`);
        }
      }

      this.lastSyncTimeSubject.next(new Date());

      if (errors.length > 0) {
        this.syncErrorsSubject.next(errors);
      } else {
        this.syncErrorsSubject.next([]);
      }
    } catch (error) {
      console.error('Error general en sincronización:', error);
      this.syncErrorsSubject.next([
        ...errors,
        'Error general de sincronización',
      ]);
    } finally {
      this.syncInProgressSubject.next(false);
    }
  }

  /**
   * Procesar acción de sincronización según su tipo
   */
  private async procesarAcciónSync(accion: any): Promise<void> {
    switch (accion.tipo) {
      case 'CREAR':
        await this.reporteService.crear(accion.datos).toPromise();
        break;
      case 'ACTUALIZAR':
        await this.reporteService
          .actualizar(accion.datos.id, accion.datos)
          .toPromise();
        break;
      case 'ELIMINAR':
        // Manejar eliminación si es necesaria
        break;
      default:
        throw new Error(`Tipo de acción desconocida: ${accion.tipo}`);
    }
  }

  /**
   * Sincronizar manualmente bajo demanda
   */
  async sincronizarAhora(): Promise<void> {
    if (this.networkService.isOnlineNow()) {
      await this.sincronizar();
    } else {
      throw new Error(
        'Sin conexión. La sincronización se realizará cuando se recupere la conexión.',
      );
    }
  }

  /**
   * Obtener estado actual de sincronización
   */
  getStatus(): {
    inProgress: boolean;
    lastSyncTime: Date | null;
    errors: string[];
  } {
    return {
      inProgress: this.syncInProgressSubject.value,
      lastSyncTime: this.lastSyncTimeSubject.value,
      errors: this.syncErrorsSubject.value,
    };
  }

  /**
   * Limpiar errores de sincronización
   */
  clearErrors(): void {
    this.syncErrorsSubject.next([]);
  }

  /**
   * Detener sincronización automática
   */
  ngOnDestroy(): void {
    if (this.syncSubscription) {
      this.syncSubscription.unsubscribe();
    }
  }
}
