import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';

// Mover la interfaz fuera del decorador para evitar error de decoradores
interface MediaItem { name:string; url:string; size:number; lastModified:string }

@Component({
  standalone: true,
  selector: 'app-supervisor',
  template: `
    <div class="min-h-screen w-full px-4 py-8 bg-gray-50">
      <div class="max-w-5xl mx-auto bg-white rounded-xl shadow border p-6">
        <h2 class="text-2xl font-bold mb-3">Supervisor</h2>
        <p class="text-sm text-gray-600 mb-4">Clips y evidencias</p>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="md:col-span-1">
            <h3 class="font-semibold mb-2">Filtros</h3>
            <div class="flex flex-wrap gap-2">
              <input type="text" placeholder="Prefijo (ej. 2025/12/)" [(ngModel)]="prefix" (input)="applyFilters()" class="w-full md:w-auto px-3 py-2 rounded-lg border focus:outline-none focus:ring focus:ring-indigo-200" />
              <select [(ngModel)]="type" (change)="applyFilters()" class="w-full md:w-auto px-3 py-2 rounded-lg border focus:outline-none focus:ring focus:ring-indigo-200">
                <option value="">Todos</option>
                <option value="clip">Clips</option>
                <option value="snapshot">Snapshots</option>
              </select>
            </div>
            <div class="mt-3">
              <h3 class="font-semibold mb-2">Ocupación</h3>
              <div class="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-2">
                <div class="bg-gray-50 rounded-lg border p-3" *ngFor="let m of ocupacion">
                  <div class="font-semibold">{{ m.nombre }}</div>
                  <div class="text-sm text-gray-600">Estado: {{ m.estado }}</div>
                </div>
              </div>
            </div>
          </div>
          <div class="md:col-span-2">
            <h3 class="font-semibold mb-2">Medios</h3>
            <div class="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3">
              <div class="bg-gray-50 rounded-lg border p-3" *ngFor="let item of items">
                <div class="font-semibold">{{ item.name }}</div>
                <div class="text-xs text-gray-600">{{ item.lastModified | date:'short' }} · {{ item.size | number }} bytes</div>
                <div class="mt-2">
                  <a class="inline-flex items-center px-3 py-1.5 rounded-lg bg-slate-900 text-white hover:bg-slate-800" [href]="item.url" target="_blank">Abrir</a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  imports: [CommonModule, FormsModule]
})
export class SupervisorComponent {
  private http = inject(HttpClient);
  items: MediaItem[] = [];
  prefix = '';
  type = '';
  ocupacion: Array<{ nombre:string; estado:string }> = [];

  ngOnInit() {
    this.loadMedia();
    this.loadOcupacion();
  }

  applyFilters() { this.loadMedia(); }

  loadMedia() {
    const params: any = {};
    if (this.prefix) params.prefix = this.prefix;
    if (this.type) params.type = this.type;
    this.http.get<{success:boolean; items:MediaItem[]}>('/api/supervisor/media', { params }).subscribe({
      next: (r) => { this.items = r.items || []; },
      error: () => { this.items = []; }
    });
  }

  loadOcupacion() {
    this.http.get<{success:boolean; mesas:any[]}>('/api/mesas').subscribe({
      next: (r) => { this.ocupacion = (r.mesas||[]).map((m:any)=>({ nombre:m.nombre, estado:m.estado })); },
      error: () => { this.ocupacion = []; }
    });
  }
}