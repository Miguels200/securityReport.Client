import { Component, OnInit, Output, EventEmitter, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatBadgeModule } from '@angular/material/badge';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ReporteService } from '../../../core/services/reporte.service';

/**
 * Componente Header principal de la aplicación
 */
@Component({
  selector: 'app-header',
  standalone: true,
  imports: [
    CommonModule,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatBadgeModule,
    MatDividerModule,
    MatTooltipModule,
    RouterModule,
  ],
  template: `
    <mat-toolbar color="primary" class="header">
      <button mat-icon-button class="menu-toggle" (click)="toggleMenu.emit()">
        <mat-icon>menu</mat-icon>
      </button>

      <span class="app-title">Reporte de Seguridad</span>
      <span class="spacer"></span>

      <button mat-icon-button [matMenuTriggerFor]="menu">
        <mat-icon [matBadge]="reportesPendientes$ | async" matBadgeColor="warn">
          notifications
        </mat-icon>
      </button>

      <button
        mat-icon-button
        class="contrast-toggle"
        [class.active]="highContrastEnabled"
        (click)="toggleHighContrast.emit()"
        [matTooltip]="highContrastEnabled ? 'Desactivar alto contraste' : 'Activar alto contraste'"
        matTooltipPosition="below"
        aria-label="Alternar alto contraste">
        <mat-icon>{{ highContrastEnabled ? 'contrast' : 'contrast_circle' }}</mat-icon>
      </button>

      <mat-menu #menu="matMenu">
        <span mat-menu-item disabled
          >Reportes pendientes de sincronización</span
        >
        <mat-divider></mat-divider>
        <button mat-menu-item [disabled]="true">
          <span
            >{{ (reportesPendientes$ | async) || 0 }} reportes esperando
            envío</span
          >
        </button>
      </mat-menu>

      <button mat-icon-button [matMenuTriggerFor]="userMenu">
        <mat-icon>account_circle</mat-icon>
      </button>

      <mat-menu #userMenu="matMenu">
        <button mat-menu-item disabled>
          <strong>{{ (currentUser$ | async)?.nombre || 'Usuario' }}</strong>
        </button>
        <button mat-menu-item disabled>
          <small>{{ (currentUser$ | async)?.rol }}</small>
        </button>
        <mat-divider></mat-divider>
        <button mat-menu-item routerLink="/perfil">
          <mat-icon>person</mat-icon>
          <span>Mi Perfil</span>
        </button>
        <button mat-menu-item routerLink="/configuracion">
          <mat-icon>settings</mat-icon>
          <span>Configuración</span>
        </button>
        <mat-divider></mat-divider>
        <button mat-menu-item (click)="logout()">
          <mat-icon>logout</mat-icon>
          <span>Cerrar Sesión</span>
        </button>
      </mat-menu>
    </mat-toolbar>
  `,
  styles: [
    `
      /* MOBILE FIRST - Header responsive */
      .header {
        background: linear-gradient(95deg, #667eea 0%, #00632c 100%);
        color: white;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
        width: 100%;
        max-width: 100%;
        padding: 0 0.5rem; /* Móvil: padding reducido */
        display: flex;
        align-items: center;
        min-height: 56px; /* Móvil */
      }

      .spacer {
        flex: 1 1 auto;
      }

      .app-title {
        font-weight: 500;
        font-size: 1rem; /* Móvil: 16px */
        letter-spacing: 0.3px;
        margin-left: 0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .menu-toggle {
        margin-right: 0.5rem; /* Móvil */
      }

      .contrast-toggle {
        margin-left: 0.125rem;

        &.active {
          background: rgba(255, 255, 255, 0.18);
        }
      }

      mat-icon {
        touch-action: manipulation; /* Mejor para táctil */
      }

      button {
        min-width: 44px; /* Touch target mínimo */
        min-height: 44px;
      }

      /* Tablet y superior */
      @media (min-width: 600px) {
        .header {
          padding: 0 1rem;
          min-height: 64px;
        }

        .app-title {
          font-size: 1.125rem; /* 18px */
          letter-spacing: 0.5px;
        }

        .menu-toggle {
          margin-right: 1rem;
        }
      }

      /* Desktop */
      @media (min-width: 960px) {
        .header {
          padding: 0 1.5rem;
        }
      }
    `,
  ],
})
export class HeaderComponent implements OnInit {
  private authService = inject(AuthService);
  private reporteService = inject(ReporteService);

  @Output() toggleMenu = new EventEmitter<void>();
  @Output() toggleHighContrast = new EventEmitter<void>();
  @Input() highContrastEnabled = false;

  currentUser$ = this.authService.currentUser$;
  reportesPendientes$ = this.reporteService.reportesPendientes$;

  ngOnInit(): void {}

  logout(): void {
    this.authService.logout();
  }
}
