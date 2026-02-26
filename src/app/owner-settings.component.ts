import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';

interface Settings {
  tarifaPoolHora: number;
  tarifaTresBandasHora: number;
  tarifaSnookerHora: number;
  fraccionMinutos: 15 | 30;
  redondeoPolitica: 'a15' | 'tolerancia5';
  promoLunesAntes5pmPct: number; // ej: 10
  precioNocturnoPct: number; // recargo nocturno ej: 20
  comboHoras: number; // ej: 120
  comboExtra: string; // ej: 'bebida'
}

@Component({
  standalone: true,
  selector: 'app-owner-settings',
  template: `
    <div class="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div class="bg-white rounded-xl shadow p-6 max-w-3xl w-full">
        <h2 class="text-xl font-semibold mb-4">Configuración de tarifas y promociones</h2>
        <form (ngSubmit)="save()" class="grid gap-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <label class="block text-sm font-medium text-slate-700">Tarifa Pool / hora
              <input type="number" [(ngModel)]="cfg.tarifaPoolHora" name="pool" class="mt-1 w-full rounded-lg border border-slate-300 bg-white text-slate-900 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-slate-900"/>
            </label>
            <label class="block text-sm font-medium text-slate-700">Tarifa 3 bandas / hora
              <input type="number" [(ngModel)]="cfg.tarifaTresBandasHora" name="tres" class="mt-1 w-full rounded-lg border border-slate-300 bg-white text-slate-900 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-slate-900"/>
            </label>
            <label class="block text-sm font-medium text-slate-700">Tarifa Snooker / hora
              <input type="number" [(ngModel)]="cfg.tarifaSnookerHora" name="snooker" class="mt-1 w-full rounded-lg border border-slate-300 bg-white text-slate-900 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-slate-900"/>
            </label>
            <label class="block text-sm font-medium text-slate-700">Fracción minutos
              <select [(ngModel)]="cfg.fraccionMinutos" name="frac" class="mt-1 w-full rounded-lg border border-slate-300 bg-white text-slate-900 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-slate-900">
                <option [value]="15">15</option>
                <option [value]="30">30</option>
              </select>
            </label>
            <label class="block text-sm font-medium text-slate-700">Política de redondeo
              <select [(ngModel)]="cfg.redondeoPolitica" name="round" class="mt-1 w-full rounded-lg border border-slate-300 bg-white text-slate-900 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-slate-900">
                <option value="a15">Redondeo a 15 min</option>
                <option value="tolerancia5">Cobro completo si supera 5 min</option>
              </select>
            </label>
            <label class="block text-sm font-medium text-slate-700">Promo Lunes &lt; 5pm (%)
              <input type="number" [(ngModel)]="cfg.promoLunesAntes5pmPct" name="promo" class="mt-1 w-full rounded-lg border border-slate-300 bg-white text-slate-900 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-slate-900"/>
            </label>
            <label class="block text-sm font-medium text-slate-700">Recargo nocturno (%)
              <input type="number" [(ngModel)]="cfg.precioNocturnoPct" name="noct" class="mt-1 w-full rounded-lg border border-slate-300 bg-white text-slate-900 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-slate-900"/>
            </label>
            <label class="block text-sm font-medium text-slate-700">Combo horas (min)
              <input type="number" [(ngModel)]="cfg.comboHoras" name="comboH" class="mt-1 w-full rounded-lg border border-slate-300 bg-white text-slate-900 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-slate-900"/>
            </label>
            <label class="block text-sm font-medium text-slate-700">Combo extra
              <input type="text" [(ngModel)]="cfg.comboExtra" name="comboE" class="mt-1 w-full rounded-lg border border-slate-300 bg-white text-slate-900 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-slate-900"/>
            </label>
          </div>
          <div class="flex gap-3 mt-2">
            <button class="inline-flex items-center px-4 py-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800" type="submit">Guardar</button>
            <button class="inline-flex items-center px-4 py-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800" type="button" (click)="resetDefault()">Reset</button>
          </div>
          <div *ngIf="message" class="text-sm text-slate-700 mt-2">{{message}}</div>
        </form>
      </div>
    </div>
  `,
  imports: [CommonModule, FormsModule],
})
export class OwnerSettingsComponent {
  cfg: Settings = {
    tarifaPoolHora: 12000,
    tarifaTresBandasHora: 15000,
    tarifaSnookerHora: 20000,
    fraccionMinutos: 30,
    redondeoPolitica: 'a15',
    promoLunesAntes5pmPct: 10,
    precioNocturnoPct: 20,
    comboHoras: 120,
    comboExtra: 'bebida',
  };
  message = '';
  constructor(private http: HttpClient) {}
  ngOnInit() { this.http.get<any>('/api/settings').subscribe({ next: r => { if (r?.settings) this.cfg = r.settings; }, error: () => {} }); }
  save() {
    this.http.post<any>('/api/settings', this.cfg).subscribe({ next: r => { this.message = 'Guardado'; setTimeout(()=> this.message='', 3000); }, error: () => { this.message = 'Error guardando'; setTimeout(()=> this.message='', 3000); } });
  }
  resetDefault() { this.cfg = { tarifaPoolHora:12000, tarifaTresBandasHora:15000, tarifaSnookerHora:20000, fraccionMinutos:30, redondeoPolitica:'a15', promoLunesAntes5pmPct:10, precioNocturnoPct:20, comboHoras:120, comboExtra:'bebida' }; }
}