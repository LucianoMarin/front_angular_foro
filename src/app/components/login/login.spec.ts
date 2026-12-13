import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../service/auth.service';
import { LoginComponent } from './login';

describe('Inicio de sesión', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let auth: { login: ReturnType<typeof vi.fn>; getToken: ReturnType<typeof vi.fn> };
  let router: Router;

  beforeEach(async () => {
    auth = { login: vi.fn(), getToken: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [{ provide: AuthService, useValue: auth }],
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('muestra el formulario vacío como inválido', () => {
    expect(component).toBeTruthy();
    expect(component.form.invalid).toBe(true);
  });

  it('marca los campos inválidos y no envía datos incompletos', () => {
    component.ingresar();

    expect(component.form.controls.usuario.touched).toBe(true);
    expect(component.form.controls.password.touched).toBe(true);
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('quita espacios de las credenciales y no redirige si no recibe un token', () => {
    auth.login.mockReturnValue(of({}));
    auth.getToken.mockReturnValue(null);
    component.form.setValue({ usuario: '  ana  ', password: ' pass ' });

    component.ingresar();

    expect(auth.login).toHaveBeenCalledWith('ana', 'pass');
    expect(router.navigate).not.toHaveBeenCalled();
    expect(component.errorLogin).toBe(false);
  });

  it('redirige después del inicio de sesión y recarga la página', async () => {
    const reload = vi.fn();
    vi.stubGlobal('window', { location: { reload } });
    vi.useFakeTimers();
    auth.login.mockReturnValue(of({}));
    auth.getToken.mockReturnValue('jwt-token');
    component.form.setValue({ usuario: 'ana', password: 'secret' });

    component.ingresar();
    await vi.advanceTimersByTimeAsync(100);

    expect(router.navigate).toHaveBeenCalledWith(['/foro']);
    expect(reload).toHaveBeenCalledOnce();
  });

  it('muestra los errores de autenticación', () => {
    auth.login.mockReturnValue(throwError(() => new Error('Cuenta bloqueada')));
    component.form.setValue({ usuario: 'ana', password: 'wrong' });

    component.ingresar();

    expect(component.errorLogin).toBe(true);
    expect(component.mensajeError).toBe('Cuenta bloqueada');
  });
});