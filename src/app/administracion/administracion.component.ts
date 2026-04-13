import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTabsModule } from '@angular/material/tabs';
import { UsuariosComponent } from './pages/usuarios/usuarios.component';
import { RolesComponent } from './pages/roles/roles.component';
import { ConfiguracionComponent } from './pages/configuracion/configuracion.component';

/**
 * Componente Principal de Administración
 * Gestión de usuarios, roles y configuración del sistema
 */
@Component({
  selector: 'app-administracion',
  standalone: false,
  templateUrl: './administracion.component.html',
  styleUrls: ['./administracion.component.scss']
})
export class AdministracionComponent {
  selectedTabIndex = 0;
}
