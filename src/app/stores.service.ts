import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../environments/environment';

@Injectable({ providedIn: 'root' })
export class StoresService {
  private apiUrl = environment.apiBaseUrl || 'http://localhost:3000';

  constructor(private http: HttpClient) {}

  getStores(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/api/stores`);
  }

  storeLogin(body: { storeId?: number; name?: string; password: string }): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/api/store-login`, body);
  }

  registerConfig(payload: {
    name: string;
    password: string;
    defaultFraccionMinutos?: 15|30;
    tables: Array<{ tipo: 'pool'|'tres_bandas'|'snooker'; cantidad: number; tarifaBase?: number; fraccionMinutos?: 15|30; nombres?: string[] }>;
  }): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/api/stores/register-config`, payload);
  }
}
