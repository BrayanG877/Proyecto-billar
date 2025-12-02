import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { UserService } from './user.service';
import { UserRole } from './user.model';
import { UserSessionService, SessionUser } from './user-session.service';

type ListUser = { email: string; role: UserRole; profileImageUrl?: string; photo?: string };

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="layout-auth layout-center">
      <!-- Card admin basada en la de perfil, con botones extra -->
      <article class="card admin-card" *ngIf="currentUser as user">
        <section class="card__hero">
          <header class="card__hero-header">
            <div class="card__job-icon">
              <img [src]="user.profileImageUrl || '/assets/foto de perfil predeterminada.jpg'" alt="Foto de perfil" />
            </div>
            <!-- icono derecho eliminado -->
          </header>
          <p class="card__job-title">{{ user.email }}</p>
        </section>

        <footer class="card__footer">
          <div class="card__job-summary">
            <div class="card__job">Rol: {{ user.role }}</div>
          </div>
          <div class="view_save" style="gap:.5rem;">
            <button class="btn-primary" (click)="loadUsers()">Ver todos los usuarios registrados</button>
            <button class="btn-primary" (click)="goHome()">Regresar</button>
          </div>
        </footer>
      </article>

      <!-- Lista de usuarios (tabla negra, sin animaciones) -->
      <div *ngIf="users.length > 0" class="users-card">
        <h3 class="users-title">Usuarios registrados</h3>
        <div class="users-scroll">
        <table class="users-table">
          <thead>
            <tr>
              <th>Foto</th>
              <th>Email</th>
              <th>Rol</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let u of users">
              <td><img [src]="u.profileImageUrl || u.photo || '/assets/foto de perfil predeterminada.jpg'" alt="foto" class="users-avatar" /></td>
              <td class="users-email">{{ u.email }}</td>
              <td class="users-role">{{ u.role }}</td>
            </tr>
          </tbody>
        </table>
        </div>
      </div>

      <div *ngIf="loading" style="margin:8px 0;">Cargando...</div>
      <div *ngIf="error" style="color:#ffb4b4; font-weight:600; margin:8px 0;">{{ error }}</div>
      <div *ngIf="!loading && users.length === 0 && !error" style="margin-top:10px;">No hay usuarios para mostrar.</div>
    </div>
  `,
  styles: [`
    .admin-card { margin:auto; width:min(420px, 100%); }
    .card { margin:auto; background-color:#fefefe; border-radius:1rem; padding:0.5rem; color:#141417; }
    .card__hero { background-color:#fef4e2; border-radius:0.5rem; border:1px solid rgb(240,229,212); padding:1.25rem; font-size:0.875rem; display:flex; flex-direction:column; justify-content:space-between; }
    .card__hero-header { display:flex; justify-content:space-between; align-items:center; flex-direction:row; gap:1rem; font-weight:700; }
    .card__job-icon { width:64px; height:64px; border-radius:50%; overflow:hidden; background:#fff; display:flex; align-items:center; justify-content:center; }
    .card__job-icon img { width:100%; height:100%; object-fit:cover; }
    .card__job-title { line-height:1.3em; font-size:1.3rem; font-weight:800; margin:1rem 0 0; color:#141417; word-break:break-word; }
    .card__footer { display:flex; justify-content:flex-start; align-items:start; flex-direction:column; padding:0.75rem 0.25rem; row-gap:1rem; font-weight:700; font-size:0.9rem; }
    @media (min-width:340px){ .card__footer { flex-direction:row; align-items:center; justify-content:space-between; gap:1rem; } }
    .card__job-summary { display:flex; justify-content:flex-start; align-items:center; gap:0.75rem; }
    /* Botones usan clase global .btn-primary */

    /* Lista usuarios: tabla negra sin animaciones */
    .users-card { width:100%; max-width:720px; background:#171717; border-radius:16px; padding:16px 20px; margin:20px auto; color:#fff; border:1px solid rgba(255,255,255,.08); box-shadow:0 6px 14px rgba(0,0,0,.45); }
    .users-title { margin:0 0 12px; font-weight:800; font-size:1.15rem; }
    .users-table { width:100%; border-collapse:collapse; table-layout:fixed; font-size:.95rem; }
    .users-table thead th { text-align:left; padding:10px 8px; border-bottom:1px solid rgba(255,255,255,.12); font-weight:700; color:#cfcfcf; }
    .users-table tbody td { padding:10px 8px; border-bottom:1px solid rgba(255,255,255,.08); vertical-align:middle; }
    .users-avatar { width:44px; height:44px; object-fit:cover; border-radius:8px; display:block; box-shadow:none; }
    .users-email { font-weight:600; color:#f5f5f5; }
    .users-role { color:#d0d0d0; opacity:.9; }
    /* Desactivar animaciones y transformaciones para evitar "rayos" al hover */
    .users-card, .users-table, .users-table * { transition:none !important; animation:none !important; transform:none !important; }
    /* Contenedor scroll solo para listado grande */
    .users-scroll { max-height:60vh; overflow-y:auto; overflow-x:hidden; border:1px solid rgba(255,255,255,.06); border-radius:12px; }
    .users-scroll::-webkit-scrollbar { width:10px; }
    .users-scroll::-webkit-scrollbar-track { background:#111; border-radius:10px; }
    .users-scroll::-webkit-scrollbar-thumb { background:linear-gradient(#333,#222); border-radius:10px; border:2px solid #111; }
    .users-scroll::-webkit-scrollbar-thumb:hover { background:linear-gradient(#444,#222); }
    @media (max-width:640px){ .users-scroll { max-height:55vh; } }
  `]
})
export class AdminComponent implements OnInit {
  users: ListUser[] = [];
  loading = false;
  error = '';
  currentUser: SessionUser | null = null;
  private session = inject(UserSessionService);
  constructor(private userService: UserService, private router: Router) {}

  ngOnInit(): void {
    this.currentUser = this.session.getUser();
  }

  loadUsers(): void {
    this.loading = true;
    this.error = '';
    this.userService.getUsers().subscribe({
      next: (resp) => {
        const list: any[] = (resp as any)?.success ? (resp as any).users || [] : (Array.isArray(resp as any) ? (resp as any) : []);
        this.users = (list || []).map((u: any) => ({ email: u.email, role: u.role, profileImageUrl: u.profileImageUrl, photo: u.photo }));
        this.loading = false;
      },
      error: (err) => {
        this.error = 'No se pudo cargar usuarios';
        console.error('admin loadUsers error', err);
        this.loading = false;
      }
    });
  }

  goHome(): void {
    this.router.navigateByUrl('/');
  }
}
