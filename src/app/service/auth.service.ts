import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, of, switchMap, map, catchError, throwError } from 'rxjs';
import { environment } from '.././environments/environment';

export interface UsuarioLogueado {
  id: number | null;
  usuario: string;
  rol: string;
}

interface UsuarioApi {
  id: number;
  usuario: string;
}

interface LoginResponse {
  token: string;
  rol: string;
  id?: number;
  usuario?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly TOKEN_KEY = 'auth_token';
  private readonly USER_KEY = 'usuario';
  private http = inject(HttpClient);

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
  }

  getUsuarioId(): number | null {
    return this.getUsuario()?.id ?? null;
  }

  esAdmin(): boolean {
    const rol = this.getUsuario()?.rol?.trim().toUpperCase();
    return ['ADMIN', 'ROL_ADMIN', 'ROLE_ADMIN', 'ADMINISTRADOR', 'ROL_ADMINISTRADOR', 'ROLE_ADMINISTRADOR'].includes(
      rol ?? ''
    );
  }

  isLoggedIn(): boolean {
    return !!this.getToken();
  }

  logout(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
  }

  login(username: string, password: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${environment.usuariosUrl}/auth/login`, { username, password })
      .pipe(
        switchMap((res) => {
          if (!res?.token) {
            return throwError(() => new Error('El backend no devolvió un token'));
          }

          this.setToken(res.token);

          if (res.id != null) {
            this.setUsuario({
              id: res.id,
              usuario: res.usuario ?? username,
              rol: res.rol
            });
            return of(res);
          }

          return this.http.get<UsuarioApi[]>(`${environment.usuariosUrl}/usuarios`).pipe(
            map((usuarios) => {
              const usuario = usuarios.find((candidate) => candidate.usuario === username);
              if (!usuario) {
                throw new Error('No se pudo identificar al usuario después del inicio de sesión.');
              }

              this.setUsuario({ id: usuario.id, usuario: usuario.usuario, rol: res.rol });
              return res;
            }),
            catchError((err: unknown) => {
              this.logout();
              return throwError(() => err instanceof Error
                ? err
                : new Error('No se pudo obtener la identidad del usuario.'));
            })
          );
        }),
        catchError((err: unknown) => {
          const msg = err instanceof HttpErrorResponse
            ? err.error?.error ?? err.error?.message ?? 'Error de autenticación'
            : err instanceof Error ? err.message : 'Error de autenticación';
          return throwError(() => new Error(msg));
        })
      );
  }
}