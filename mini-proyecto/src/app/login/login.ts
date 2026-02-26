// user.model.ts
export type UserRole = 'admin' | 'user' | 'owner';

export interface User {
  id: number;
  email: string;
  password: string;
  role: UserRole;
  profileImageUrl?: string;
  isEmailVerified?: boolean;
  emailVerifiedAt?: string; // ISO string
  reportPreference?: 'daily' | 'monthly' | 'none';
}