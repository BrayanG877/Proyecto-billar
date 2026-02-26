import { Injectable } from '@angular/core';
import { UserRole } from './user.model';

export interface SessionUser {
  email: string;
  role: UserRole;
  profileImageUrl?: string | null;
}

export interface SessionStore {
  id: number;
  name: string;
}

@Injectable({ providedIn: 'root' })
export class UserSessionService {
  private currentUser: SessionUser | null = null;
  private currentStore: SessionStore | null = null;

  setUser(user: SessionUser) {
    if (user) {
      if (!user.profileImageUrl) {
        user.profileImageUrl = '/assets/default-profile.png';
      }
    }
    this.currentUser = user;
  }

  getUser(): SessionUser | null { return this.currentUser; }

  clearUser() { this.currentUser = null; }

  setStore(store: SessionStore) {
    this.currentStore = store;
  }

  getStore(): SessionStore | null { return this.currentStore; }

  clearStore() { this.currentStore = null; }
}

