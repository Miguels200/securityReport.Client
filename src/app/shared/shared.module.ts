import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

// Pipes
import { RiesgoPipe } from './pipes/riesgo.pipe';
import { EstadoReportePipe } from './pipes/estado-reporte.pipe';

// Directives
import { DebounceClickDirective } from './directives/debounce-click.directive';
import { AutoFocusDirective } from './directives/auto-focus.directive';

// Componentes
import { HeaderComponent } from './components/header/header.component';
import { NetworkStatusComponent } from './components/network-status/network-status.component';

@NgModule({
  imports: [
    CommonModule,
    RiesgoPipe,
    EstadoReportePipe,
    DebounceClickDirective,
    AutoFocusDirective,
    HeaderComponent,
    NetworkStatusComponent
  ],
  exports: [
    RiesgoPipe,
    EstadoReportePipe,
    DebounceClickDirective,
    AutoFocusDirective,
    HeaderComponent,
    NetworkStatusComponent
  ]
})
export class SharedModule { }
