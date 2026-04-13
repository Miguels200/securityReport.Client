import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

/**
 * Componente de Configuración del Sistema
 */
@Component({
  selector: 'app-configuracion',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSlideToggleModule,
    MatButtonModule,
    MatIconModule,
    MatSelectModule,
    MatSnackBarModule
  ],
  templateUrl: './configuracion.component.html',
  styleUrls: ['./configuracion.component.scss']
})
export class ConfiguracionComponent implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private snackBar = inject(MatSnackBar);
  private destroy$ = new Subject<void>();

  configForm: FormGroup = this.fb.group({
    nombreSistema: ['Security Report', Validators.required],
    emailNotificaciones: ['admin@company.com', [Validators.required, Validators.email]],
    intervaloSincronizacion: [300, Validators.required],
    enableNotificaciones: [true],
    enableOfflineMode: [true],
    maxUploadSize: [5, Validators.required],
    tiempoSesion: [3600, Validators.required]
  });

  ngOnInit(): void {
    this.configForm = this.fb.group({
      nombreSistema: ['Security Report', Validators.required],
      emailNotificaciones: ['admin@company.com', [Validators.required, Validators.email]],
      intervaloSincronizacion: [300, Validators.required],
      enableNotificaciones: [true],
      enableOfflineMode: [true],
      maxUploadSize: [5, Validators.required],
      tiempoSesion: [3600, Validators.required]
    });
  }

  guardarConfiguracion(): void {
    if (this.configForm.valid) {
      // TODO: Guardar configuración en el servidor
      this.snackBar.open('Configuración guardada correctamente', 'Cerrar', {
        duration: 3000,
        horizontalPosition: 'end',
        verticalPosition: 'top'
      });
    }
  }

  resetearConfiguracion(): void {
    if (confirm('¿Estás seguro de que deseas resetear la configuración a valores por defecto?')) {
      this.configForm.reset();
      this.snackBar.open('Configuración reseteada', 'Cerrar', {
        duration: 3000
      });
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
