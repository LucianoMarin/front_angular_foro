import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthService } from '../../service/auth.service';
import { NavbarComponent } from './navbar';

describe('Barra de navegación', () => {
  let component: NavbarComponent;
  let fixture: ComponentFixture<NavbarComponent>;
  let auth: { logout: ReturnType<typeof vi.fn> };
  let router: Router;

  beforeEach(async () => {
    auth = { logout: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [NavbarComponent],
      providers: [{ provide: AuthService, useValue: auth }],
    }).compileComponents();

    fixture = TestBed.createComponent(NavbarComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  it('crea el componente de navegación', () => {
    expect(component).toBeTruthy();
  });

  it('cierra la sesión y abre la página de inicio de sesión', () => {
    component.salir();

    expect(auth.logout).toHaveBeenCalledOnce();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });
});
