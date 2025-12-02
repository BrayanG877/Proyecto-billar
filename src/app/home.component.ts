import { Component, OnInit } from '@angular/core';
import { UserService } from './user.service';
import { inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UserSessionService, SessionUser } from './user-session.service';
import { Router } from '@angular/router';

@Component({
  standalone: true,
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css'],
  imports: [CommonModule]
})
export class HomeComponent {
  users: any[] = [];
  currentUser: SessionUser | null = null;
  welcomeMessage = '';
  message = '';

  private userService = inject(UserService);
  private session = inject(UserSessionService) as UserSessionService;
  private router = inject(Router);

  ngOnInit(): void {
    this.currentUser = this.session.getUser() as SessionUser | null;
    if (!this.currentUser) {
      try {
        const raw = localStorage.getItem('sessionUser');
        if (raw) {
          const parsed: any = JSON.parse(raw);
          this.currentUser = parsed as SessionUser;
          this.session.setUser(this.currentUser as SessionUser);
        }
      } catch {}
    }
    if (this.currentUser) {
      this.welcomeMessage = `Sesión iniciada correctamente como ${this.currentUser.email}`;
      setTimeout(() => { this.welcomeMessage = ''; }, 5000);
    }
    this.fetchUsers();
  }

  fetchUsers(): void {
    this.userService.getUsers().subscribe({
      next: (resp) => {
        if (resp?.success) {
          this.users = resp.users || [];
        } else {
          console.warn('Respuesta inesperada /api/users', resp);
          this.users = [];
        }
      },
      error: (error) => {
        console.error('Error fetching users:', error);
        this.users = [];
      }
    });
  }

  onChangePhoto(event: any) {
    const file: File | undefined = event?.target?.files?.[0];
    if (!file || !this.currentUser?.email) return;
    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type) || file.size > 2 * 1024 * 1024) {
      this.message = 'Foto inválida.';
      return;
    }
    this.userService.updatePhoto(this.currentUser.email, file).subscribe({
      next: (resp) => {
        if (resp?.success && resp?.user && this.currentUser) {
          this.currentUser = { email: this.currentUser.email, role: this.currentUser.role, profileImageUrl: resp.user.profileImageUrl || null };
          try { localStorage.setItem('sessionUser', JSON.stringify(this.currentUser)); } catch {}
        } else {
          this.message = resp?.message || 'Error al actualizar foto.';
        }
      },
      error: (err) => {
        console.error('Error actualizando foto:', err);
        this.message = err?.error?.message || 'Error al actualizar foto.';
      }
    });
  }

  onDeletePhoto() {
    if (!this.currentUser?.email || !this.currentUser?.profileImageUrl) {
      this.message = 'No hay foto para eliminar.';
      return;
    }
    this.userService.deletePhoto(this.currentUser.email).subscribe({
      next: (resp) => {
        if (resp?.success && this.currentUser) {
          this.currentUser = { email: this.currentUser.email, role: this.currentUser.role, profileImageUrl: null };
          try { localStorage.setItem('sessionUser', JSON.stringify(this.currentUser)); } catch {}
        } else {
          this.message = resp?.message || 'Error al eliminar foto.';
        }
      },
      error: (err) => {
        console.error('Error eliminando foto:', err);
        this.message = err?.error?.message || 'Error al eliminar foto.';
      }
    });
  }

  goBack() {
    try { localStorage.removeItem('sessionUser'); } catch {}
    this.session.clearUser();
    this.currentUser = null;
    this.router.navigate(['']);
  }

  
}