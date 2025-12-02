import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { UserRole } from './user.model';
import { UserSessionService, SessionUser } from './user-session.service';

@Component({
  standalone: true,
  selector: 'app-user-profile',
  imports: [CommonModule, RouterModule],
  template: `
    <div class="layout-auth layout-center" *ngIf="hasSession; else noSession">
      <!-- Card perfil Uiverse adaptada -->
      <article class="card profile-card">
        <section class="card__hero">
          <header class="card__hero-header">
            <div class="card__job-icon">
              <!-- Foto de perfil en lugar del logo -->
              <img [src]="profileImageUrl || '/assets/foto de perfil predeterminada.jpg'" alt="Foto de perfil" />
            </div>
            <!-- Se elimina el icono derecho -->
          </header>
          <!-- Nombre/Email del usuario donde iba el título -->
          <p class="card__job-title">{{ email }}</p>
        </section>

        <footer class="card__footer">
          <div class="card__job-summary">
            <!-- Rol del usuario en el pie (reemplaza el valor) -->
            <div class="card__job">Rol: {{ role }}</div>
          </div>
          <div class="view_save">
            <button class="btn-primary" (click)="goBack()">Regresar</button>
          </div>
        </footer>
      </article>
    </div>

    <ng-template #noSession>
      <div class="layout-auth layout-center">
        <article class="card profile-card" style="text-align:center;">
          <section class="card__hero">
            <p class="card__job-title">No hay sesión activa</p>
          </section>
          <footer class="card__footer">
            <div class="view_save">
              <button class="btn-primary" (click)="goBack()">Ir al login</button>
            </div>
          </footer>
        </article>
      </div>
    </ng-template>
  `,
  styles: [`
    .profile-card { margin:auto; width:min(360px, 100%); }
    .card { margin:auto; width:min(360px, 100%); background-color:#fefefe; border-radius:1rem; padding:0.5rem; color:#141417; }
    .card__hero { background-color:#fef4e2; border-radius:0.5rem; border:1px solid rgb(240,229,212); padding:1.25rem; font-size:0.875rem; display:flex; flex-direction:column; justify-content:space-between; }
    .card__hero-header { display:flex; justify-content:space-between; align-items:center; flex-direction:row; gap:1rem; font-weight:700; }
    .card__job-icon { width:56px; height:56px; border-radius:50%; overflow:hidden; background:#fff; display:flex; align-items:center; justify-content:center; }
    .card__job-icon img { width:100%; height:100%; object-fit:cover; }
    .card__job-title { line-height:1.3em; font-size:1.25rem; font-weight:800; margin:1rem 0 0; color:#141417; word-break:break-word; }
    .card__footer { display:flex; justify-content:flex-start; align-items:start; flex-direction:column; padding:0.75rem 0.25rem; row-gap:1rem; font-weight:700; font-size:0.9rem; }
    @media (min-width:340px){ .card__footer { flex-direction:row; align-items:center; justify-content:space-between; gap:1rem; } }
    .card__job-summary { display:flex; justify-content:flex-start; align-items:center; gap:0.75rem; }
    /* Botones usan clase global .btn-primary para estilo consistente */
    @media (min-width:340px){ .card__btn { width:max-content; } }
  `]
})
export class UserProfileComponent implements OnInit {
  currentUser: SessionUser | null = null;
  email: string = '';
  role: string = '';
  profileImageUrl: string | null = null;
  hasSession = false;

  constructor(private router: Router, private session: UserSessionService) {}

  ngOnInit(): void {
    this.currentUser = this.session.getUser();
    if (!this.currentUser) {
      try {
        const raw = localStorage.getItem('sessionUser');
        if (raw) {
          const parsed: SessionUser = JSON.parse(raw);
          this.currentUser = parsed;
          this.session.setUser(parsed);
        }
      } catch {}
    }
    if (!this.currentUser) {
      this.hasSession = false;
      return;
    }
    // Redirigir admin a su página
    if (this.currentUser.role === 'admin') {
      this.router.navigate(['admin']);
      return;
    }
    this.email = this.currentUser.email;
    this.role = this.currentUser.role;
    this.profileImageUrl = this.currentUser.profileImageUrl || null;
    this.hasSession = true;
  }

  goBack() {
    this.session.clearUser();
    try { localStorage.removeItem('sessionUser'); } catch {}
    this.router.navigate(['']);
  }
}
