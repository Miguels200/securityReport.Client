import { Pipe, PipeTransform } from '@angular/core';

/**
 * Pipe para formatear estados de reportes
 * Uso: {{ estado | estadoReporte }}
 */
@Pipe({
  name: 'estadoReporte',
  standalone: true
})
export class EstadoReportePipe implements PipeTransform {
  private stateLabels: { [key: string]: string } = {
    'NUEVO': 'Nuevo',
    'EN_REVISION': 'En Revisión',
    'ASIGNADO': 'Asignado',
    'EN_PROCESO': 'En Proceso',
    'RESUELTO': 'Resuelto',
    'CERRADO': 'Cerrado',
    'RECHAZADO': 'Rechazado'
  };

  transform(valor: string): string {
    return this.stateLabels[valor] || valor;
  }
}
