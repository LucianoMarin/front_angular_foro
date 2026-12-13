import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../service/auth.service';
import { environment } from '../../environments/environment';
import { PerfilComponent } from './perfil';

describe('Perfil', () => {
  let component: PerfilComponent;
  let fixture: ComponentFixture<PerfilComponent>;
  let auth: { getUsuario: ReturnType<typeof vi.fn>; setUsuario: ReturnType<typeof vi.fn> };
  let router: { navigate: ReturnType<typeof vi.fn> };
  let http: { put: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    auth = { getUsuario: vi.fn(), setUsuario: vi.fn() };
    router = { navigate: vi.fn() };
    http = { put: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [PerfilComponent],
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: router },
        { provide: HttpClient, useValue: http },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PerfilComponent);
    component = fixture.componentInstance;
  });

  it('redirige al inicio de sesión si no hay un usuario autenticado', () => {
    auth.getUsuario.mockReturnValue(null);
    component.ngOnInit();

    expect(component).toBeTruthy();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('carga el nombre del usuario autenticado', () => {
    auth.getUsuario.mockReturnValue({ id: 1, usuario: 'luciano', rol: 'USUARIO' });
    component.ngOnInit();

    expect(component.form.controls.nombre.value).toBe('luciano');
  });

  it('no guarda un perfil inválido', () => {
    component.guardar();

    expect(http.put).not.toHaveBeenCalled();
    expect(component.guardado).toBe(false);
  });

  it('requiere un usuario autenticado para guardar los cambios', () => {
    auth.getUsuario.mockReturnValue(null);
    component.form.controls.nombre.setValue('Luciano');

    component.guardar();

    expect(component.mensaje).toBe('No hay usuario logueado.');
    expect(http.put).not.toHaveBeenCalled();
  });

  it('actualiza el perfil y los datos guardados después de una solicitud exitosa', () => {
    const user = { id: 1, usuario: 'luciano', rol: 'USUARIO' };
    auth.getUsuario.mockReturnValue(user);
    http.put.mockReturnValue(of({}));
    component.form.controls.nombre.setValue('nuevo');

    component.guardar();

    expect(http.put).toHaveBeenCalledWith(`${environment.usuariosUrl}/usuarios/1`, { usuario: 'nuevo' });
    expect(auth.setUsuario).toHaveBeenCalledWith({ id: 1, usuario: 'nuevo', rol: 'USUARIO' });
    expect(component.guardado).toBe(true);
    expect(component.mensaje).toBe('Perfil actualizado.');
  });

  it('informa si falla la actualización del perfil', () => {
    auth.getUsuario.mockReturnValue({ id: 1, usuario: 'luciano', rol: 'USUARIO' });
    http.put.mockReturnValue(throwError(() => new Error('failed')));
    component.form.controls.nombre.setValue('nuevo');

    component.guardar();

    expect(component.mensaje).toBe('No se pudo actualizar el perfil.');
  });

  it.each([
    ['', null],
    ['Ab1!', { minLongitud: true }],
    ['Abcdefgh123456789012!', { maxLongitud: true }],
    ['12345678!', { letrasYNumeros: true }],
    ['Abcdefgh123', { caracterEspecial: true }],
    ['Abcdef12!', null],
  ])('valida las contraseñas opcionales (%s)', (password, errors) => {
    component.form.controls.password.setValue(password);
    expect(component.form.controls.password.errors).toEqual(errors);
  });
});
