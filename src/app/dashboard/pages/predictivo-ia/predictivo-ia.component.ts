import { Component, Input, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { DashboardService } from '../../../core/services/dashboard.service';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

/**
 * Componente Predictivo IA
 * Muestra alertas y predicciones basadas en IA
 */
@Component({
  selector: 'app-predictivo-ia',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatIconModule,
    MatChipsModule,
    MatButtonModule,
    MatProgressBarModule
  ],
  templateUrl: './predictivo-ia.component.html',
  styleUrls: ['./predictivo-ia.component.scss']
})
export class PredictiviaComponent implements OnInit, OnDestroy {
  @Input() alertas: any[] = [];
  private dashboardService = inject(DashboardService);
  private destroy$ = new Subject<void>();

  filtroTipo: 'todos' | 'predicción' | 'recomendación' | 'estadística' = 'todos';
  mostrarSoloCriticas = false;
  alertasFiltr: any[] = [];

  ngOnInit(): void {
    if (!this.alertas || this.alertas.length === 0) {
      this.dashboardService.obtenerAlertasIA()
        .pipe(takeUntil(this.destroy$))
        .subscribe(data => {
          this.alertas = data;
          this.aplicarFiltros();
        });
    } else {
      this.aplicarFiltros();
    }
  }

  aplicarFiltros(): void {
    this.alertasFiltr = this.alertas.filter(alerta => {
      const cumpleTipo = this.filtroTipo === 'todos' ||
        alerta.tipo?.toLowerCase().includes(this.filtroTipo);
      const cumpleCritica = !this.mostrarSoloCriticas || alerta.esCritico;
      return cumpleTipo && cumpleCritica;
    });
  }

  setFiltroTipo(tipo: string): void {
    this.filtroTipo = tipo as any;
    this.aplicarFiltros();
  }

  toggleCriticas(): void {
    this.mostrarSoloCriticas = !this.mostrarSoloCriticas;
    this.aplicarFiltros();
  }

  marcarComoVisto(alerta: any): void {
    alerta.visto = !alerta.visto;
    this.dashboardService.marcarAlertaComoVista(alerta.id).subscribe();
  }

  getTipoColor(tipo: string): string {
    const colors: { [key: string]: string } = {
      'ALERTA_PREDICCIÓN': '#ef4444',
      'RECOMENDACIÓN': '#3b82f6',
      'ESTADÍSTICA': '#8b5cf6'
    };
    return colors[tipo] || '#667eea';
  }

  getTipoLabel(tipo: string): string {
    const labels: { [key: string]: string } = {
      'ALERTA_PREDICCIÓN': '🚨 Alerta',
      'RECOMENDACIÓN': '💡 Sugerencia',
      'ESTADÍSTICA': '📊 Estadística'
    };
    return labels[tipo] || tipo;
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
