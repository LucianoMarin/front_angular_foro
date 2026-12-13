import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { UsuarioService } from './usuario';
import { environment } from '../environments/environment';

describe('Servicio de usuarios', () => {
  let service: UsuarioService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(UsuarioService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('consulta usuarios y roles', () => {
    expect(service).toBeTruthy();

    service.obtenerUsuarios().subscribe();
    const users = http.expectOne(`${environment.usuariosUrl}/usuarios`);
    expect(users.request.method).toBe('GET');
    users.flush([{ id: 1 }]);

    service.obtenerRoles().subscribe();
    const roles = http.expectOne(`${environment.usuariosUrl}/rol`);
    expect(roles.request.method).toBe('GET');
    roles.flush([{ id: 1 }]);
  });

  it('registra al usuario con el nombre sin espacios al inicio ni al final', () => {
    service.registrar({ usuario: '  luciano  ', nombre: 'ignored', password: 'secret' }).subscribe();

    const request = http.expectOne(`${environment.usuariosUrl}/usuarios/registrar`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ usuario: 'luciano', clave: 'secret', intento: 0 });
    request.flush({});
  });

  it.each([
    [{ nombre: '  Ana  ', password: 'secret' }, 'Ana'],
    [{ email: '  ana@example.com  ', password: 'secret' }, 'ana@example.com'],
    [{ password: 'secret' }, ''],
  ])('usa el siguiente campo disponible como nombre de usuario', (input, username) => {
    service.registrar(input).subscribe();
    const request = http.expectOne(`${environment.usuariosUrl}/usuarios/registrar`);
    expect(request.request.body.usuario).toBe(username);
    request.flush({});
  });

  it('actualiza y elimina un usuario por su ID', () => {
    service.actualizarUsuario(7, { usuario: 'ana', clave: 'secret' }).subscribe();
    const update = http.expectOne(`${environment.usuariosUrl}/usuarios/7`);
    expect(update.request.method).toBe('PUT');
    expect(update.request.body).toEqual({ usuario: 'ana', clave: 'secret' });
    update.flush({});

    service.eliminarUsuario(7).subscribe();
    const deletion = http.expectOne(`${environment.usuariosUrl}/usuarios/7`);
    expect(deletion.request.method).toBe('DELETE');
    deletion.flush(null);
  });
});
