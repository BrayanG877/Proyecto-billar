import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

@Component({
  standalone: true,
  selector: 'app-owner-dashboard',
  template: `
    <div class="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div class="bg-white rounded-xl shadow p-6 max-w-xl w-full">
        <h2 class="text-xl font-semibold mb-3">Panel de Propietario</h2>
        <p class="text-slate-600 mb-4">Selecciona el modo:</p>
        <div class="flex flex-wrap gap-3">
          <button class="inline-flex items-center px-4 py-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800" (click)="go('cashier')">Modo Cajero</button>
          <button class="inline-flex items-center px-4 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500" (click)="go('supervisor')">Modo Supervisor</button>
          <button class="inline-flex items-center px-4 py-2 rounded-lg bg-amber-500 text-white hover:bg-amber-400" (click)="go('owner/settings')">Configurar tarifas y promociones</button>
        </div>
      </div>
    </div>
  `,
  imports: [CommonModule]
})
export class OwnerDashboardComponent {
  constructor(private router: Router) {}
  go(path: string) {
    this.router.navigate([path]);
  }
}