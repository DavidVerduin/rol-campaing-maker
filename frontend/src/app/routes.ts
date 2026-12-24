import { Routes } from '@angular/router';
import { adminGuard, authGuard } from './core/session';

export const routes: Routes = [
  { path: 'entrar', title: 'Entrar · Mesa de Rol', loadComponent: () => import('./pages/auth.page').then((m) => m.AuthPage) },
  { path: '', canActivate: [authGuard], children: [
    { path: '', pathMatch: 'full', title: 'Mis campañas · Mesa de Rol', loadComponent: () => import('./pages/home.page').then((m) => m.HomePage) },
    { path: 'unirse/:code', title: 'Invitación · Mesa de Rol', loadComponent: () => import('./pages/join.page').then((m) => m.JoinPage) },
    { path: 'campana/:id', title: 'Campaña · Mesa de Rol', loadComponent: () => import('./pages/campaign.page').then((m) => m.CampaignPage) },
    { path: 'mesa/:id', title: 'Mesa · Mesa de Rol', loadComponent: () => import('./pages/mesa.page').then((m) => m.MesaPage) },
    { path: 'personaje/:id', title: 'Personaje · Mesa de Rol', loadComponent: () => import('./pages/character.page').then((m) => m.CharacterPage) },
    { path: 'manual', title: 'Manual · Mesa de Rol', loadComponent: () => import('./pages/manual.page').then((m) => m.ManualPage) },
    { path: 'cuenta', title: 'Mi cuenta · Mesa de Rol', loadComponent: () => import('./pages/account.page').then((m) => m.AccountPage) },
    { path: 'admin', title: 'Administración · Mesa de Rol', canActivate: [adminGuard], loadComponent: () => import('./pages/admin.page').then((m) => m.AdminPage) },
  ] },
  { path: '**', redirectTo: '' },
];
