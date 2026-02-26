import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ElementRef } from '@angular/core';
import { Router } from '@angular/router';

import { UserService } from '../user.service';
import { UserSessionService, SessionUser } from '../user-session.service';
import { UserRole } from '../user.model';

@Component({
  selector: 'app-login',
  imports: [CommonModule, FormsModule],
  templateUrl: './login.html',
  styleUrls: ['./login.css']
})
export class LoginComponent {
  email: string = '';
  password: string = '';
  programCode: string = '';
  loggedUser: SessionUser | null = null;

  regEmail: string = '';
  regPassword: string = '';
  regRole: UserRole = 'user';
  regAdminPassword: string = '';

  
  showAdminPassword: boolean = false;
  message: string = '';
  showUsersList: boolean = false;
  showRegister: boolean = false;

  users: any[] = [];
  selectedFile: File | null = null;
  

  constructor(private userService: UserService, private router: Router, private session: UserSessionService) {}

  private clearMessageAfter(ms: number = 4000) {
    if (ms <= 0) return;
    setTimeout(() => { this.message = ''; }, ms);
  }

  onLogin(): void {
    if (!this.programCode) {
      this.message = 'Introduce el código de tu programa.';
      this.clearMessageAfter(5000);
      return;
    }
    if (this.programCode !== 'wil123') {
      this.message = 'Código incorrecto. Usa "wil123" por ahora.';
      this.clearMessageAfter(5000);
      return;
    }
    this.userService.login(this.email, this.password).subscribe({
      next: (resp) => {
        console.log('[LOGIN][RESP]', resp);
        if (resp?.success && resp?.user) {
          const user: SessionUser = { email: resp.user.email, role: resp.user.role, profileImageUrl: resp.user.profileImageUrl || '/assets/default-profile.png' };
          this.loggedUser = user;
          this.message = resp.message || `Bienvenido ${user.email}, rol: ${user.role}`;
          console.log('Usuario logueado:', user);
          this.session.setUser(user);
          try { localStorage.setItem('sessionUser', JSON.stringify(user)); } catch {}
          
          // Navegación hacia dashboard Tailwind tras login
            setTimeout(() => { this.router.navigate(['/dashboard']); }, 600);
          this.clearMessageAfter(6000);
        } else if (resp && resp.message) {
          this.message = resp.message;
          this.clearMessageAfter(5000);
        } else {
          this.message = 'Credenciales inválidas.';
          this.clearMessageAfter(5000);
        }
      },
      error: (err) => {
        console.error('Login error:', err);
        this.message = err?.error?.message || 'Credenciales incorrectas.';
        this.clearMessageAfter(6000);
      }
    });
  }

  onRegister(): void {
    const email = this.regEmail.trim().toLowerCase();
    const password = this.regPassword.trim();
    const handleResp = (resp: any) => {
      console.log('[REGISTER][RESP]', resp);
      if (resp?.success) {
        this.message = resp.message || 'Usuario registrado con éxito.';
        this.regPassword = '';
        this.regEmail = '';
        if (this.regRole !== 'admin') this.regAdminPassword = '';
        this.selectedFile = null;
        // Guardar usuario y navegar según rol tras registro
        if (resp?.user) {
          const user: SessionUser = { email: resp.user.email, role: resp.user.role, profileImageUrl: resp.user.profileImageUrl || '/assets/default-profile.png' };
          this.loggedUser = user;
          this.session.setUser(user);
          try { localStorage.setItem('sessionUser', JSON.stringify(user)); } catch {}
          const target = this.loggedUser.role === 'admin' ? '/admin' : '/perfil';
          setTimeout(() => { this.router.navigate([target]); }, 800);
        }
        this.clearMessageAfter(6000);
      } else if (resp?.message) {
        this.message = resp.message;
        this.clearMessageAfter(6000);
      } else {
        this.message = 'Error al registrar el usuario.';
        console.error('Respuesta inesperada registro:', resp);
        this.clearMessageAfter(6000);
      }
    };
    const handleErr = (err: any) => {
      console.error('Register error:', err);
      if (err?.status === 409) {
        this.message = err?.error?.message || 'El correo ya está registrado.';
      } else if (err?.status === 400) {
        this.message = err?.error?.message || 'Datos inválidos.';
      } else {
        this.message = err?.error?.message || 'Error al registrar el usuario.';
      }
      this.clearMessageAfter(7000);
    };

    if (this.selectedFile) {
      const fd = new FormData();
      fd.append('email', email);
      fd.append('password', password);
      fd.append('role', this.regRole);
      if (this.regRole === 'admin' && this.regAdminPassword) {
        fd.append('adminPassword', this.regAdminPassword);
      }
      fd.append('photo', this.selectedFile, this.selectedFile.name);
      this.userService.registerWithPhoto(fd).subscribe({ next: handleResp, error: handleErr });
    } else {
      this.userService
        .register(email, password, this.regRole, this.regRole === 'admin' ? this.regAdminPassword : undefined)
        .subscribe({ next: handleResp, error: handleErr });
    }
  }

  onRoleChange() {
    this.showAdminPassword = this.regRole === 'admin';
    if (!this.showAdminPassword) {
      this.regAdminPassword = '';
    }
  }

  showUsers(): void {
    this.userService.getUsers().subscribe({
      next: (resp) => {
        // Manejar ambos formatos por compatibilidad
        const users = Array.isArray(resp) ? resp : resp?.users;
        this.users = users || [];
        this.showUsersList = true;
        if (this.users.length === 0) {
          this.message = 'No hay usuarios registrados.';
        } else {
          this.message = '';
        }
      },
      error: (err) => {
        console.error('Error usuarios:', err);
        this.message = err?.error?.message || 'Error al obtener usuarios registrados.';
      }
    });
  }

  // Manejadores de eventos para formularios
  ngOnInit() {
    // Restaurar sesión sin mostrar tarjeta de usuario en la ruta raíz
    try {
      const raw = localStorage.getItem('sessionUser');
      if (raw) {
        const parsed: SessionUser = JSON.parse(raw);
        this.session.setUser(parsed);
        // Solo mantenemos loggedUser visible si ya estamos en páginas de perfil/admin
        if (this.router.url === '/perfil' || this.router.url === '/admin') {
          this.loggedUser = parsed;
        } else {
          this.loggedUser = null; // fuerza mostrar siempre formularios en '/'
        }
      }
    } catch {}
  }

  onFileSelected(event: any) {
    const file: File | undefined = event?.target?.files?.[0];
    if (!file) {
      this.selectedFile = null;
      return;
    }
    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      this.message = 'Formato no permitido (PNG/JPEG/WebP).';
      this.selectedFile = null;
      this.clearMessageAfter(6000);
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      this.message = 'Imagen > 2MB.';
      this.selectedFile = null;
      this.clearMessageAfter(6000);
      return;
    }
    this.selectedFile = file;
  }

  onChangePhoto(event: any) {
    const file: File | undefined = event?.target?.files?.[0];
    if (!file || !this.loggedUser?.email) return;
    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      this.message = 'Formato no permitido (PNG/JPEG/WebP).';
      this.clearMessageAfter(6000);
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      this.message = 'Imagen > 2MB.';
      this.clearMessageAfter(6000);
      return;
    }
    this.userService.updatePhoto(this.loggedUser.email, file).subscribe({
      next: (resp) => {
        if (resp?.success && resp?.user) {
          if (this.loggedUser) {
            const updated: SessionUser = { email: this.loggedUser.email, role: this.loggedUser.role, profileImageUrl: resp.user.profileImageUrl || '/assets/default-profile.png' };
            this.loggedUser = updated;
            this.session.setUser(updated);
            try { localStorage.setItem('sessionUser', JSON.stringify(updated)); } catch {}
          }
          this.message = 'Foto actualizada.';
        } else {
          this.message = resp?.message || 'Error al actualizar foto.';
        }
        this.clearMessageAfter(5000);
      },
      error: (err) => {
        console.error('Error actualizando foto:', err);
        this.message = err?.error?.message || 'Error al actualizar foto.';
        this.clearMessageAfter(6000);
      }
    });
  }

  onDeletePhoto() {
    if (!this.loggedUser?.email || !this.loggedUser?.profileImageUrl) {
      this.message = 'No hay foto para eliminar.';
      this.clearMessageAfter(3000);
      return;
    }
    this.userService.deletePhoto(this.loggedUser.email).subscribe({
      next: (resp) => {
        if (resp?.success && resp?.user) {
          if (this.loggedUser) {
            const updated: SessionUser = { email: this.loggedUser.email, role: this.loggedUser.role, profileImageUrl: '/assets/default-profile.png' };
            this.loggedUser = updated;
            this.session.setUser(updated);
            try { localStorage.setItem('sessionUser', JSON.stringify(updated)); } catch {}
          }
          this.message = 'Foto eliminada.';
        } else {
          this.message = resp?.message || 'Error al eliminar foto.';
        }
        this.clearMessageAfter(5000);
      },
      error: (err) => {
        console.error('Error eliminando foto:', err);
        this.message = err?.error?.message || 'Error al eliminar foto.';
        this.clearMessageAfter(6000);
      }
    });
  }

  goBack() {
    this.session.clearUser();
    this.loggedUser = null;
    try { localStorage.removeItem('sessionUser'); } catch {}
    this.router.navigate(['']);
  }

  toggleRegister() {
    this.showRegister = !this.showRegister;
    this.message = '';
  }
}

