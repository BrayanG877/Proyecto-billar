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
    <div class="min-h-screen w-full flex items-center justify-center px-4 py-8 bg-gray-50" *ngIf="hasSession; else noSession">
      <article class="w-full max-w-sm bg-white rounded-xl shadow border p-6">
        <div class="flex items-center gap-4">
          <img class="w-14 h-14 rounded-full object-cover" [src]="profileImageUrl || '/assets/foto de perfil predeterminada.jpg'" alt="Foto de perfil" />
          <div>
            <p class="text-lg font-bold text-gray-900 break-words">{{ email }}</p>
            <p class="text-sm text-gray-600">Rol: {{ role }}</p>
          </div>
        </div>
        <div class="mt-6">
          <button class="inline-flex items-center px-4 py-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800" (click)="goBack()">Regresar</button>
        </div>
      </article>
    </div>

    <ng-template #noSession>
      <div class="min-h-screen w-full flex items-center justify-center px-4 py-8 bg-gray-50">
        <article class="w-full max-w-sm bg-white rounded-xl shadow border p-6 text-center">
          <p class="text-lg font-bold text-gray-900">No hay sesión activa</p>
          <div class="mt-6">
            <button class="inline-flex items-center px-4 py-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800" (click)="goBack()">Ir al login</button>
          </div>
        </article>
      </div>
    </ng-template>
  `,
  styles: []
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
