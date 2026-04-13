import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DashboardService } from '../../../core/services/dashboard.service';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { EstadísticaGráfico } from '../../../core/models';

/**
 * Componente Estadístico
 * Muestra gráficos: Tendencias, Estado de Reportes, Riesgo por Área
 */
@Component({
  selector: 'app-estadistico',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './estadistico.component.html',
  styleUrls: ['./estadistico.component.scss']
})
export class EstadisticoComponent implements OnInit, OnDestroy {
  private dashboardService = inject(DashboardService);
  private destroy$ = new Subject<void>();

  estadoData: EstadísticaGráfico[] = [];
  areaData: EstadísticaGráfico[] = [];
  isLoading = true;

  ngOnInit(): void {
    this.cargarGraficos();
  }

  cargarGraficos(): void {
    // Gráfico de Estado
    this.dashboardService.obtenerGráficoEstado()
      .pipe(takeUntil(this.destroy$))
      .subscribe(data => {
        this.estadoData = Array.isArray(data) ? data : [];
        this.actualizarLoading();
      });

    // Gráfico por Área
    this.dashboardService.obtenerGráficoÁrea()
      .pipe(takeUntil(this.destroy$))
      .subscribe(data => {
        this.areaData = Array.isArray(data) ? data : [];
        this.actualizarLoading();
      });
  }

  private actualizarLoading(): void {
    this.isLoading = this.estadoData.length === 0 || this.areaData.length === 0;
  }

  getEstadoColor(label: string): string {
    const normalized = label.toUpperCase();

    if (normalized.includes('RESUELT')) return '#81C784'; // Softer green
    if (normalized.includes('PEND')) return '#FFB74D'; // Softer orange
    if (normalized.includes('CRIT') || normalized.includes('RECHAZ')) return '#EF9A9A'; // Softer red
    if (normalized.includes('REV') || normalized.includes('ASIGN')) return '#64B5F6'; // Softer blue

    return '#9FA8DA'; // Softer purple
  }

  getAreaColor(index: number): string {
    const palette = ['#14b8a6', '#6366f1', '#f97316', '#ec4899', '#22c55e'];
    return palette[index % palette.length];
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
