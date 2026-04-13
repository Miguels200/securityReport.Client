import { Component, OnInit, OnDestroy, AfterViewInit, ElementRef, inject, PLATFORM_ID, ViewChild } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { AuthService } from './core/services/auth.service';
import { PermissionService } from './core/services/permission.service';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { filter, map, shareReplay, take, takeUntil } from 'rxjs/operators';
import { MatSidenav } from '@angular/material/sidenav';

/**
 * Componente Principal de la Aplicación
 * Integral de layout, header, sidebar y contenido principal
 * Mobile-first responsive design
 */
@Component({
  selector: 'app-root',
  standalone: false,
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent implements OnInit, OnDestroy, AfterViewInit {
  private authService = inject(AuthService);
  private permissionService = inject(PermissionService);
  private breakpointObserver = inject(BreakpointObserver);
  private platformId = inject(PLATFORM_ID);
  private isBrowser = isPlatformBrowser(this.platformId);
  private router = inject(Router);
  private destroy$ = new Subject<void>();

  @ViewChild('sidenav') sidenav!: MatSidenav;
  @ViewChild('routerWrapper') routerWrapper?: ElementRef<HTMLElement>;
  @ViewChild('mainContent') mainContent?: ElementRef<HTMLElement>;

  currentUser$ = this.authService.currentUser$;
  isCollapsed = false;
  reportesExpanded = false;
  highContrastEnabled = false;

  // Observables de breakpoints
  isMobile$ = this.breakpointObserver
    .observe(['(max-width: 600px)'])
    .pipe(
      map(result => result.matches),
      shareReplay()
    );

  isTablet$ = this.breakpointObserver
    .observe(['(min-width: 601px) and (max-width: 960px)'])
    .pipe(
      map(result => result.matches),
      shareReplay()
    );

  isDesktop$ = this.breakpointObserver
    .observe(['(min-width: 961px)'])
    .pipe(
      map(result => result.matches),
      shareReplay()
    );

  // Modo del sidenav según breakpoint
  sidenavMode$ = this.breakpointObserver
    .observe(['(max-width: 960px)'])
    .pipe(
      map(result => result.matches ? 'over' : 'side'),
      shareReplay()
    );

  // Si el sidenav está abierto por defecto
  sidenavOpened$ = this.breakpointObserver
    .observe(['(min-width: 961px)'])
    .pipe(
      map(result => result.matches),
      shareReplay()
    );

  ngOnInit(): void {
    if (this.isBrowser && 'scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }

    this.highContrastEnabled = this.cargarPreferenciaContraste();
    this.aplicarContrasteAlto(this.highContrastEnabled);

    this.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => {
        if (!this.isBrowser) {
          return;
        }

        document.body.classList.toggle('app-shell-mode', !!user);

        if (user) {
          this.permissionService.loadRolePermissionsFromApi()
            .pipe(take(1))
            .subscribe();
        }
      });

    // Inicializar sincronización PWA
    if (this.isBrowser && 'serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then(() => {
        console.log('Service Worker ready');
      });
    }

    // Detectar cambios de breakpoint para ajustar sidenav
    this.breakpointObserver
      .observe(['(max-width: 960px)'])
      .pipe(takeUntil(this.destroy$))
      .subscribe(result => {
        if (result.matches) {
          // Móvil/Tablet: cerrar sidenav
          this.isCollapsed = false;
          if (this.sidenav) {
            this.sidenav.close();
          }
        }
      });

    this.router.events
      .pipe(
        filter(event => event instanceof NavigationStart || event instanceof NavigationEnd),
        takeUntil(this.destroy$)
      )
      .subscribe(() => {
        this.closeSidenavOnMobile();
        this.forceScrollTopBurst();
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  ngAfterViewInit(): void {
    this.resetContentScroll();
  }

  onRouteActivate(): void {
    this.forceScrollTopBurst();
  }

  private forceScrollTopBurst(): void {
    this.resetContentScroll();

    const checkpoints = [40, 120, 240, 420, 700];
    for (const ms of checkpoints) {
      setTimeout(() => this.resetContentScroll(), ms);
    }
  }

  resetContentScroll(): void {
    if (!this.isBrowser) {
      return;
    }

    // Router outlet is inside a custom scroll container; reset it on each navigation.
    requestAnimationFrame(() => {
      const main = this.mainContent?.nativeElement;
      if (main) {
        main.scrollTop = 0;
        main.scrollLeft = 0;
      }

      const container = this.routerWrapper?.nativeElement;
      if (container) {
        container.scrollTop = 0;
        container.scrollLeft = 0;
      }

      const drawerContent = document.querySelector('.mat-drawer-content') as HTMLElement | null;
      if (drawerContent) {
        drawerContent.scrollTop = 0;
        drawerContent.scrollLeft = 0;
      }

      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;

      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    });
  }

  logout(): void {
    this.authService.logout();
  }

  toggleSidenav(): void {
    // En móvil/tablet, toggle open/close
    // En desktop, toggle collapsed/expanded
    this.breakpointObserver
      .observe(['(max-width: 960px)'])
      .pipe(
        map(result => result.matches),
        take(1)
      )
      .subscribe(isMobileOrTablet => {
        if (isMobileOrTablet) {
          // Móvil/Tablet: abrir o cerrar el sidenav
          if (this.sidenav) {
            this.sidenav.toggle();
          }
        } else {
          // Desktop: collapse/expand
          this.isCollapsed = !this.isCollapsed;
        }
      });
  }

  toggleReportes(): void {
    if (this.isCollapsed) {
      this.isCollapsed = false;
      this.reportesExpanded = true;
      return;
    }
    this.reportesExpanded = !this.reportesExpanded;
  }

  closeReportesSubmenu(): void {
    this.reportesExpanded = false;
  }

  // Cerrar sidenav después de navegar (solo en móvil/tablet)
  closeSidenavOnMobile(): void {
    this.breakpointObserver
      .observe(['(max-width: 960px)'])
      .pipe(
        map(result => result.matches),
        take(1)
      )
      .subscribe(isMobileOrTablet => {
        if (isMobileOrTablet && this.sidenav) {
          this.sidenav.close();
        }
      });
  }

  toggleHighContrast(): void {
    this.highContrastEnabled = !this.highContrastEnabled;
    this.aplicarContrasteAlto(this.highContrastEnabled);

    if (this.isBrowser) {
      localStorage.setItem('highContrastEnabled', this.highContrastEnabled ? '1' : '0');
    }
  }

  private cargarPreferenciaContraste(): boolean {
    if (!this.isBrowser) {
      return false;
    }

    return localStorage.getItem('highContrastEnabled') === '1';
  }

  private aplicarContrasteAlto(enabled: boolean): void {
    if (!this.isBrowser) {
      return;
    }

    document.body.classList.toggle('high-contrast-ui', enabled);
  }

  canViewDashboard(role?: string): boolean {
    return this.permissionService.hasPermission(role, 'ver_dashboard');
  }

  canCreateReporte(role?: string): boolean {
    return this.permissionService.hasPermission(role, 'crear_reporte');
  }

  canViewHistorial(role?: string): boolean {
    return this.permissionService.hasPermission(role, 'crear_reporte')
      || this.permissionService.hasPermission(role, 'ver_reportes');
  }

  canAccessReportesMenu(role?: string): boolean {
    return this.canCreateReporte(role) || this.canViewHistorial(role);
  }

  canAccessAdministracion(role?: string): boolean {
    return this.permissionService.hasPermission(role, 'acceder_administracion');
  }
}
