import { ActivatedRouteSnapshot, Routes } from '@angular/router';
import { preload } from './core/api';
import { adminGuard, authGuard } from './core/session';

/** Datos que la página pedirá nada más abrirse. */
const first = (...urls: string[]) => ({ ready: (r: ActivatedRouteSnapshot) => preload(...urls.map((u) => u.replace(/:(\w+)/, (_, k) => encodeURIComponent(r.params[k])))) });

export const routes: Routes = [
  { path: 'entrar', title: 'Entrar · Mesa de Rol', loadComponent: () => import('./pages/auth.page').then((m) => m.AuthPage) },
  { path: '', canActivate: [authGuard], children: [
    { path: '', pathMatch: 'full', title: 'Mis campañas · Mesa de Rol', resolve: first('/campaigns'), loadComponent: () => import('./pages/home.page').then((m) => m.HomePage) },
    { path: 'unirse/:code', title: 'Invitación · Mesa de Rol', resolve: first('/invites/:code'), loadComponent: () => import('./pages/join.page').then((m) => m.JoinPage) },
    { path: 'campana/:id', title: 'Campaña · Mesa de Rol', resolve: first('/campaigns/:id'), loadComponent: () => import('./pages/campaign.page').then((m) => m.CampaignPage) },
    { path: 'mesa/:id', title: 'Mesa · Mesa de Rol', loadComponent: () => import('./pages/mesa.page').then((m) => m.MesaPage) },
    { path: 'personaje/:id', title: 'Personaje · Mesa de Rol', resolve: first('/characters/:id'), loadComponent: () => import('./pages/character.page').then((m) => m.CharacterPage) },
    { path: 'manual', title: 'Manual · Mesa de Rol', loadComponent: () => import('./pages/manual.page').then((m) => m.ManualPage) },
    { path: 'cuenta', title: 'Mi cuenta · Mesa de Rol', resolve: first('/assets'), loadComponent: () => import('./pages/account.page').then((m) => m.AccountPage) },
    { path: 'admin', title: 'Administración · Mesa de Rol', canActivate: [adminGuard], resolve: first('/admin'), loadComponent: () => import('./pages/admin.page').then((m) => m.AdminPage) },
  ] },
  { path: '**', redirectTo: '' },
];
