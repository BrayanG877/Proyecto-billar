import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { UserSessionService } from './user-session.service';

type MesaEstado = 'libre'|'ocupada'|'mantenimiento';
type MesaTipo = 'pool'|'tres_bandas'|'snooker';
interface Mesa { id:number; nombre:string; tipo:MesaTipo; estado:MesaEstado; }
interface Producto { id:number; nombre:string; precio:number; favorito?:boolean; }
interface LineaVenta { productoId:number; nombre:string; cantidad:number; precio:number; }

@Component({
  standalone: true,
  selector: 'app-cashier',
  template: `
  <div class="min-h-screen bg-gray-50 p-6">
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <!-- Mesas -->
      <div class="bg-white rounded-xl shadow p-4">
        <h3 class="text-lg font-semibold mb-2">Mesas</h3>
        <!-- Vista especial si solo hay una mesa -->
        <div *ngIf="mesas.length === 1; else variasMesas">
          <div class="rounded-lg border p-3">
            <div class="font-semibold">{{mesas[0].nombre}} · {{mesas[0].tipo}}</div>
            <div class="text-sm">Estado:
              <span [class.text-green-600]="mesas[0].estado==='libre'" [class.text-yellow-600]="mesas[0].estado==='ocupada'" [class.text-rose-600]="mesas[0].estado==='mantenimiento'">{{mesas[0].estado}}</span>
            </div>
            <div class="flex gap-2 mt-2">
              <button class="px-3 py-1 rounded-lg bg-slate-900 text-white hover:bg-slate-800" (click)="abrir(mesas[0])" [disabled]="mesas[0].estado!=='libre' || loading">Abrir</button>
              <button class="px-3 py-1 rounded-lg bg-slate-900 text-white hover:bg-slate-800" (click)="extenderMesa(mesas[0])" [disabled]="mesas[0].estado!=='ocupada' || loading">Extender</button>
              <button class="px-3 py-1 rounded-lg bg-slate-900 text-white hover:bg-slate-800" (click)="cerrarMesa(mesas[0])" [disabled]="mesas[0].estado!=='ocupada' || loading">Cerrar</button>
            </div>
          </div>
        </div>
        <ng-template #variasMesas>
          <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            <div class="rounded-lg border p-3" *ngFor="let m of mesas">
              <div class="font-semibold">{{m.nombre}} · {{m.tipo}}</div>
              <div class="text-sm">Estado:
                <span [class.text-green-600]="m.estado==='libre'" [class.text-yellow-600]="m.estado==='ocupada'" [class.text-rose-600]="m.estado==='mantenimiento'">{{m.estado}}</span>
              </div>
              <div class="flex gap-2 mt-2">
                <button class="px-3 py-1 rounded-lg bg-slate-900 text-white hover:bg-slate-800" (click)="abrir(m)" [disabled]="m.estado!=='libre' || loading">Abrir</button>
                <button class="px-3 py-1 rounded-lg bg-slate-900 text-white hover:bg-slate-800" (click)="extenderMesa(m)" [disabled]="m.estado!=='ocupada' || loading">Extender</button>
                <button class="px-3 py-1 rounded-lg bg-slate-900 text-white hover:bg-slate-800" (click)="cerrarMesa(m)" [disabled]="m.estado!=='ocupada' || loading">Cerrar</button>
              </div>
            </div>
          </div>
          <div class="mt-3 flex gap-2 flex-wrap">
            <button class="px-3 py-1 rounded-lg bg-slate-900 text-white hover:bg-slate-800" (click)="extender()">Extender</button>
            <button class="px-3 py-1 rounded-lg bg-slate-900 text-white hover:bg-slate-800" (click)="cerrarYCobrar()">Cerrar y cobrar</button>
          </div>
        </ng-template>
      </div>

      <!-- Productos -->
      <div class="bg-white rounded-xl shadow p-4">
        <h3 class="text-lg font-semibold mb-2">Productos</h3>
        <input type="text" placeholder="Buscar producto" (input)="onBuscar($event)" class="w-full rounded-lg border border-slate-300 bg-white text-slate-900 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-slate-900 mb-2" />
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
          <button *ngFor="let p of productosFiltrados" class="px-3 py-2 rounded-lg bg-white text-slate-900 border hover:bg-slate-50 shadow-sm" (click)="agregarProducto(p)">
            {{ p.nombre }} · $ {{ p.precio }}
          </button>
        </div>
      </div>

      <!-- Ticket -->
      <div class="bg-white rounded-xl shadow p-4">
        <h3 class="text-lg font-semibold mb-2">Ticket</h3>
        <div *ngIf="ticket.length===0" class="text-slate-500">Sin ítems</div>
        <div *ngFor="let l of ticket" class="flex justify-between gap-2 my-1">
          <div>{{ l.nombre }} x{{ l.cantidad }}</div>
          <div>$ {{ l.precio * l.cantidad }}</div>
        </div>
        <hr class="my-2" />
        <div class="flex justify-between font-semibold">
          <div>Total</div>
          <div>$ {{ total }}</div>
        </div>
        <div class="mt-3 flex gap-2 flex-wrap">
          <button class="px-3 py-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800" (click)="cobrar('efectivo')" [disabled]="ticket.length===0 || loading">Cobrar efectivo</button>
          <button class="px-3 py-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800" (click)="cobrar('transferencia')" [disabled]="ticket.length===0 || loading">Cobrar transferencia</button>
          <button class="px-3 py-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800" (click)="cobrar('qr')" [disabled]="ticket.length===0 || loading">Cobrar QR</button>
        </div>
      </div>
    </div>
  </div>
  `,
  imports: [CommonModule, FormsModule]
})
export class CashierComponent {
  private http = inject(HttpClient);
  private session = inject(UserSessionService);
  // Use actual service via import – patched below
  // import { UserSessionService } from './user-session.service'; and inject(UserSessionService)
  loading = false;
  mesas: Mesa[] = [];
  productos: Producto[] = [];
  productosFiltrados: Producto[] = [];
  ticket: LineaVenta[] = [];
  total = 0;
  q = '';

  ngOnInit() {
    this.refreshMesas();
    this.refreshProductos();
  }

  refreshMesas() {
    const storeId = (this as any).session?.getStore?.()?.id;
    const url = storeId ? `/api/mesas?storeId=${storeId}` : '/api/mesas';
    this.http.get<{success:boolean; mesas:Mesa[]}>(url).subscribe({
      next: (r) => { this.mesas = r.mesas || []; },
      error: () => { this.mesas = []; }
    });
  }
  refreshProductos() {
    this.http.get<{success:boolean; productos:Producto[]}>('/api/productos').subscribe({
      next: (r) => { this.productos = r.productos || []; this.productosFiltrados = this.productos.slice(); },
      error: () => { this.productos = []; this.productosFiltrados = []; }
    });
  }

  onBuscar(ev: any) {
    const q = (ev?.target?.value || '').toLowerCase();
    this.q = q;
    this.productosFiltrados = this.productos.filter(p => p.nombre.toLowerCase().includes(q));
  }

  agregarProducto(p: Producto) {
    const existente = this.ticket.find(l => l.productoId === p.id);
    if (existente) existente.cantidad += 1; else this.ticket.push({ productoId:p.id, nombre:p.nombre, cantidad:1, precio:p.precio });
    this.recalc();
  }
  recalc() { this.total = this.ticket.reduce((sum, l) => sum + l.precio * l.cantidad, 0); }

  abrir(m: Mesa) {
    if (this.loading || m.estado !== 'libre') return;
    this.loading = true;
    this.http.post('/api/sesiones', { mesaId: m.id }).subscribe({
      next: () => { this.loading = false; this.refreshMesas(); },
      error: () => { this.loading = false; }
    });
  }
  extenderMesa(m: Mesa) {
    if (this.loading || m.estado !== 'ocupada') return;
    this.loading = true;
    const minutos = 15;
    this.http.get<{success:boolean; sesion:{id:number}}>(`/api/sesiones/abierta?mesaId=${m.id}`).subscribe({
      next: (r) => {
        const sesionId = r?.sesion?.id;
        if (!sesionId) { this.loading = false; return; }
        this.http.post(`/api/sesiones/${sesionId}/extend`, { minutos }).subscribe({
          next: () => { this.loading = false; },
          error: () => { this.loading = false; }
        });
      },
      error: () => { this.loading = false; }
    });
  }
  cerrarMesa(m: Mesa) {
    if (this.loading || m.estado !== 'ocupada') return;
    this.loading = true;
    this.http.get<{success:boolean; sesion:{id:number}}>(`/api/sesiones/abierta?mesaId=${m.id}`).subscribe({
      next: (r) => {
        const sesionId = r?.sesion?.id;
        if (!sesionId) { this.loading = false; return; }
        this.http.post(`/api/sesiones/${sesionId}/cerrar`, { empleadoCierre: 'cajero', metodoPago: 'efectivo' }).subscribe({
          next: () => { this.loading = false; this.refreshMesas(); },
          error: () => { this.loading = false; }
        });
      },
      error: () => { this.loading = false; }
    });
  }

  cobrar(metodo: 'efectivo'|'transferencia'|'qr') {
    if (this.loading || this.ticket.length === 0) return;
    this.loading = true;
    const lineas = this.ticket.map(l => ({ productoId: l.productoId, nombre: l.nombre, cantidad: l.cantidad, precio: l.precio }));
    this.http.post('/api/ventas', { sesionId: null, metodo, lineas }).subscribe({
      next: () => { this.loading = false; this.ticket = []; this.recalc(); },
      error: () => { this.loading = false; }
    });
  }

  // Botones globales del template: realizar acción sobre la primera mesa ocupada
  extender() {
    const ocupada = this.mesas.find(m => m.estado === 'ocupada');
    if (ocupada) this.extenderMesa(ocupada);
  }

  cerrarYCobrar() {
    const ocupada = this.mesas.find(m => m.estado === 'ocupada');
    if (ocupada) this.cerrarMesa(ocupada);
    if (this.ticket.length > 0) this.cobrar('efectivo');
  }
}