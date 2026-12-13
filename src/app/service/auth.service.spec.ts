import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { AuthService } from './auth.service';
import { environment } from '../environments/environment';

describe('Servicio de autenticación', () => {
  let service: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('guarda el token y el usuario, y expone la identidad actual', () => {
    expect(service.getToken()).toBeNull();
    expect(service.getUsuario()).toBeNull();
    expect(service.getUsuarioId()).toBeNull();
    expect(service.esAdmin()).toBe(false);
    expect(service.isLoggedIn()).toBe(false);

    service.setToken('jwt-token');
    service.setUsuario({ id: 8, usuario: 'luciano', rol: 'ROLE_ADMIN' });

    expect(service.getToken()).toBe('jwt-token');
    expect(service.getUsuario()).toEqual({ id: 8, usuario: 'luciano', rol: 'ROLE_ADMIN' });
    expect(service.getUsuarioId()).toBe(8);
    expect(service.esAdmin()).toBe(true);
    expect(service.isLoggedIn()).toBe(true);

    service.setUsuario({ id: 9, usuario: 'ana', rol: 'USUARIO' });
    expect(service.esAdmin()).toBe(false);
  });

  it('inicia sesión y guarda la identidad devuelta por la API', () => {
    service.login('luciano', 'password').subscribe();

    const request = http.expectOne(`${environment.usuariosUrl}/auth/login`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ username: 'luciano', password: 'password' });
    request.flush({ token: 'jwt-token', rol: 'ADMIN', id: 8, usuario: 'lucho' });

    expect(service.getToken()).toBe('jwt-token');
    expect(service.getUsuario()).toEqual({ id: 8, usuario: 'lucho', rol: 'ADMIN' });
  });

  it('espera a resolver la identidad antes de completar el inicio de sesión', () => {
    let loginCompleted = false;
    service.login('luciano', 'password').subscribe(() => {
      loginCompleted = true;
    });
    http.expectOne(`${environment.usuariosUrl}/auth/login`).flush({ token: 'jwt-token', rol: 'USUARIO' });

    const request = http.expectOne(`${environment.usuariosUrl}/usuarios`);
    expect(request.request.method).toBe('GET');
    expect(loginCompleted).toBe(false);
    request.flush([{ id: 3, usuario: 'luciano' }]);

    expect(loginCompleted).toBe(true);
    expect(service.getUsuario()).toEqual({ id: 3, usuario: 'luciano', rol: 'USUARIO' });
  });

  it('rechaza el inicio de sesión y borra el token si no puede resolver la identidad', () => {
    let message = '';
    service.login('missing', 'password').subscribe({ error: (error: Error) => (message = error.message) });
    http.expectOne(`${environment.usuariosUrl}/auth/login`).flush({ token: 'jwt-token', rol: 'USUARIO' });
    http.expectOne(`${environment.usuariosUrl}/usuarios`).flush([{ id: 3, usuario: 'other' }]);

    expect(message).toContain('No se pudo identificar al usuario');
    expect(service.getUsuario()).toBeNull();
    expect(service.getToken()).toBeNull();
  });

  it('rechaza el inicio de sesión si falla la búsqueda de identidad', () => {
    let message = '';
    service.login('luciano', 'password').subscribe({ error: (error: Error) => (message = error.message) });
    http.expectOne(`${environment.usuariosUrl}/auth/login`).flush({ token: 'jwt-token', rol: 'USUARIO' });
    http.expectOne(`${environment.usuariosUrl}/usuarios`).error(new ProgressEvent('network error'));

    expect(message).toBe('No se pudo obtener la identidad del usuario.');
    expect(service.getUsuario()).toBeNull();
    expect(service.getToken()).toBeNull();
  });

  it('devuelve el error de inicio de sesión o un mensaje alternativo', () => {
    let message = '';
    service.login('luciano', 'bad').subscribe({ error: (error: Error) => (message = error.message) });
    http.expectOne(`${environment.usuariosUrl}/auth/login`).flush(
      { error: 'Cuenta bloqueada' },
      { status: 401, statusText: 'Unauthorized' },
    );
    expect(message).toBe('Cuenta bloqueada');

    service.login('luciano', 'bad').subscribe({ error: (error: Error) => (message = error.message) });
    http.expectOne(`${environment.usuariosUrl}/auth/login`).flush(
      {},
      { status: 500, statusText: 'Server Error' },
    );
    expect(message).toBe('Error de autenticación');
  });

  it('borra la sesión guardada al cerrar sesión', () => {
    service.setToken('jwt-token');
    service.setUsuario({ id: 8, usuario: 'luciano', rol: 'ADMIN' });

    service.logout();

    expect(service.getToken()).toBeNull();
    expect(service.getUsuario()).toBeNull();
    expect(service.isLoggedIn()).toBe(false);
  });
});
