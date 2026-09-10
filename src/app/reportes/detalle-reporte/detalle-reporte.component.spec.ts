import { FormBuilder } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { of } from 'rxjs';
import { DetalleReporteComponent } from './detalle-reporte.component';
import { ReporteService } from '../../core/services';
import { OfflineService } from '../../core/offline/offline.service';
import { AuthService } from '../../core/services/auth.service';
import { PermissionService } from '../../core/services/permission.service';
import { AnalisisClasificacionIA, Reporte, ReporteEstado } from '../../core/models';

// Proyecto zoneless (sin zone.js instalado): se usan temporizadores reales cortos en vez de
// fakeAsync/tick, acelerando el polling solo para pruebas via analisisPollingIntervaloMs.
const POLLING_TEST_MS = 20;

describe('DetalleReporteComponent - Analisis IA', () => {
  let component: DetalleReporteComponent;
  let reporteServiceSpy: jasmine.SpyObj<ReporteService>;

  const reporteBase: Partial<Reporte> = {
    id: 'reporte-1',
    titulo: 'T',
    descripcion: 'D',
    estado: ReporteEstado.NUEVO,
    observaciones: '',
    analysisId: 'analysis-1'
  };

  function buildComponent(analisisRespuestas: AnalisisClasificacionIA[]) {
    reporteServiceSpy = jasmine.createSpyObj('ReporteService', ['obtenerPorId', 'obtenerAnalisis']);
    reporteServiceSpy.obtenerPorId.and.returnValue(of(reporteBase as Reporte));

    let callIndex = 0;
    reporteServiceSpy.obtenerAnalisis.and.callFake(() => {
      const respuesta = analisisRespuestas[Math.min(callIndex, analisisRespuestas.length - 1)];
      callIndex++;
      return of(respuesta);
    });

    const offlineServiceStub = {} as OfflineService;
    const authServiceStub = { getCurrentUser: () => ({ rol: 'OPERARIO' }) } as unknown as AuthService;
    const permissionServiceStub = {
      loadRolePermissionsFromApi: () => of({}),
      hasPermission: () => false
    } as unknown as PermissionService;
    const snackBarStub = { open: () => undefined } as unknown as MatSnackBar;
    const routeStub = { snapshot: { paramMap: { get: () => 'reporte-1' } } } as unknown as ActivatedRoute;
    const routerStub = { navigate: () => Promise.resolve(true) } as unknown as Router;

    component = new DetalleReporteComponent(
      routeStub,
      routerStub,
      new FormBuilder(),
      reporteServiceSpy,
      offlineServiceStub,
      authServiceStub,
      permissionServiceStub,
      snackBarStub,
      { detectChanges: () => undefined } as any
    );
    // Acceso a campo privado solo para acelerar el polling en pruebas.
    (component as any).analisisPollingIntervaloMs = POLLING_TEST_MS;
  }

  afterEach(() => {
    component.ngOnDestroy();
  });

  it('muestra el analisis en estado Pending mientras el backend sigue procesando', (done) => {
    buildComponent([
      { analysisId: 'analysis-1', reporteId: 'reporte-1', status: 'Pending', tipoRiesgo: null, nivelRiesgo: null, prioridad: null, justificacion: null, recomendaciones: [], origen: null, startedAt: null, completedAt: null, createdAt: 'x', mensajeError: null }
    ]);

    component.ngOnInit();

    setTimeout(() => {
      expect(component.analisisIA?.status).toBe('Pending');
      done();
    }, 0);
  });

  it('detiene el polling y muestra el resultado al llegar a Completed', (done) => {
    buildComponent([
      { analysisId: 'analysis-1', reporteId: 'reporte-1', status: 'Processing', tipoRiesgo: null, nivelRiesgo: null, prioridad: null, justificacion: null, recomendaciones: [], origen: null, startedAt: null, completedAt: null, createdAt: 'x', mensajeError: null },
      { analysisId: 'analysis-1', reporteId: 'reporte-1', status: 'Completed', tipoRiesgo: 'FISICO', nivelRiesgo: 'ALTO', prioridad: 'ALTA', justificacion: 'motivo', recomendaciones: ['accion'], origen: 'AZURE_OPENAI', startedAt: 'x', completedAt: 'y', createdAt: 'x', mensajeError: null }
    ]);

    component.ngOnInit();

    setTimeout(() => {
      expect(component.analisisIA?.status).toBe('Completed');
      expect(component.analisisIA?.tipoRiesgo).toBe('FISICO');

      const llamadasTrasCompletado = reporteServiceSpy.obtenerAnalisis.calls.count();
      setTimeout(() => {
        expect(reporteServiceSpy.obtenerAnalisis.calls.count()).toBe(llamadasTrasCompletado);
        done();
      }, POLLING_TEST_MS * 6);
    }, POLLING_TEST_MS * 3);
  });

  it('muestra un mensaje generico y detiene el polling cuando el analisis falla', (done) => {
    buildComponent([
      { analysisId: 'analysis-1', reporteId: 'reporte-1', status: 'Failed', tipoRiesgo: null, nivelRiesgo: null, prioridad: null, justificacion: null, recomendaciones: [], origen: 'ERROR', startedAt: 'x', completedAt: 'y', createdAt: 'x', mensajeError: 'No fue posible completar el análisis del reporte. Intente nuevamente o contacte al responsable del sistema.' }
    ]);

    component.ngOnInit();

    // Se espera a que la primera consulta inmediata Y el primer tick del polling se resuelvan
    // (ambos disparan su propia llamada); recien despues se toma la base para verificar que
    // no haya mas llamadas nuevas.
    setTimeout(() => {
      expect(component.analisisIA?.status).toBe('Failed');
      expect(component.analisisIA?.mensajeError).toContain('No fue posible completar');

      const llamadas = reporteServiceSpy.obtenerAnalisis.calls.count();
      setTimeout(() => {
        expect(reporteServiceSpy.obtenerAnalisis.calls.count()).toBe(llamadas);
        done();
      }, POLLING_TEST_MS * 6);
    }, POLLING_TEST_MS * 3);
  });

  it('cancela el polling al destruir el componente', (done) => {
    buildComponent([
      { analysisId: 'analysis-1', reporteId: 'reporte-1', status: 'Pending', tipoRiesgo: null, nivelRiesgo: null, prioridad: null, justificacion: null, recomendaciones: [], origen: null, startedAt: null, completedAt: null, createdAt: 'x', mensajeError: null }
    ]);

    component.ngOnInit();

    setTimeout(() => {
      const llamadasAntesDeDestruir = reporteServiceSpy.obtenerAnalisis.calls.count();
      component.ngOnDestroy();

      setTimeout(() => {
        expect(reporteServiceSpy.obtenerAnalisis.calls.count()).toBe(llamadasAntesDeDestruir);
        done();
      }, POLLING_TEST_MS * 6);
    }, 0);
  });
});

