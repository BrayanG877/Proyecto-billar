// Servicio de usuarios limpio, listo para integración con Azure
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { UserRole } from './user.model';
import { Observable } from 'rxjs';
import { environment } from '../environments/environment';

@Injectable({ providedIn: 'root' })
export class UserService {
  private apiUrl = environment.apiBaseUrl || 'http://localhost:3000';

  constructor(private http: HttpClient) {}

  register(email: string, password: string, role: UserRole, adminPassword?: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/api/register`, { email, password, role, adminPassword });
  }

  registerWithPhoto(formData: FormData): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/api/register`, formData);
  }

  login(email: string, password: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/login`, { email, password });
  }

  getUsers(): Observable<{ success: boolean; users: Array<{ email: string; role: UserRole }> }> {
    return this.http.get<{ success: boolean; users: Array<{ email: string; role: UserRole }> }>(`${this.apiUrl}/api/users`);
  }

  updatePhoto(email: string, file: File): Observable<any> {
    const fd = new FormData();
    fd.append('photo', file, file.name);
    return this.http.put<any>(`${this.apiUrl}/api/users/${encodeURIComponent(email)}/photo`, fd);
  }

  deletePhoto(email: string): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/api/users/${encodeURIComponent(email)}/photo`);
  }
}
