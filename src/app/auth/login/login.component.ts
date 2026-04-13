import { ChangeDetectorRef, Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { finalize } from 'rxjs/operators';

/**
 * Componente de Login
 * Optimizado para dispositivos móviles
 * - Formulario simple y rápido
 * - Validación en tiempo real
 * - Manejo de errores amigable
 */
@Component({
  selector: 'app-login',
  standalone: false,
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss'],
})
export class LoginComponent implements OnInit {
  private platformId = inject(PLATFORM_ID);
  private isBrowser = isPlatformBrowser(this.platformId);

  loginForm!: FormGroup;
  isLoading = false;
  showPassword = false;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router,
    private snackBar: MatSnackBar,
    private cdr: ChangeDetectorRef,
  ) {
    this.createForm();
  }

  ngOnInit(): void {
    // Si ya está autenticado, redirigir al dashboard
    if (this.authService.isAuthenticated()) {
      this.router.navigate(['/dashboard']);
    }

    // No se necesita cargar email en el nuevo diseño
  }

  /**
   * Crear formulario reactivo
   */
  private createForm(): void {
    this.loginForm = new FormGroup({
      email: new FormControl('', [Validators.required, Validators.email]),
      password: new FormControl('', [Validators.required]),
    });
  }

  /**
   * Enviar formulario de login
   */
  onLogin(): void {
    if (this.isLoading) {
      return;
    }

    if (this.loginForm.invalid) {
      this.snackBar.open(
        'Completa correctamente el formulario',
        'Cerrar',
        {
          duration: 3000,
          panelClass: ['error-snackbar'],
        },
      );
      return;
    }

    this.isLoading = true;

    const credentials = {
      email: this.loginForm.get('email')?.value,
      password: this.loginForm.get('password')?.value,
    };

    this.authService
      .login(credentials)
      .pipe(
        finalize(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        }),
      )
      .subscribe({
      next: (response) => {

        this.snackBar.open('Bienvenido. Redirigiendo...', 'Cerrar', {
          duration: 2000,
          panelClass: ['success-snackbar'],
        });

        // Redirigir al dashboard o URL anterior
        setTimeout(() => {
          this.router.navigate(['/dashboard']);
        }, 1000);
      },
      error: (error) => {
        console.error('Login error:', error);

        this.snackBar.open(
          error.message || 'Error de inicio de sesión. Verifica tus credenciales.',
          'Cerrar',
          {
            duration: 5000,
            panelClass: ['error-snackbar'],
          },
        );
      },
    });
  }

  /**
   * Navegar a reset de contraseña
   */
  navigateToReset(): void {
    this.router.navigate(['/auth/reset-password']);
  }

  /**
   * Toggle visibilidad de contraseña
   */
  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  /**
   * Validar campo y mostrar error
   */
  hasError(fieldName: string, errorType: string): boolean {
    const field = this.loginForm.get(fieldName);
    return !!(
      field &&
      field.hasError(errorType) &&
      (field.dirty || field.touched)
    );
  }
}
