import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: '', redirectTo: 'inspecciones', pathMatch: 'full' },
  { path: 'login', loadComponent: () => import('./pages/login/login.page').then(m => m.LoginPage) },
  { path: 'inspecciones', canActivate: [authGuard], loadComponent: () => import('./pages/inspecciones/inspecciones.page').then(m => m.InspeccionesPage) },
  { path: 'perfil', canActivate: [authGuard], loadComponent: () => import('./pages/perfil/perfil.page').then(m => m.PerfilPage) },
  { path: 'home', redirectTo: 'inspecciones', pathMatch: 'full' },
  { path: '**', redirectTo: 'inspecciones' },
];
