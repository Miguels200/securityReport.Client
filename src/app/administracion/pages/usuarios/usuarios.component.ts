import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSortModule } from '@angular/material/sort';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { AdminService } from '../../../core/services/admin.service';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { UserRole } from '../../../core/models';

/**
 * Componente de Gestión de Usuarios
 */
@Component({
  selector: 'app-usuarios',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDialogModule,
  ],
  templateUrl: './usuarios.component.html',
  styleUrls: ['./usuarios.component.scss'],
})
export class UsuariosComponent implements OnInit, OnDestroy {
  private adminService = inject(AdminService);
  private fb = inject(FormBuilder);
  private dialog = inject(MatDialog);
  private destroy$ = new Subject<void>();

  displayedColumns: string[] = ['nombre', 'email', 'rol', 'estado', 'acciones'];
  dataSource = new MatTableDataSource<any>();
  form: FormGroup = this.fb.group({
    nombre: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
    rol: ['OPERARIO', Validators.required],
    estado: ['ACTIVO'],
  });
  isFormVisible = false;

  roles = ['OPERARIO', 'SUPERVISOR', 'RESPONSABLE_SST', 'ADMINISTRADOR'];
  estados = ['ACTIVO', 'INACTIVO'];

  ngOnInit(): void {
    this.form = this.fb.group({
      nombre: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required]],
      rol: ['OPERARIO', Validators.required],
      estado: ['ACTIVO'],
    });

    this.cargarUsuarios();
  }

  cargarUsuarios(): void {
    this.adminService
      .obtenerUsuarios()
      .pipe(takeUntil(this.destroy$))
      .subscribe((usuarios) => {
        this.dataSource.data = usuarios;
      });
  }

  guardarUsuario(): void {
    if (this.form.valid) {
      this.adminService
        .crearUsuario(this.form.value)
        .pipe(takeUntil(this.destroy$))
        .subscribe(() => {
          this.form.reset();
          this.isFormVisible = false;
          this.cargarUsuarios();
        });
    }
  }

  cambiarRol(usuarioId: string, nuevoRol: UserRole): void {
    this.adminService
      .cambiarRol(usuarioId, nuevoRol)
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.cargarUsuarios();
      });
  }

  cambiarEstado(usuarioId: string, nuevoEstado: string): void {
    this.adminService
      .cambiarEstadoUsuario(usuarioId, nuevoEstado === 'ACTIVO')
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.cargarUsuarios();
      });
  }

  deleteUsuario(usuarioId: string): void {
    if (confirm('¿Estás seguro de eliminar este usuario?')) {
      // TODO: Implementar delete
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
