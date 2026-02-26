import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { StoresService } from './stores.service';
import { UserSessionService } from './user-session.service';

export interface SessionStore {
  id: number;
  name: string;
}

@Component({
  standalone: true,
  selector: 'app-store-login',
  template: `
    <div class="min-h-screen flex items-center justify-center bg-neutral-50 dark:bg-slate-900 px-4">
      <div class="w-full max-w-md">
        <div class="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm p-6">
          <h1 class="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-4">Selecciona tu tienda</h1>
          <form (ngSubmit)="onEnter()" autocomplete="off" class="space-y-4">
            <div>
              <label class="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">Tienda</label>
              <select [(ngModel)]="selectedStoreId" name="store"
                      class="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                <option [ngValue]="null">-- Selecciona --</option>
                <option *ngFor="let s of stores" [ngValue]="s.id">{{ s.name }}</option>
              </select>
            </div>
            <div>
              <label class="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">Contraseña de la tienda</label>
              <input type="password" [(ngModel)]="storePassword" name="storePassword" placeholder="••••••••"
                     class="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>
            <button type="submit" [disabled]="!selectedStoreId || !storePassword"
                    class="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-semibold px-4 py-2 transition disabled:opacity-50 disabled:cursor-not-allowed">
              Entrar
            </button>
            <div *ngIf="message" class="text-sm text-red-600 dark:text-red-300">{{ message }}</div>
          </form>
        </div>
      </div>
    </div>
  `,
  imports: [CommonModule, FormsModule]
})
export class StoreLoginComponent {
  private storesService = inject(StoresService);
  private session = inject(UserSessionService);
  private router = inject(Router);

  stores: Array<SessionStore> = [];
  selectedStoreId: number | null = null;
  storePassword = '';
  message = '';

  ngOnInit(): void {
    this.storesService.getStores().subscribe({
      next: (resp) => {
        if (Array.isArray(resp)) {
          this.stores = resp;
        } else if (resp?.success && Array.isArray(resp.stores)) {
          this.stores = resp.stores;
        }
        if (!this.stores || this.stores.length === 0) {
          this.message = 'No hay tiendas activas. Registra la primera tienda.';
        }
      },
      error: (err) => {
        this.message = 'Error cargando tiendas';
        console.error(err);
      }
    });
  }

  onEnter(): void {
    if (!this.selectedStoreId || !this.storePassword) {
      this.message = 'Selecciona tienda y escribe contraseña';
      return;
    }
    this.storesService.storeLogin({ storeId: this.selectedStoreId, password: this.storePassword }).subscribe({
      next: (resp) => {
        if (resp?.success && resp.store) {
          this.session.setStore({ id: resp.store.id, name: resp.store.name });
          this.router.navigate(['/features']);
        } else {
          this.message = resp?.message || 'Credenciales de tienda inválidas';
        }
      },
      error: (err) => {
        console.error(err);
        this.message = 'No se pudo validar la tienda';
      }
    });
  }
}
