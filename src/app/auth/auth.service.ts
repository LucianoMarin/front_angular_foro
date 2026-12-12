import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap, catchError, throwError } from 'rxjs';
import { environment } from '.././environments/environment';

export interface UsuarioLogueado {
  id: number | null;
  usuario: string;
  rol: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly TOKEN_KEY = 'auth_token';
  private readonly USER_KEY = 'usuario';
  private http = inject(HttpClient);

  usuarioSignal = signal<UsuarioLogueado | null>(this.getUsuario());

  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  setToken(token: string): void {
    localStorage.setItem(this.TOKEN_KEY, token);
  }

  getUsuario(): UsuarioLogueado | null {
    const raw = localStorage.getItem(this.USER_KEY);
    return raw ? JSON.parse(raw) : null;
  }

  setUsuario(u: UsuarioLogueado): void {
    localStorage.setItem(this.USER_KEY, JSON.stringify(u));
    this.usuarioSignal.set(u);
  }

  getUsuarioId(): number | null {
    return this.getUsuario()?.id ?? null;
  }

  esAdmin(): boolean {
    const u = this.getUsuario();
    if (!u) return false;

    const rol = u.rol || '';
    return rol === 'ROL_ADMIN' || rol === 'ADMIN' || rol.includes('ADMIN');
  }

  isLoggedIn(): boolean {
    return !!this.getToken();
  }

  logout(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    this.usuarioSignal.set(null);
  }

  login(username: string, password: string): Observable<any> {
    return this.http
      .post<any>(
        `${environment.usuariosUrl}/auth/login`,
        { username, password }
      )
      .pipe(
        tap(res => {
          if (res && res.token) {
            this.setToken(res.token);
          } else {
            throw new Error('El backend no devolvió un token');
          }

          let nombreExtraido = username;
          try {
            const payload = JSON.parse(atob(res.token.split('.')[1]));
            nombreExtraido = payload.sub || payload.usuario || username;
          } catch (e) {
            console.warn('No se pudo decodificar el JWT, usando el nombre ingresado');
          }

          this.setUsuario({
            id: res.id ?? null,
            usuario: nombreExtraido,
            rol: res.rol || 'ROL_NORMAL'
          });
        }),
        catchError((err) => {
          const msg = err?.error?.error ?? 'Credenciales incorrectas';
          return throwError(() => new Error(msg));
        })
      );
  }
}