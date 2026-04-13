import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DashboardRoutingModule } from './dashboard-routing.module';
import { DashboardComponent } from './dashboard.component';
import { IndicadoresComponent } from './pages/indicadores/indicadores.component';
import { EstadisticoComponent } from './pages/estadistico/estadistico.component';
import { PredictiviaComponent } from './pages/predictivo-ia/predictivo-ia.component';

// Angular Material
import { MatGridListModule } from '@angular/material/grid-list';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatChipsModule } from '@angular/material/chips';
import { MatButtonModule } from '@angular/material/button';
// import { NgChartsModule } from 'ng2-charts';

@NgModule({
  declarations: [
    DashboardComponent
  ],
  imports: [
    CommonModule,
    DashboardRoutingModule,
    IndicadoresComponent,
    EstadisticoComponent,
    PredictiviaComponent,
    MatGridListModule,
    MatCardModule,
    MatIconModule,
    MatProgressBarModule,
    MatChipsModule,
    MatButtonModule
    // NgChartsModule
  ]
})
export class DashboardModule { }
