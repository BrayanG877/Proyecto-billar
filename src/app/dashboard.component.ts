import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  standalone: true,
  selector: 'app-dashboard',
  imports: [CommonModule, RouterModule],
  template: `
  <div class="min-h-screen bg-gray-50 text-slate-800">
    <!-- Sidebar -->
    <div class="fixed inset-y-0 left-0 z-30 w-64 bg-white shadow-xl hidden md:block">
      <div class="h-16 flex items-center px-6 border-b">
        <span class="text-xl font-semibold tracking-tight">Billiards Admin</span>
      </div>
      <nav class="p-4 space-y-1">
        <a routerLink="/dashboard" class="flex items-center px-3 py-2 rounded-lg text-sm font-medium hover:bg-gray-100">🏠 <span class="ml-2">Dashboard</span></a>
        <a routerLink="/cashier" class="flex items-center px-3 py-2 rounded-lg text-sm font-medium hover:bg-gray-100">💳 <span class="ml-2">Cajero</span></a>
        <a routerLink="/supervisor" class="flex items-center px-3 py-2 rounded-lg text-sm font-medium hover:bg-gray-100">👁️ <span class="ml-2">Supervisor</span></a>
        <a routerLink="/owner/settings" class="flex items-center px-3 py-2 rounded-lg text-sm font-medium hover:bg-gray-100">⚙️ <span class="ml-2">Configuración</span></a>
        <a routerLink="/perfil" class="flex items-center px-3 py-2 rounded-lg text-sm font-medium hover:bg-gray-100">🙍 <span class="ml-2">Perfil</span></a>
      </nav>
    </div>

    <!-- Topbar -->
    <div class="md:ml-64">
      <header class="h-16 bg-white border-b shadow-sm flex items-center px-4 md:px-8 sticky top-0 z-20">
        <button class="md:hidden p-2 rounded-md border" (click)="open.set(!open())">☰</button>
        <h1 class="ml-2 md:ml-0 text-lg font-semibold">Panel Principal</h1>
        <div class="ml-auto flex items-center gap-3">
          <a routerLink="/store-login" class="hidden sm:block text-sm text-slate-600 hover:text-slate-900">Seleccionar tienda</a>
          <a routerLink="/" class="text-sm text-rose-600 hover:text-rose-700">Cerrar sesión</a>
        </div>
      </header>

      <!-- Mobile drawer -->
      <div *ngIf="open()" class="md:hidden fixed inset-0 z-40">
        <div class="absolute inset-0 bg-black/40" (click)="open.set(false)"></div>
        <div class="absolute inset-y-0 left-0 w-72 bg-white shadow-xl p-4">
          <div class="h-12 flex items-center justify-between">
            <span class="text-lg font-semibold">Billiards Admin</span>
            <button class="p-2" (click)="open.set(false)">✕</button>
          </div>
          <nav class="mt-2 space-y-1">
            <a routerLink="/dashboard" (click)="open.set(false)" class="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-gray-100">Dashboard</a>
            <a routerLink="/cashier" (click)="open.set(false)" class="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-gray-100">Cajero</a>
            <a routerLink="/supervisor" (click)="open.set(false)" class="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-gray-100">Supervisor</a>
            <a routerLink="/owner/settings" (click)="open.set(false)" class="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-gray-100">Configuración</a>
            <a routerLink="/perfil" (click)="open.set(false)" class="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-gray-100">Perfil</a>
          </nav>
        </div>
      </div>

      <!-- Content -->
      <main class="p-4 md:p-8 space-y-8">
        <!-- KPI Cards with icon (Banknotes style) -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="bg-white rounded-xl shadow p-4">
            <div class="flex items-center gap-3">
              <div class="w-9 h-9 rounded-lg bg-[oklch(27.4%_0.006_286.033)] text-white flex items-center justify-center shadow">
                <span class="text-sm font-bold">$</span>
              </div>
              <div class="text-slate-500 text-sm">Ventas Hoy</div>
            </div>
            <div class="mt-3 text-2xl font-bold">$ 0</div>
          </div>
          <div class="bg-white rounded-xl shadow p-4">
            <div class="flex items-center gap-3">
              <div class="w-9 h-9 rounded-lg bg-[oklch(27.4%_0.006_286.033)] text-white flex items-center justify-center shadow">
                <span class="text-sm font-bold">$</span>
              </div>
              <div class="text-slate-500 text-sm">Mesas Ocupadas</div>
            </div>
            <div class="mt-3 text-2xl font-bold">0</div>
          </div>
          <div class="bg-white rounded-xl shadow p-4">
            <div class="flex items-center gap-3">
              <div class="w-9 h-9 rounded-lg bg-[oklch(27.4%_0.006_286.033)] text-white flex items-center justify-center shadow">
                <span class="text-sm font-bold">$</span>
              </div>
              <div class="text-slate-500 text-sm">Incidencias</div>
            </div>
            <div class="mt-3 text-2xl font-bold">0</div>
          </div>
          <div class="bg-white rounded-xl shadow p-4">
            <div class="flex items-center gap-3">
              <div class="w-9 h-9 rounded-lg bg-[oklch(27.4%_0.006_286.033)] text-white flex items-center justify-center shadow">
                <span class="text-sm font-bold">$</span>
              </div>
              <div class="text-slate-500 text-sm">Clientes Activos</div>
            </div>
            <div class="mt-3 text-2xl font-bold">0</div>
          </div>
        </div>

        <!-- Quick Actions -->
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <div class="bg-white rounded-xl shadow p-6">
            <div class="flex items-center gap-3 mb-2">
              <div class="w-9 h-9 rounded-lg bg-[oklch(27.4%_0.006_286.033)] text-white flex items-center justify-center shadow">
                <span class="text-sm font-bold">$</span>
              </div>
              <h2 class="text-base font-semibold">Operación</h2>
            </div>
            <div class="flex flex-wrap gap-3">
              <a routerLink="/cashier" class="inline-flex items-center px-4 py-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800">Abrir Cajero</a>
              <a routerLink="/supervisor" class="inline-flex items-center px-4 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500">Supervisor</a>
              <a routerLink="/store-login" class="inline-flex items-center px-4 py-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-500">Seleccionar Tienda</a>
            </div>
          </div>
          <div class="bg-white rounded-xl shadow p-6">
            <div class="flex items-center gap-3 mb-2">
              <div class="w-9 h-9 rounded-lg bg-[oklch(27.4%_0.006_286.033)] text-white flex items-center justify-center shadow">
                <span class="text-sm font-bold">$</span>
              </div>
              <h2 class="text-base font-semibold">Propietario</h2>
            </div>
            <div class="flex flex-wrap gap-3">
              <a routerLink="/owner/settings" class="inline-flex items-center px-4 py-2 rounded-lg bg-amber-500 text-white hover:bg-amber-400">Configurar Tarifas</a>
              <a routerLink="/features" class="inline-flex items-center px-4 py-2 rounded-lg bg-sky-500 text-white hover:bg-sky-400">Funciones</a>
            </div>
          </div>
          <div class="bg-white rounded-xl shadow p-6">
            <div class="flex items-center gap-3 mb-2">
              <div class="w-9 h-9 rounded-lg bg-[oklch(27.4%_0.006_286.033)] text-white flex items-center justify-center shadow">
                <span class="text-sm font-bold">$</span>
              </div>
              <h2 class="text-base font-semibold">Perfil</h2>
            </div>
            <div class="flex flex-wrap gap-3">
              <a routerLink="/perfil" class="inline-flex items-center px-4 py-2 rounded-lg bg-purple-600 text-white hover:bg-purple-500">Mi Perfil</a>
              <a routerLink="/" class="inline-flex items-center px-4 py-2 rounded-lg bg-rose-600 text-white hover:bg-rose-500">Cerrar sesión</a>
            </div>
          </div>
        </div>

        <!-- Tailwind-only notice -->
        <div class="rounded-xl border border-dashed p-4 text-sm text-slate-600 bg-white">
          Esta pantalla usa exclusivamente clases de Tailwind para replicar el diseño del dashboard.
        </div>
      </main>
    </div>
  </div>
  `
})
export class DashboardComponent {
  open = signal(false);
}
