import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { RecuperarComponent } from './recuperar';

describe('Recuperación de contraseña', () => {
  let component: RecuperarComponent;
  let fixture: ComponentFixture<RecuperarComponent>;
  let http: { get: ReturnType<typeof vi.fn>; put: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    http = { get: vi.fn(), put: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [RecuperarComponent],
      providers: [{ provide: HttpClient, useValue: http }],
    }).compileComponents();

    fixture = TestBed.createComponent(RecuperarComponent);
    component = fixture.componentInstance;
  });

  it('muestra el formulario vacío como inválido', () => {
    expect(component).toBeTruthy();
    expect(component.form.invalid).toBe(true);
  });

  it('marca los campos inválidos y no envía la solicitud', () => {
    component.cambiar();

    expect(component.form.controls.usuario.touched).toBe(true);
    expect(component.form.controls.nuevaPassword.touched).toBe(true);
    expect(http.get).not.toHaveBeenCalled();
  });

  it('informa cuando el usuario solicitado no existe', () => {
    http.get.mockReturnValue(of([]));
    component.form.setValue({ usuario: 'ana', nuevaPassword: 'Abcdef12!' });

    component.cambiar();

    expect(http.get).toHaveBeenCalledWith(`${environment.usuariosUrl}/usuarios`);
    expect(component.mensaje()).toBe('El usuario ingresado no existe.');
    expect(component.cargando()).toBe(false);
    expect(http.put).not.toHaveBeenCalled();
  });

  it('informa si ocurre un error al cargar los usuarios', () => {
    http.get.mockReturnValue(throwError(() => new Error('network')));
    component.form.setValue({ usuario: 'ana', nuevaPassword: 'Abcdef12!' });

    component.cambiar();

    expect(component.mensaje()).toBe('Error al conectar con el servidor.');
    expect(component.cargando()).toBe(false);
  });

  it('actualiza la contraseña del usuario encontrado', () => {
    http.get.mockReturnValue(of([{ id: 8, usuario: 'ana', rol: 'USUARIO' }]));
    http.put.mockReturnValue(of({}));
    component.form.setValue({ usuario: 'ana', nuevaPassword: 'Abcdef12!' });

    component.cambiar();

    expect(http.put).toHaveBeenCalledWith(
      `${environment.usuariosUrl}/usuarios/8`,
      { id: 8, usuario: 'ana', rol: 'USUARIO', clave: 'Abcdef12!' },
    );
    expect(component.mensaje()).toContain('actualizada correctamente');
    expect(component.cargando()).toBe(false);
    expect(component.form.value).toEqual({ usuario: null, nuevaPassword: null });
  });

  it('informa si ocurre un error al actualizar la contraseña', () => {
    http.get.mockReturnValue(of([{ id: 8, usuario: 'ana' }]));
    http.put.mockReturnValue(throwError(() => new Error('failed')));
    component.form.setValue({ usuario: 'ana', nuevaPassword: 'Abcdef12!' });

    component.cambiar();

    expect(component.mensaje()).toBe('No se pudo actualizar la contraseña. Intenta de nuevo.');
    expect(component.cargando()).toBe(false);
  });

  it.each([
    ['', ['required']],
    ['Ab1!', ['minLongitud']],
    ['12345678!', ['letrasYNumeros']],
    ['Abcdefgh1', ['caracterEspecial']],
    ['Abcdefgh123456789012!', ['maxLongitud']],
    ['Abcdef12!', []],
  ])('valida las nuevas contraseñas (%s)', (password, expectedErrors) => {
    component.form.controls.nuevaPassword.setValue(password);

    for (const error of expectedErrors) {
      expect(component.form.controls.nuevaPassword.hasError(error)).toBe(true);
    }
    if (expectedErrors.length === 0) {
      expect(component.form.controls.nuevaPassword.valid).toBe(true);
    }
  });
});