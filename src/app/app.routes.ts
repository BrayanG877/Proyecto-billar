import { Routes } from '@angular/router';
import { LoginComponent } from './login/login';
import { DashboardComponent } from './dashboard.component';
import { AdminComponent } from './admin.component';
import { UserProfileComponent } from './user-profile.component';
import { OwnerDashboardComponent } from './owner-dashboard.component';
import { CashierComponent } from './cashier.component';
import { SupervisorComponent } from './supervisor.component';
import { OwnerSettingsComponent } from './owner-settings.component';
import { FeaturesComponent } from './features.component';
import { StoreLoginComponent } from './store-login.component';
import { inject } from '@angular/core';
import { UserSessionService } from './user-session.service';

export const routes: Routes = [
  { path: '', component: LoginComponent },
  { path: 'store-login', component: StoreLoginComponent },
  // Home reemplazado por dashboard
  { path: 'dashboard', component: DashboardComponent },
  { path: 'home', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'owner', component: OwnerDashboardComponent },
  { path: 'owner/settings', component: OwnerSettingsComponent },
  { path: 'cashier', component: CashierComponent, canMatch: [() => !!inject(UserSessionService).getStore()] },
  { path: 'supervisor', component: SupervisorComponent, canMatch: [() => !!inject(UserSessionService).getStore()] },
  { path: 'admin', component: AdminComponent },
  { path: 'perfil', component: UserProfileComponent },
  { path: 'features', component: FeaturesComponent, canMatch: [() => !!inject(UserSessionService).getStore()] },
  { path: '**', redirectTo: '', pathMatch: 'full' }
];
