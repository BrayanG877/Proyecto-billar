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
    <div class="min-h-screen w-full flex flex-col items-center px-4 py-8 bg-gray-50">
      <article class="w-full max-w-md bg-white rounded-xl shadow border p-6" *ngIf="currentUser as user">
        <div class="flex items-center gap-4">
          <img class="w-16 h-16 rounded-full object-cover" [src]="user.profileImageUrl || '/assets/foto de perfil predeterminada.jpg'" alt="Foto de perfil" />
          <div>
            <p class="text-lg font-bold text-gray-900 break-words">{{ user.email }}</p>
            <p class="text-sm text-gray-600">Rol: {{ user.role }}</p>
          </div>
        </div>
        <div class="mt-6 flex flex-wrap gap-2">
          <button class="inline-flex items-center px-4 py-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800" (click)="loadUsers()">Ver todos los usuarios registrados</button>
          <button class="inline-flex items-center px-4 py-2 rounded-lg bg-gray-100 text-gray-900 hover:bg-gray-200 border" (click)="goHome()">Regresar</button>
        </div>
      </article>

      <div *ngIf="users.length > 0" class="w-full max-w-3xl bg-gray-900 text-white rounded-xl p-5 mt-6 border shadow">
        <h3 class="text-xl font-bold mb-3">Usuarios registrados</h3>
        <div class="max-h-[60vh] overflow-y-auto rounded-lg border border-white/10">
          <table class="min-w-full text-sm">
            <thead class="sticky top-0 bg-gray-800">
              <tr>
                <th class="text-left p-3 border-b border-white/10">Foto</th>
                <th class="text-left p-3 border-b border-white/10">Email</th>
                <th class="text-left p-3 border-b border-white/10">Rol</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let u of users" class="odd:bg-gray-900 even:bg-gray-850">
                <td class="p-3"><img [src]="u.profileImageUrl || u.photo || '/assets/foto de perfil predeterminada.jpg'" alt="foto" class="w-11 h-11 rounded-lg object-cover" /></td>
                <td class="p-3 font-semibold text-gray-100">{{ u.email }}</td>
                <td class="p-3 text-gray-300">{{ u.role }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div *ngIf="loading" class="mt-2">Cargando...</div>
      <div *ngIf="error" class="mt-2 font-semibold text-red-300">{{ error }}</div>
      <div *ngIf="!loading && users.length === 0 && !error" class="mt-3">No hay usuarios para mostrar.</div>
    </div>
  `,
  styles: []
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
