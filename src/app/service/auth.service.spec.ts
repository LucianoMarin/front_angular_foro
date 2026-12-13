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
    service.setUsuario({ id: 8, usuario: 'luciano', rol: 'ADMIN' });

    expect(service.getToken()).toBe('jwt-token');
    expect(service.getUsuario()).toEqual({ id: 8, usuario: 'luciano', rol: 'ADMIN' });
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

  it('obtiene el ID de usuario desde el endpoint de usuarios', () => {
    service.login('luciano', 'password').subscribe();
    http.expectOne(`${environment.usuariosUrl}/auth/login`).flush({ token: 'jwt-token', rol: 'USUARIO' });

    const request = http.expectOne(`${environment.usuariosUrl}/usuarios`);
    expect(request.request.method).toBe('GET');
    request.flush([{ id: 3, usuario: 'luciano' }]);

    expect(service.getUsuario()).toEqual({ id: 3, usuario: 'luciano', rol: 'USUARIO' });
  });

  it('no establece el usuario cuando la búsqueda no encuentra coincidencias', () => {
    service.login('missing', 'password').subscribe();
    http.expectOne(`${environment.usuariosUrl}/auth/login`).flush({ token: 'jwt-token', rol: 'USUARIO' });
    http.expectOne(`${environment.usuariosUrl}/usuarios`).flush([{ id: 3, usuario: 'other' }]);

    expect(service.getUsuario()).toBeNull();
  });

  it('guarda el usuario sin ID cuando falla la búsqueda de identidad', () => {
    service.login('luciano', 'password').subscribe();
    http.expectOne(`${environment.usuariosUrl}/auth/login`).flush({ token: 'jwt-token', rol: 'USUARIO' });
    http.expectOne(`${environment.usuariosUrl}/usuarios`).error(new ProgressEvent('network error'));

    expect(service.getUsuario()).toEqual({ id: null, usuario: 'luciano', rol: 'USUARIO' });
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
