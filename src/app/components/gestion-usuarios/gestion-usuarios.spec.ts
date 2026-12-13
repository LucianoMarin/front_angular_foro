import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../service/auth.service';
import { GestionUsuariosComponent } from './gestion-usuarios';

describe('Gestión de usuarios', () => {
  let component: GestionUsuariosComponent;
  let fixture: ComponentFixture<GestionUsuariosComponent>;
  let http: { get: ReturnType<typeof vi.fn>; put: ReturnType<typeof vi.fn>; delete: ReturnType<typeof vi.fn> };
  let auth: { getUsuario: ReturnType<typeof vi.fn> };

  const usuario = (nombre: string, intento = 0) => ({
    id: 2,
    usuario: nombre,
    intento,
    rol: { id: 1, nombre: 'USUARIO' },
  });

  beforeEach(async () => {
    http = { get: vi.fn(), put: vi.fn(), delete: vi.fn() };
    auth = { getUsuario: vi.fn(() => ({ id: 1, usuario: 'admin', rol: 'ADMIN' })) };

    await TestBed.configureTestingModule({
      imports: [GestionUsuariosComponent],
      providers: [
        { provide: HttpClient, useValue: http },
        { provide: AuthService, useValue: auth },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(GestionUsuariosComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => vi.unstubAllGlobals());

  it('carga los usuarios al iniciar', () => {
    http.get.mockReturnValue(of([usuario('ana')]));

    component.ngOnInit();

    expect(component.usuarios()).toEqual([usuario('ana')]);
    expect(component.cargando()).toBe(false);
    expect(component.mensaje()).toBe('');
  });

  it('informa si ocurre un error al cargar los usuarios', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    http.get.mockReturnValue(throwError(() => ({ status: 503 })));

    component.cargarUsuarios();

    expect(component.usuarios()).toEqual([]);
    expect(component.cargando()).toBe(false);
    expect(component.mensaje()).toContain('503');
  });

  it('impide cambiar el rol del usuario actual', () => {
    const alert = vi.fn();
    vi.stubGlobal('alert', alert);

    component.cambiarRol(usuario('admin'), 'ROL_ADMIN');

    expect(alert).toHaveBeenCalledOnce();
    expect(http.put).not.toHaveBeenCalled();
  });

  it('cambia el rol de otro usuario y actualiza la lista', () => {
    http.put.mockReturnValue(of({}));
    const reload = vi.spyOn(component, 'cargarUsuarios').mockImplementation(() => {});

    component.cambiarRol(usuario('ana'), 'ROL_ADMIN');

    expect(http.put).toHaveBeenCalledWith(
      '/usuarios/2',
      { usuario: 'ana', intento: 0, rol: { id: 2, nombre: 'ROL_ADMIN' } },
    );
    expect(component.mensaje()).toBe('Rol de ana actualizado.');
    expect(reload).toHaveBeenCalledOnce();
  });

  it('informa si ocurre un error al cambiar el rol', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    http.put.mockReturnValue(throwError(() => new Error('failed')));

    component.cambiarRol(usuario('ana'), 'USUARIO');

    expect(component.mensaje()).toBe('Error al actualizar el rol.');
  });

  it('impide bloquear al usuario actual', () => {
    const alert = vi.fn();
    vi.stubGlobal('alert', alert);

    component.cambiarEstado(usuario('admin'));

    expect(alert).toHaveBeenCalledOnce();
    expect(http.put).not.toHaveBeenCalled();
  });

  it.each<[number, number]>([
    [0, 3],
    [3, 0],
  ])('cambia los intentos de inicio de sesión de %i a %i', (intento, nuevoIntento) => {
    http.put.mockReturnValue(of({}));
    const reload = vi.spyOn(component, 'cargarUsuarios').mockImplementation(() => {});

    component.cambiarEstado(usuario('ana', intento));

    expect(http.put).toHaveBeenCalledWith(
      '/usuarios/2',
      { usuario: 'ana', intento: nuevoIntento, rol: { id: 1, nombre: 'USUARIO' } },
    );
    expect(component.mensaje()).toBe('Estado de ana actualizado.');
    expect(reload).toHaveBeenCalledOnce();
  });

  it('informa si ocurre un error al cambiar el estado de bloqueo', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    http.put.mockReturnValue(throwError(() => new Error('failed')));

    component.cambiarEstado(usuario('ana'));

    expect(component.mensaje()).toBe('Error al cambiar el estado.');
  });

  it('elimina un usuario solo después de confirmar', () => {
    const confirm = vi.fn(() => false);
    vi.stubGlobal('confirm', confirm);

    component.eliminarUsuario(2);

    expect(confirm).toHaveBeenCalledOnce();
    expect(http.delete).not.toHaveBeenCalled();
  });

  it('confirma la eliminación del usuario', () => {
    vi.stubGlobal('confirm', vi.fn(() => true));
    http.delete.mockReturnValue(of({}));
    const reload = vi.spyOn(component, 'cargarUsuarios').mockImplementation(() => {});

    component.eliminarUsuario(2);

    expect(http.delete).toHaveBeenCalledWith('/usuarios/2');
    expect(component.mensaje()).toBe('Usuario eliminado correctamente.');
    expect(reload).toHaveBeenCalledOnce();
  });

  it('informa si ocurre un error al eliminar un usuario', () => {
    vi.stubGlobal('confirm', vi.fn(() => true));
    http.delete.mockReturnValue(throwError(() => new Error('failed')));

    component.eliminarUsuario(2);

    expect(component.mensaje()).toBe('Error al eliminar el usuario.');
  });
});
