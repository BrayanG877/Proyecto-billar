export type UserRole = 'admin' | 'user' | 'owner';

export interface User {
  id: number;
  email: string;
  password: string;
  role: UserRole;
  profileImageUrl?: string;
  // Nuevo: verificación de correo y preferencias de reporte
  isEmailVerified?: boolean;
  emailVerifiedAt?: string; // ISO string
  reportPreference?: 'daily' | 'monthly' | 'none';
}