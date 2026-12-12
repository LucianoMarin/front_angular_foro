import { Injectable, inject } from '@angular/core';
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
    return this.getUsuario()?.rol === 'ADMIN';
  }

  isLoggedIn(): boolean {
    return !!this.getToken();
  }

  logout(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
  }

  login(username: string, password: string): Observable<{ token: string; rol: string; id?: number; usuario?: string }> {
    return this.http
      .post<{ token: string; rol: string; id?: number; usuario?: string }>(
        `${environment.usuariosUrl}/auth/login`,
        { username, password }
      )
      .pipe(
        tap(res => {
          this.setToken(res.token);

          if (res.id != null) {
            this.setUsuario({
              id: res.id,
              usuario: res.usuario ?? username,
              rol: res.rol
            });
          } else {
            this.resolverUsuarioPorNombre(username, res.rol);
          }
        }),
        catchError((err) => {
          const msg = err?.error?.error ?? 'Error de autenticación';
          return throwError(() => new Error(msg));
        })
      );
  }

  private resolverUsuarioPorNombre(username: string, rol: string): void {
    this.http.get<any[]>(`${environment.usuariosUrl}/usuarios`).subscribe({
      next: (lista) => {
        const u = lista.find(x => x.usuario === username);
        if (u) {
          this.setUsuario({ id: u.id, usuario: u.usuario, rol });
        }
      },
      error: () => {
        this.setUsuario({ id: null, usuario: username, rol });
      }
    });
  }
}