import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatGridListModule } from '@angular/material/grid-list';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

/**
 * Componente de Indicadores KPI
 * Muestra métricas principales: Total, Pendientes, Resueltos, Críticos
 */
@Component({
  selector: 'app-indicadores',
  standalone: true,
  imports: [CommonModule, MatGridListModule, MatCardModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './indicadores.component.html',
  styleUrls: ['./indicadores.component.scss']
})
export class IndicadoresComponent {
  @Input() estadisticas: any;

  kpis = [
    { title: 'Total', icon: 'assessment', color: 'primary', field: 'totalReportes' },
    { title: 'Pendientes', icon: 'pending', color: 'warn', field: 'reportesPendientes' },
    { title: 'Resueltos', icon: 'check_circle', color: 'accent', field: 'reportesResueltos' },
    { title: 'Críticos', icon: 'warning', color: 'danger', field: 'reportesCriticos' }
  ];

  /**
   * Obtiene el valor de una métrica, retorna 0 si no existe
   */
  getValue(field: string): number {
    return this.estadisticas?.[field] ?? 0;
  }
}
