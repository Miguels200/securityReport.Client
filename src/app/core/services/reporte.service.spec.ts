import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { ReporteService } from './reporte.service';
import { AnalisisClasificacionIA } from '../models';
import { environment } from '../../../environments/environment';

describe('ReporteService - obtenerAnalisis', () => {
  let service: ReporteService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ReporteService, provideZonelessChangeDetection()]
    });
    service = TestBed.inject(ReporteService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe consultar GET /analisis/{id} y devolver el resultado', () => {
    const analysisId = 'abc-123';
    const mockResponse: AnalisisClasificacionIA = {
      analysisId,
      reporteId: 'rep-1',
      status: 'Completed',
      tipoRiesgo: 'FISICO',
      nivelRiesgo: 'ALTO',
      prioridad: 'ALTA',
      justificacion: 'motivo',
      recomendaciones: ['accion 1'],
      origen: 'AZURE_OPENAI',
      startedAt: '2026-01-01T00:00:00Z',
      completedAt: '2026-01-01T00:05:00Z',
      createdAt: '2026-01-01T00:00:00Z',
      mensajeError: null
    };

    service.obtenerAnalisis(analysisId).subscribe(result => {
      expect(result).toEqual(mockResponse);
    });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/analisis/${analysisId}`);
    expect(req.request.method).toBe('GET');
    req.flush(mockResponse);
  });

  it('debe propagar el error cuando la consulta falla', () => {
    const analysisId = 'no-existe';

    service.obtenerAnalisis(analysisId).subscribe({
      next: () => fail('no deberia emitir un valor'),
      error: (err) => expect(err.status).toBe(404)
    });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/analisis/${analysisId}`);
    req.flush('not found', { status: 404, statusText: 'Not Found' });
  });
});
