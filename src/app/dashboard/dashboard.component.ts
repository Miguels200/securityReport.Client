import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DashboardService } from '../core/services/dashboard.service';
import { ReporteService } from '../core/services/reporte.service';
import { IndicadoresComponent } from './pages/indicadores/indicadores.component';
import { EstadisticoComponent } from './pages/estadistico/estadistico.component';
import { PredictiviaComponent } from './pages/predictivo-ia/predictivo-ia.component';
import { Subject } from 'rxjs';
import { map, takeUntil } from 'rxjs/operators';

/**
 * Dashboard Principal - Componente contenedor
 * Muestra indicadores clave, gráficos estadísticos y alertas de IA
 */
@Component({
  selector: 'app-dashboard',
  standalone: false,
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent implements OnInit, OnDestroy {
  private dashboardService = inject(DashboardService);
  private reporteService = inject(ReporteService);
  private destroy$ = new Subject<void>();

  estadisticas$ = this.dashboardService.obtenerEstadísticas();
  alertas$ = this.dashboardService.obtenerAlertasIA();
  reportesRecientes$ = this.reporteService.obtener().pipe(
    takeUntil(this.destroy$),
    map(response => response.data?.reportes ?? []),
    map((reportes: any[]) => reportes.map((r: any) => ({
      ...r,
      area: {
        ...(r?.area ?? {}),
        nombre: r?.area?.nombre ?? r?.Area ?? r?.area ?? 'Sin área'
      },
      estado: r?.estado ?? r?.Estado ?? 'Sin estado'
    }))),
    map(reportes => reportes.slice(0, 5))
  );

  ngOnInit(): void {
    // Cargar datos del dashboard
    this.estadisticas$
      .pipe(takeUntil(this.destroy$))
      .subscribe(stats => {
        console.log('Dashboard stats loaded:', stats);
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
