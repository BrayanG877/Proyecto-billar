export type MesaEstado = 'libre' | 'ocupada' | 'mantenimiento';
export type MesaTipo = 'pool' | 'tres_bandas' | 'snooker';

export interface Mesa {
  id: number;
  nombre: string;
  tipo: MesaTipo;
  estado: MesaEstado;
  tarifaBase: number; // precio base por hora
  fraccionMinutos: 15 | 30; // unidad de cobro
}

export interface Sesion {
  id: number;
  mesaId: number;
  inicio: string; // ISO
  fin?: string; // ISO
  duracionRealMin?: number;
  minutosContratados?: number;
  empleadoApertura: string;
  empleadoCierre?: string;
  clienteNombre?: string;
  metodoPago?: 'efectivo' | 'transferencia' | 'qr';
  total?: number;
  estado: 'abierta' | 'cerrada';
}

export interface Producto {
  id: number;
  nombre: string;
  precio: number;
  categoria: 'bebida' | 'accesorio' | 'alquiler';
  stock?: number;
}

export interface VentaLinea {
  productoId: number;
  nombre: string;
  cantidad: number;
  precioUnit: number;
}

export interface Venta {
  id: number;
  sesionId?: number; // vinculada a sesión de mesa
  lineas: VentaLinea[];
  total: number;
  fecha: string; // ISO
}

export interface Promocion {
  id: number;
  descripcion: string;
  tipo: 'porcentaje' | 'combo';
  porcentaje?: number; // ej: 10
  comboMinutos?: number; // ej: 120
  comboExtra?: string; // ej: 'bebida'
  horario: { diaSemana?: number[]; inicio?: string; fin?: string };
}

export interface Incidencia {
  id: number;
  mesaId: number;
  descripcion: string;
  severidad: 'baja' | 'media' | 'alta';
  fecha: string; // ISO
  fotos?: string[]; // urls Blob
}

export interface Auditoria {
  id: number;
  entidad: 'sesion' | 'tarifa' | 'venta' | 'promocion';
  entidadId: number;
  accion: 'crear' | 'actualizar' | 'eliminar' | 'extender' | 'cerrar' | 'anular';
  detalle?: string;
  usuarioEmail: string;
  fecha: string; // ISO
}