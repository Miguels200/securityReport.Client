import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { MatSnackBar } from '@angular/material/snack-bar';

/**
 * Componente de Reset de Contraseña
 */
@Component({
  selector: 'app-reset-password',
  standalone: false,
  templateUrl: './reset-password.component.html',
  styleUrls: ['./reset-password.component.scss']
})
export class ResetPasswordComponent {
  resetForm!: FormGroup;
  step: 'request' | 'confirm' = 'request';
  isLoading = false;
  resetToken = '';

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router,
    private snackBar: MatSnackBar
  ) {
    this.createForm();
  }

  private createForm(): void {
    this.resetForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      newPassword: ['', [Validators.required]],
      confirmPassword: ['', Validators.required]
    });
  }

  onRequestReset(): void {
    if (this.resetForm.get('email')?.invalid) {
      return;
    }

    this.isLoading = true;
    const email = this.resetForm.get('email')?.value;

    this.authService.resetPassword(email).subscribe({
      next: () => {
        this.isLoading = false;
        this.step = 'confirm';
        this.snackBar.open('Verifique su correo para continuar', 'Cerrar', {
          duration: 3000
        });
      },
      error: (error) => {
        this.isLoading = false;
        this.snackBar.open('Error al solicitar reset: ' + error.message, 'Cerrar', {
          duration: 5000,
          panelClass: ['error-snackbar']
        });
      }
    });
  }

  onConfirmReset(): void {
    if (this.resetForm.get('newPassword')?.value !== this.resetForm.get('confirmPassword')?.value) {
      this.snackBar.open('Las contraseñas no coinciden', 'Cerrar', {
        duration: 3000,
        panelClass: ['error-snackbar']
      });
      return;
    }

    this.isLoading = true;
    const newPassword = this.resetForm.get('newPassword')?.value;

    this.authService.confirmResetPassword(this.resetToken, newPassword).subscribe({
      next: () => {
        this.isLoading = false;
        this.snackBar.open('Contraseña actualizada. Redirigiendo al login...', 'Cerrar', {
          duration: 2000,
          panelClass: ['success-snackbar']
        });
        setTimeout(() => this.router.navigate(['/auth/login']), 1500);
      },
      error: (error) => {
        this.isLoading = false;
        this.snackBar.open('Error: ' + error.message, 'Cerrar', {
          duration: 5000,
          panelClass: ['error-snackbar']
        });
      }
    });
  }

  backToLogin(): void {
    this.router.navigate(['/auth/login']);
  }
}
