import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { RegistroComponent } from './registro';

describe('Registro de usuario', () => {
  let component: RegistroComponent;
  let fixture: ComponentFixture<RegistroComponent>;
  let http: { post: ReturnType<typeof vi.fn> };
  let router: Router;

  beforeEach(async () => {
    http = { post: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [RegistroComponent],
      providers: [{ provide: HttpClient, useValue: http }],
    }).compileComponents();

    fixture = TestBed.createComponent(RegistroComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('crea el componente de registro', () => {
    expect(component).toBeTruthy();
  });

  it('marca los campos inválidos y no envía la solicitud', () => {
    component.registrar();

    expect(component.form.controls.usuario.touched).toBe(true);
    expect(component.form.controls.password.touched).toBe(true);
    expect(http.post).not.toHaveBeenCalled();
  });

  it('registra al usuario y lo redirige al finalizar', async () => {
    vi.useFakeTimers();
    http.post.mockReturnValue(of({}));
    component.form.setValue({ usuario: 'ana', password: 'Abcdef12!' });

    component.registrar();

    expect(http.post).toHaveBeenCalledWith(
      '/usuarios/registrar',
      {
        usuario: 'ana',
        clave: 'Abcdef12!',
        intento: 0,
        rol: { id: 2, nombre: 'USUARIO' },
      },
    );
    expect(component.cargando()).toBe(false);
    expect(component.exitoMensaje()).toContain('Usuario registrado');

    await vi.advanceTimersByTimeAsync(2000);
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('informa si los datos de registro son inválidos o están duplicados', () => {
    http.post.mockReturnValue(throwError(() => ({ status: 400 })));
    component.form.setValue({ usuario: 'ana', password: 'Abcdef12!' });

    component.registrar();

    expect(component.cargando()).toBe(false);
    expect(component.errorMensaje()).toContain('ya existe');
  });

  it('informa si ocurre un error de conexión durante el registro', () => {
    http.post.mockReturnValue(throwError(() => ({ status: 503 })));
    component.form.setValue({ usuario: 'ana', password: 'Abcdef12!' });

    component.registrar();

    expect(component.cargando()).toBe(false);
    expect(component.errorMensaje()).toContain('conectar');
  });

  it.each([
    ['', ['required']],
    ['12345678!', ['letrasYNumeros']],
    ['Abcdefgh1', ['caracterEspecial']],
    ['Abcdefgh123456789012!', ['maxlength']],
    ['Abcdef12!', []],
  ])('valida las reglas de la contraseña (%s)', (password, expectedErrors) => {
    component.form.controls.password.setValue(password);

    for (const error of expectedErrors) {
      expect(component.form.controls.password.hasError(error)).toBe(true);
    }
    if (expectedErrors.length === 0) {
      expect(component.form.controls.password.valid).toBe(true);
    }
  });
});
