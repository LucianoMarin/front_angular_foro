import { HttpHandlerFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from '../service/auth.service';

describe('Interceptor de autenticación', () => {
  function forwardedRequest(url: string, token: string | null): HttpRequest<unknown> {
    let forwarded: HttpRequest<unknown> | undefined;
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { getToken: () => token } }],
    });

    const next: HttpHandlerFn = (request) => {
      forwarded = request;
      return of(new HttpResponse({ status: 200 }));
    };

    TestBed.runInInjectionContext(() => {
      authInterceptor(new HttpRequest('GET', url), next).subscribe();
    });

    if (!forwarded) {
      throw new Error('The interceptor did not forward the request.');
    }
    return forwarded;
  }

  it.each(['/usuarios', '/publicaciones', '/comentarios', '/moderacion'])(
    'agrega el token de acceso a las solicitudes de %s',
    (url) => {
      const request = forwardedRequest(url, 'jwt-token');
      expect(request.headers.get('Authorization')).toBe('Bearer jwt-token');
    },
  );

  it('no agrega el token a las solicitudes de inicio de sesión', () => {
    const request = forwardedRequest('/usuarios/auth/login', 'jwt-token');
    expect(request.headers.has('Authorization')).toBe(false);
  });

  it('no agrega el token cuando el usuario no inició sesión', () => {
    const request = forwardedRequest('/usuarios', null);
    expect(request.headers.has('Authorization')).toBe(false);
  });

  it('no agrega el token a direcciones que no corresponden a la API', () => {
    const request = forwardedRequest('/health', 'jwt-token');
    expect(request.headers.has('Authorization')).toBe(false);
  });
});
