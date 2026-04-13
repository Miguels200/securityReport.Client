import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { BehaviorSubject, Observable, fromEvent, interval, merge, of } from 'rxjs';
import { map, startWith, debounceTime, distinctUntilChanged } from 'rxjs/operators';

/**
 * Servicio para detectar y monitorear el estado de la conexión de red
 * Proporciona indicadores visuales y triggers para sincronización
 */
@Injectable({
  providedIn: 'root'
})
export class NetworkService {
  private platformId = inject(PLATFORM_ID);
  private isBrowser = isPlatformBrowser(this.platformId);

  private isOnlineSubject = new BehaviorSubject<boolean>(this.isBrowser ? navigator.onLine : true);
  public isOnline$ = this.isOnlineSubject.asObservable();

  private connectionQualitySubject = new BehaviorSubject<'excellent' | 'good' | 'poor' | 'offline'>('good');
  public connectionQuality$ = this.connectionQualitySubject.asObservable();

  private lastOnlineTimeSubject = new BehaviorSubject<Date>(new Date());
  public lastOnlineTime$ = this.lastOnlineTimeSubject.asObservable();

  constructor() {
    if (this.isBrowser) {
      this.initNetworkMonitoring();
    }
  }

  /**
   * Inicializar monitoreo de red
   */
  private initNetworkMonitoring(): void {
    // Detectar cambios de conexión
    merge(
      fromEvent(window, 'online').pipe(map(() => true)),
      fromEvent(window, 'offline').pipe(map(() => false))
    ).pipe(
      debounceTime(500),
      distinctUntilChanged()
    ).subscribe(isOnline => {
      this.isOnlineSubject.next(isOnline);

      if (isOnline) {
        this.lastOnlineTimeSubject.next(new Date());
        this.checkConnectionQuality();
      } else {
        this.connectionQualitySubject.next('offline');
      }
    });

    // Monitoreo periódico con ping
    interval(30000).subscribe(() => {
      if (this.isBrowser && navigator.onLine) {
        this.checkConnectionQuality();
      }
    });
  }

  /**
   * Verificar la calidad de la conexión mediante ping a un endpoint
   */
  private checkConnectionQuality(): void {
    if (!this.isBrowser) return;

    const startTime = performance.now();

    fetch('https://www.google.com/favicon.ico', { mode: 'no-cors' })
      .then(() => {
        const latency = performance.now() - startTime;
        const quality = latency < 100 ? 'excellent' : latency < 300 ? 'good' : 'poor';
        this.connectionQualitySubject.next(quality);
      })
      .catch(() => {
        this.isOnlineSubject.next(false);
        this.connectionQualitySubject.next('offline');
      });
  }

  /**
   * Obtener estado actual de conexión
   */
  isOnlineNow(): boolean {
    return this.isOnlineSubject.value;
  }

  /**
   * Obtener calidad de conexión actual
   */
  getConnectionQuality(): 'excellent' | 'good' | 'poor' | 'offline' {
    return this.connectionQualitySubject.value;
  }

  /**
   * Obtener tiempo de última conexión exitosa
   */
  getLastOnlineTime(): Date {
    return this.lastOnlineTimeSubject.value;
  }

  /**
   * Esperar a que la conexión se recupere
   */
  waitForOnline(): Observable<boolean> {
    return this.isOnline$.pipe(
      filter((online: boolean) => online),
      take(1),
      map(() => true)
    );
  }
}

// Necesarios para usar filter y take
import { filter, take } from 'rxjs/operators';
