import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { BehaviorSubject, Observable, from } from 'rxjs';
import { openDB, IDBPDatabase } from 'idb';
import { ReportePendienteSincronización } from '../models';

/**
 * Servicio para gestionar almacenamiento offline y sincronización
 * Utiliza IndexedDB para persistencia de datos
 */
@Injectable({
  providedIn: 'root'
})
export class OfflineService {
  private platformId = inject(PLATFORM_ID);
  private isBrowser = isPlatformBrowser(this.platformId);

  private db: IDBPDatabase | null = null;
  private readonly dbName = 'SecurityReportDB';
  private readonly dbVersion = 1;

  private reportesPendientesSubject = new BehaviorSubject<ReportePendienteSincronización[]>([]);
  public reportesPendientes$ = this.reportesPendientesSubject.asObservable();

  private formulariosDraftsSubject = new BehaviorSubject<Map<string, any>>(new Map());
  public formularioDrafts$ = this.formulariosDraftsSubject.asObservable();

  constructor() {
    if (this.isBrowser) {
      this.initDb();
    }
  }

  /**
   * Inicializar base de datos IndexedDB
   */
  private async initDb(): Promise<void> {
    try {
      this.db = await openDB(this.dbName, this.dbVersion, {
        upgrade(db) {
          // Tabla para reportes pendientes de sincronización
          if (!db.objectStoreNames.contains('reportesPendientes')) {
            db.createObjectStore('reportesPendientes', { keyPath: 'id' });
          }

          // Tabla para borradores de formularios
          if (!db.objectStoreNames.contains('formularioDrafts')) {
            db.createObjectStore('formularioDrafts', { keyPath: 'id' });
          }

          // Tabla para caché de reportes consultados
          if (!db.objectStoreNames.contains('reportesCache')) {
            const store = db.createObjectStore('reportesCache', { keyPath: 'id' });
            store.createIndex('fecha', 'fecha');
          }

          // Tabla para sincronización de queue
          if (!db.objectStoreNames.contains('syncQueue')) {
            db.createObjectStore('syncQueue', { keyPath: 'id', autoIncrement: true });
          }
        }
      });

      await this.cargarReportesPendientes();
    } catch (error) {
      console.error('Error inicializando IndexedDB:', error);
    }
  }

  /**
   * Guardar reporte pendiente de sincronización
   */
  async agregarReportePendiente(reporte: ReportePendienteSincronización): Promise<void> {
    if (!this.db) return;

    try {
      const tx = this.db.transaction('reportesPendientes', 'readwrite');
      await tx.store.add(reporte);
      await tx.done;

      await this.cargarReportesPendientes();
    } catch (error) {
      console.error('Error guardando reporte pendiente:', error);
    }
  }

  /**
   * Cargar todos los reportes pendientes
   */
  private async cargarReportesPendientes(): Promise<void> {
    if (!this.db) return;

    try {
      const tx = this.db.transaction('reportesPendientes', 'readonly');
      const reportes = await tx.store.getAll();
      this.reportesPendientesSubject.next(reportes);
    } catch (error) {
      console.error('Error cargando reportes pendientes:', error);
    }
  }

  /**
   * Eliminar reporte pendiente (después de sincronizar)
   */
  async eliminarReportePendiente(id: string): Promise<void> {
    if (!this.db) return;

    try {
      const tx = this.db.transaction('reportesPendientes', 'readwrite');
      await tx.store.delete(id);
      await tx.done;

      await this.cargarReportesPendientes();
    } catch (error) {
      console.error('Error eliminando reporte pendiente:', error);
    }
  }

  /**
   * Eliminar todos los reportes pendientes de sincronización
   */
  async eliminarTodosLosReportesPendientes(): Promise<void> {
    if (!this.db) return;

    try {
      const tx = this.db.transaction('reportesPendientes', 'readwrite');
      await tx.store.clear();
      await tx.done;

      await this.cargarReportesPendientes();
    } catch (error) {
      console.error('Error eliminando todos los reportes pendientes:', error);
    }
  }

  /**
   * Guardar borrador de formulario
   */
  async guardarFormularioDraft(id: string, datos: any): Promise<void> {
    if (!this.db) return;

    try {
      const tx = this.db.transaction('formularioDrafts', 'readwrite');
      await tx.store.put({ id, datos, fechaGuardado: new Date() });
      await tx.done;

      // Actualizar BehaviorSubject local
      const drafts = new Map(this.formulariosDraftsSubject.value);
      drafts.set(id, datos);
      this.formulariosDraftsSubject.next(drafts);
    } catch (error) {
      console.error('Error guardando draft:', error);
    }
  }

  /**
   * Cargar borrador de formulario
   */
  async cargarFormularioDraft(id: string): Promise<any> {
    if (!this.db) return null;

    try {
      const tx = this.db.transaction('formularioDrafts', 'readonly');
      return await tx.store.get(id);
    } catch (error) {
      console.error('Error cargando draft:', error);
      return null;
    }
  }

  /**
   * Eliminar borrador
   */
  async eliminarFormularioDraft(id: string): Promise<void> {
    if (!this.db) return;

    try {
      const tx = this.db.transaction('formularioDrafts', 'readwrite');
      await tx.store.delete(id);
      await tx.done;

      const drafts = new Map(this.formulariosDraftsSubject.value);
      drafts.delete(id);
      this.formulariosDraftsSubject.next(drafts);
    } catch (error) {
      console.error('Error eliminando draft:', error);
    }
  }

  /**
   * Guardar reporte en caché
   */
  async cachearReporte(reporte: any): Promise<void> {
    if (!this.db) return;

    try {
      const tx = this.db.transaction('reportesCache', 'readwrite');
      await tx.store.put({ ...reporte, fecha: new Date() });
      await tx.done;
    } catch (error) {
      console.error('Error cacheando reporte:', error);
    }
  }

  /**
   * Obtener reporte del caché
   */
  async obtenerReporteDelCache(id: string): Promise<any> {
    if (!this.db) return null;

    try {
      const tx = this.db.transaction('reportesCache', 'readonly');
      return await tx.store.get(id);
    } catch (error) {
      console.error('Error obteniendo reporte del caché:', error);
      return null;
    }
  }

  /**
   * Agregar acción a cola de sincronización
   */
  async agregarAcciónSyncQueue(acción: {
    tipo: 'CREAR' | 'ACTUALIZAR' | 'ELIMINAR';
    recurso: string;
    datos: any;
  }): Promise<void> {
    if (!this.db) return;

    try {
      const tx = this.db.transaction('syncQueue', 'readwrite');
      await tx.store.add({
        ...acción,
        fechaCreación: new Date(),
        intentos: 0
      });
      await tx.done;
    } catch (error) {
      console.error('Error agregando acción a sync queue:', error);
    }
  }

  /**
   * Obtener acciones pendientes de sincronización
   */
  async obtenerAccionePendientes(): Promise<any[]> {
    if (!this.db) return [];

    try {
      const tx = this.db.transaction('syncQueue', 'readonly');
      return await tx.store.getAll();
    } catch (error) {
      console.error('Error obteniendo acciones pendientes:', error);
      return [];
    }
  }

  /**
   * Eliminar acción de sincronización después de procesar
   */
  async eliminarAcciónSync(id: number): Promise<void> {
    if (!this.db) return;

    try {
      const tx = this.db.transaction('syncQueue', 'readwrite');
      await tx.store.delete(id);
      await tx.done;
    } catch (error) {
      console.error('Error eliminando acción de sync:', error);
    }
  }

  /**
   * Limpiar toda la base de datos (logout)
   */
  async limpiarDb(): Promise<void> {
    if (!this.db) return;

    try {
      const tx = this.db.transaction(
        ['reportesPendientes', 'formularioDrafts', 'reportesCache', 'syncQueue'],
        'readwrite'
      );
      await tx.objectStore('reportesPendientes').clear();
      await tx.objectStore('formularioDrafts').clear();
      await tx.objectStore('reportesCache').clear();
      await tx.objectStore('syncQueue').clear();
      await tx.done;

      this.reportesPendientesSubject.next([]);
      this.formulariosDraftsSubject.next(new Map());
    } catch (error) {
      console.error('Error limpiando BD:', error);
    }
  }

  /**
   * Obtener información de almacenamiento disponible
   */
  async getStorageInfo(): Promise<any> {
    if (this.isBrowser && 'storage' in navigator && 'estimate' in navigator.storage) {
      return await navigator.storage.estimate();
    }
    return null;
  }
}
