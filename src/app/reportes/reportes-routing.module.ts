import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { CrearReporteComponent } from './crear-reporte/crear-reporte.component';
import { HistorialReportesComponent } from './historial-reportes/historial-reportes.component';
import { DetalleReporteComponent } from './detalle-reporte/detalle-reporte.component';
import { AuthGuard } from '../core/guards/auth.guard';

const routes: Routes = [
  {
    path: '',
    redirectTo: 'historial',
    pathMatch: 'full'
  },
  {
    path: 'crear',
    component: CrearReporteComponent,
    canActivate: [AuthGuard],
    data: { title: 'Crear Nuevo Reporte', permission: 'crear_reporte' }
  },
  {
    path: 'historial',
    component: HistorialReportesComponent,
    canActivate: [AuthGuard],
    data: { title: 'Historial de Reportes' }
  },
  {
    path: ':id',
    component: DetalleReporteComponent,
    canActivate: [AuthGuard],
    data: { title: 'Detalle del Reporte' }
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ReportesRoutingModule { }
