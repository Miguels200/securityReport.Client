import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { NetworkService } from '../../../core/services/network.service';

/**
 * Indicador visual del estado de conexión de red
 */
@Component({
  selector: 'app-network-status',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule,
    MatTooltipModule,
    MatProgressBarModule
  ],
  template: `
    <div class="network-status" [ngClass]="getStatusClass()">
      <!-- Indicador Online/Offline -->
      <mat-icon class="status-icon" [matTooltip]="getStatusMessage()">
        {{ getStatusIcon() }}
      </mat-icon>

      <!-- Barra de progreso durante sincronización -->
      <div class="progress-container" *ngIf="syncInProgress">
        <mat-progress-bar
          mode="indeterminate"
          class="sync-bar">
        </mat-progress-bar>
        <small class="sync-text">Sincronizando...</small>
      </div>

      <!-- Indicador de calidad de conexión -->
      <span class="quality-indicator" *ngIf="isOnline$ | async">
        {{ getConnectionQualityText() }}
      </span>
    </div>
  `,
  styles: [`
    .network-status {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 4px 8px;
      border-radius: 4px;
      font-size: 12px;
    }

    .network-status.online {
      background-color: rgba(76, 175, 80, 0.1);
      color: #4CAF50;
    }

    .network-status.offline {
      background-color: rgba(244, 67, 54, 0.1);
      color: #F44336;
    }

    .network-status.poor {
      background-color: rgba(255, 152, 0, 0.1);
      color: #FF9800;
    }

    .status-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }

    .quality-indicator {
      font-size: 11px;
      opacity: 0.8;
    }

    .progress-container {
      width: 100%;
    }

    .sync-bar {
      height: 2px;
    }

    .sync-text {
      display: block;
      text-align: center;
      margin-top: 2px;
    }
  `]
})
export class NetworkStatusComponent implements OnInit {
  private networkService = inject(NetworkService);

  isOnline$ = this.networkService.isOnline$;
  connectionQuality$ = this.networkService.connectionQuality$;
  syncInProgress = false;

  ngOnInit(): void {
    // Monitorear sincronización si aplica
  }

  getStatusIcon(): string {
    const quality = this.networkService.getConnectionQuality();
    switch (quality) {
      case 'offline':
        return 'cloud_off';
      case 'poor':
        return 'signal_cellular_1_bar';
      case 'good':
        return 'signal_cellular_3_bar';
      case 'excellent':
        return 'signal_cellular_4_bar';
      default:
        return 'cloud_queue';
    }
  }

  getStatusMessage(): string {
    const isOnline = this.networkService.isOnlineNow();
    const quality = this.networkService.getConnectionQuality();

    if (!isOnline) {
      return 'Sin conexión - Los datos se sincronizarán cuando se recupere la conexión';
    }

    switch (quality) {
      case 'excellent':
        return 'Conexión excelente';
      case 'good':
        return 'Conexión normal';
      case 'poor':
        return 'Conexión lenta';
      default:
        return 'Conectado';
    }
  }

  getConnectionQualityText(): string {
    const quality = this.networkService.getConnectionQuality();
    switch (quality) {
      case 'excellent':
        return '4G/WiFi';
      case 'good':
        return '3G';
      case 'poor':
        return 'Lenta';
      default:
        return '';
    }
  }

  getStatusClass(): string {
    const quality = this.networkService.getConnectionQuality();
    if (quality === 'offline') {
      return 'offline';
    } else if (quality === 'poor') {
      return 'poor';
    }
    return 'online';
  }
}
