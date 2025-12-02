import { Routes } from '@angular/router';
import { LoginComponent } from './login/login';
import { HomeComponent } from './home.component';
import { AdminComponent } from './admin.component';
import { UserProfileComponent } from './user-profile.component';

export const routes: Routes = [
  { path: '', component: LoginComponent },
  { path: 'home', component: HomeComponent },
  { path: 'admin', component: AdminComponent },
  { path: 'perfil', component: UserProfileComponent },
  { path: '**', redirectTo: '', pathMatch: 'full' }
];
