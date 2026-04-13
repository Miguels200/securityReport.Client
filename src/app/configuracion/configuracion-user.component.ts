import { ChangeDetectorRef, Component, OnInit, OnDestroy, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { AuthService } from '../core/services/auth.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';

/**
 * Componente de Configuración del Usuario
 * Gestión del perfil personal
 */
@Component({
  selector: 'app-configuracion-user',
  standalone: false,
  templateUrl: './configuracion-user.component.html',
  styleUrls: ['./configuracion-user.component.scss']
})
export class ConfiguracionUserComponent implements OnInit, OnDestroy {
  private authService = inject(AuthService);
  private fb = inject(FormBuilder);
  private snackBar = inject(MatSnackBar);
  private cdr = inject(ChangeDetectorRef);
  private destroy$ = new Subject<void>();

  profileForm: FormGroup = this.fb.group({
    nombre: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    telefono: [''],
    departamento: ['']
  });
  passwordForm: FormGroup = this.fb.group({
    currentPassword: ['', [Validators.required]],
    newPassword: ['', [Validators.required]],
    confirmPassword: ['', [Validators.required]]
  });

  showChangePassword = false;
  isChangingPassword = false;
  currentUser$ = this.authService.currentUser$;

  ngOnInit(): void {
    this.profileForm = this.fb.group({
      nombre: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      telefono: [''],
      departamento: ['']
    });

    this.passwordForm = this.fb.group({
      currentPassword: ['', [Validators.required]],
      newPassword: ['', [Validators.required]],
      confirmPassword: ['', [Validators.required]]
    });

    // Cargar datos del usuario actual
    this.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => {
        if (user) {
          this.profileForm.patchValue({
            nombre: user.nombre,
            email: user.email,
            telefono: user.telefono || '',
            departamento: user.departamento || ''
          });
        }
      });
  }

  guardarPerfil(): void {
    if (this.profileForm.valid) {
      // TODO: Llamar a servicio para actualizar perfil
      this.snackBar.open('Perfil actualizado correctamente', 'Cerrar', {
        duration: 3000
      });
    }
  }

  cambiarPassword(): void {
    this.showChangePassword = !this.showChangePassword;
    if (!this.showChangePassword) {
      this.passwordForm.reset();
    }
  }

  guardarNuevaPassword(): void {
    if (this.passwordForm.invalid || this.isChangingPassword) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    const currentPassword = this.passwordForm.get('currentPassword')?.value;
    const newPassword = this.passwordForm.get('newPassword')?.value;
    const confirmPassword = this.passwordForm.get('confirmPassword')?.value;

    if (newPassword !== confirmPassword) {
      this.snackBar.open('La confirmación de contraseña no coincide', 'Cerrar', {
        duration: 3000
      });
      return;
    }

    this.isChangingPassword = true;

    this.authService.changePassword(currentPassword, newPassword)
      .pipe(finalize(() => {
        this.isChangingPassword = false;
        this.cdr.detectChanges();
      }))
      .subscribe({
        next: () => {
          this.snackBar.open('Contraseña actualizada correctamente', 'Cerrar', {
            duration: 3000
          });
          this.passwordForm.reset();
          this.showChangePassword = false;
        },
        error: () => {
          this.snackBar.open('No se pudo cambiar la contraseña. Verifica tu clave actual.', 'Cerrar', {
            duration: 4000
          });
        }
      });
  }

  cancelarCambioPassword(): void {
    this.passwordForm.reset();
    this.showChangePassword = false;
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
