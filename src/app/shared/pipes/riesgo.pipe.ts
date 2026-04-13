import { Pipe, PipeTransform } from '@angular/core';

/**
 * Pipe para formatear niveles de riesgo con sus colores correspondientes
 * Uso: {{ valor | riesgo }}
 */
@Pipe({
  name: 'riesgo',
  standalone: true
})
export class RiesgoPipe implements PipeTransform {
  transform(valor: string): { texto: string; color: string; cssClass: string } {
    const riesgos: {
      [key: string]: {
        texto: string;
        color: string;
        cssClass: string;
      };
    } = {
      'BAJO': { texto: 'Bajo', color: '#4CAF50', cssClass: 'risk-low' },
      'MEDIO': { texto: 'Medio', color: '#FF9800', cssClass: 'risk-medium' },
      'ALTO': { texto: 'Alto', color: '#F44336', cssClass: 'risk-high' },
      'CRÍTICO': { texto: 'Crítico', color: '#9C27B0', cssClass: 'risk-critical' }
    };

    return riesgos[valor] || { texto: valor, color: '#999', cssClass: 'risk-unknown' };
  }
}
