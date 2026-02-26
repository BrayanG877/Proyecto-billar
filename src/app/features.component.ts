import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-features',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="min-h-screen bg-neutral-50 dark:bg-slate-900 px-4 py-10">
      <div class="max-w-3xl mx-auto">
        <div class="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm p-6">
          <h2 class="text-2xl font-semibold text-slate-900 dark:text-slate-100 mb-4">Funciones disponibles</h2>
          <ul class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <li>
              <a routerLink="/owner" class="block rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-3 font-medium text-center">Panel del Propietario</a>
            </li>
            <li>
              <a routerLink="/owner/settings" class="block rounded-lg bg-slate-700 hover:bg-slate-600 text-white px-4 py-3 font-medium text-center">Ajustes del Propietario</a>
            </li>
            <li>
              <a routerLink="/cashier" class="block rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-3 font-medium text-center">Cajero</a>
            </li>
            <li>
              <a routerLink="/supervisor" class="block rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 text-white px-4 py-3 font-medium text-center">Supervisor</a>
            </li>
          </ul>
        </div>
      </div>
    </div>
  `,
  styles: []
})
export class FeaturesComponent {}
