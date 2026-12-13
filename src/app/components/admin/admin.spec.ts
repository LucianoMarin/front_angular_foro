import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { signal, WritableSignal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../service/auth.service';
import { ForoService, PublicacionView } from '../../service/foro.service';
import { AdminComponent } from './admin';

describe('Administración', () => {
  let component: AdminComponent;
  let fixture: ComponentFixture<AdminComponent>;
  let foro: {
    cargarPublicaciones: ReturnType<typeof vi.fn>;
    banearPublicacion: ReturnType<typeof vi.fn>;
    banearComentario: ReturnType<typeof vi.fn>;
    publicaciones: WritableSignal<PublicacionView[]>;
  };
  let auth: {
    esAdmin: ReturnType<typeof vi.fn>;
    getUsuarioId: ReturnType<typeof vi.fn>;
  };
  let http: {
    get: ReturnType<typeof vi.fn>;
    put: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };

  const publicacion = (): PublicacionView => ({
    id: 12,
    titulo: 'Tema',
    contenido: 'Texto',
    fechaPublicacion: '2026-01-01',
    estado: true,
    idUsuario: 2,
    autorNombre: 'ana',
    categoria: 'General',
    comentarios: [
      {
        id: 7,
        contenido: 'Comentario',
        fechaPublicacion: '2026-01-02',
        idUsuario: 3,
        publicacion: { id: 12 },
        autorNombre: 'juan',
      },
    ],
  });

  beforeEach(async () => {
    foro = {
      cargarPublicaciones: vi.fn(),
      banearPublicacion: vi.fn(() => of([])),
      banearComentario: vi.fn(() => of({})),
      publicaciones: signal<PublicacionView[]>([]),
    };
    auth = {
      esAdmin: vi.fn(() => true),
      getUsuarioId: vi.fn((): number | null => 4),
    };
    http = { get: vi.fn(), put: vi.fn(), delete: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [AdminComponent],
      providers: [
        { provide: ForoService, useValue: foro },
        { provide: AuthService, useValue: auth },
        { provide: HttpClient, useValue: http },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('crea el componente de administración', () => {
    expect(component).toBeTruthy();
  });

  it('carga las publicaciones solo para administradores', () => {
    auth.esAdmin.mockReturnValue(false);
    component.ngOnInit();
    expect(foro.cargarPublicaciones).not.toHaveBeenCalled();

    auth.esAdmin.mockReturnValue(true);
    component.ngOnInit();
    expect(foro.cargarPublicaciones).toHaveBeenCalledOnce();
  });

  it('no sanciona una publicación si falta el ID del administrador', () => {
    const alertSpy = vi.fn();
    vi.stubGlobal('alert', alertSpy);
    auth.getUsuarioId.mockReturnValue(null);

    component.banearPublicacion(12);

    expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining('No se pudo identificar al administrador'));
    expect(foro.banearPublicacion).not.toHaveBeenCalled();
  });

  it('sanciona una publicación y actualiza la lista', () => {
    component.motivoSancion[12] = '  Motivo  ';

    component.banearPublicacion(12);

    expect(foro.banearPublicacion).toHaveBeenCalledWith(12, 4, 'Motivo');
    expect(component.motivoSancion[12]).toBe('');
    expect(foro.cargarPublicaciones).toHaveBeenCalledOnce();
  });

  it('informa si falla el baneo de una publicación', () => {
    const alertSpy = vi.fn();
    vi.stubGlobal('alert', alertSpy);
    foro.banearPublicacion.mockReturnValue(throwError(() => new Error('API no disponible')));

    component.banearPublicacion(12);

    expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining('API no disponible'));
    expect(foro.cargarPublicaciones).not.toHaveBeenCalled();
  });

  it('muestra detalles de errores HTTP y maneja respuestas sin mensaje', () => {
    const alertSpy = vi.fn();
    vi.stubGlobal('alert', alertSpy);
    const errors: unknown[] = [
      new HttpErrorResponse({ status: 403, error: 'Sin permisos' }),
      new HttpErrorResponse({ status: 500, error: { message: 'Error del servidor' } }),
      new HttpErrorResponse({ status: 500, error: {} }),
      {},
    ];

    errors.forEach((error) => {
      foro.banearPublicacion.mockReturnValue(throwError(() => error));
      component.banearPublicacion(12);
    });

    expect(alertSpy).toHaveBeenNthCalledWith(1, expect.stringContaining('Sin permisos'));
    expect(alertSpy).toHaveBeenNthCalledWith(2, expect.stringContaining('Error del servidor'));
    expect(alertSpy).toHaveBeenNthCalledWith(3, expect.stringContaining('Http failure response'));
    expect(alertSpy).toHaveBeenNthCalledWith(4, expect.stringContaining('Error desconocido'));
  });

  it('restaura una publicación y elimina su sanción activa', () => {
    http.put.mockReturnValue(of({}));
    http.get.mockReturnValue(of([
      { id: 9, tipoObjetivo: 'PUBLICACION', objetivoId: 12, activa: true },
    ]));
    http.delete.mockReturnValue(of(''));

    component.desbanearPublicacion(12);

    expect(http.put).toHaveBeenCalledWith('/publicaciones/12', { estado: true });
    expect(http.delete).toHaveBeenCalledWith('/moderacion/9', { responseType: 'text' });
    expect(foro.cargarPublicaciones).toHaveBeenCalledOnce();
  });

  it('restaura una publicación sin eliminar sanciones si no hay ninguna activa', () => {
    http.put.mockReturnValue(of({}));
    http.get.mockReturnValue(of([]));

    component.desbanearPublicacion(12);

    expect(http.delete).not.toHaveBeenCalled();
    expect(foro.cargarPublicaciones).toHaveBeenCalledOnce();
  });

  it('muestra el error si falla la solicitud para restaurar una publicación', () => {
    const alertSpy = vi.fn();
    vi.stubGlobal('alert', alertSpy);
    http.put.mockReturnValue(throwError(() => new Error('failed')));

    component.desbanearPublicacion(12);

    expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining('failed'));
    expect(foro.cargarPublicaciones).toHaveBeenCalledOnce();
  });

  it('muestra el error si falla la solicitud para desbanear un comentario', () => {
    const alertSpy = vi.fn();
    vi.stubGlobal('alert', alertSpy);
    http.get.mockReturnValue(throwError(() => new Error('moderación no disponible')));

    component.desbanearComentario(7);

    expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining('moderación no disponible'));
    expect(foro.cargarPublicaciones).toHaveBeenCalledOnce();
  });

  it('no elimina una publicación sin confirmación', () => {
    vi.stubGlobal('confirm', vi.fn(() => false));

    component.eliminarPublicacion(12);

    expect(http.delete).not.toHaveBeenCalled();
  });

  it('elimina una publicación después de confirmar', () => {
    vi.stubGlobal('confirm', vi.fn(() => true));
    http.delete.mockReturnValue(of({}));

    component.eliminarPublicacion(12);

    expect(http.delete).toHaveBeenCalledWith('/publicaciones/12');
    expect(foro.cargarPublicaciones).toHaveBeenCalledOnce();
  });

  it('maneja el error al eliminar una publicación sin comentarios', () => {
    vi.stubGlobal('confirm', vi.fn(() => true));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    http.delete.mockReturnValue(throwError(() => new Error('failed')));

    component.eliminarPublicacion(12);

    expect(foro.publicaciones()).toEqual([]);
    expect(foro.cargarPublicaciones).not.toHaveBeenCalled();
  });

  it('elimina los comentarios antes de volver a intentar eliminar la publicación', async () => {
    vi.stubGlobal('confirm', vi.fn(() => true));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    foro.publicaciones.set([publicacion()]);
    http.delete
      .mockReturnValueOnce(throwError(() => new Error('has comments')))
      .mockReturnValueOnce(of(''))
      .mockReturnValueOnce(of(''));

    component.eliminarPublicacion(12);
    await vi.waitFor(() => expect(foro.cargarPublicaciones).toHaveBeenCalled());

    expect(http.delete).toHaveBeenNthCalledWith(2, '/comentarios/7');
    expect(http.delete).toHaveBeenNthCalledWith(3, '/publicaciones/12');
  });

  it('no sanciona un comentario si falta el ID del administrador', () => {
    auth.getUsuarioId.mockReturnValue(null);

    component.banearComentario(12, 7);

    expect(foro.banearComentario).not.toHaveBeenCalled();
  });

  it('sanciona un comentario y limpia el motivo después de guardarlo', () => {
    component.motivoSancion[7] = '  Motivo  ';

    component.banearComentario(12, 7);

    expect(foro.banearComentario).toHaveBeenCalledWith(7, 4, 'Motivo');
    expect(component.motivoSancion[7]).toBe('');
    expect(foro.cargarPublicaciones).toHaveBeenCalledOnce();
  });

  it('informa si falla el baneo de un comentario', () => {
    const alertSpy = vi.fn();
    vi.stubGlobal('alert', alertSpy);
    foro.banearComentario.mockReturnValue(throwError(() => new Error('API no disponible')));

    component.banearComentario(12, 7);

    expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining('API no disponible'));
    expect(foro.cargarPublicaciones).not.toHaveBeenCalled();
  });

  it('restaura un comentario y elimina su sanción activa', () => {
    http.get.mockReturnValue(of([
      { id: 10, tipoObjetivo: 'COMENTARIO', objetivoId: 7, activa: true },
    ]));
    http.delete.mockReturnValue(of(''));

    component.desbanearComentario(7);

    expect(http.delete).toHaveBeenCalledWith('/moderacion/10', { responseType: 'text' });
    expect(foro.cargarPublicaciones).toHaveBeenCalledOnce();
  });

  it('restaura un comentario aunque no encuentre una sanción', () => {
    http.get.mockReturnValue(of([]));

    component.desbanearComentario(7);

    expect(http.delete).not.toHaveBeenCalled();
    expect(foro.cargarPublicaciones).toHaveBeenCalledOnce();
  });

  it('actualiza el foro si falla la consulta de sanciones de comentarios', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    http.get.mockReturnValue(throwError(() => new Error('failed')));

    component.desbanearComentario(7);

    expect(foro.cargarPublicaciones).toHaveBeenCalledOnce();
  });

  it('no elimina un comentario sin confirmación', () => {
    vi.stubGlobal('confirm', vi.fn(() => false));

    component.eliminarComentario(7);

    expect(http.delete).not.toHaveBeenCalled();
  });

  it('elimina un comentario después de confirmar', () => {
    vi.stubGlobal('confirm', vi.fn(() => true));
    http.delete.mockReturnValue(of({}));

    component.eliminarComentario(7);

    expect(http.delete).toHaveBeenCalledWith('/comentarios/7');
    expect(foro.cargarPublicaciones).toHaveBeenCalledOnce();
  });

  it('informa si falla la eliminación de un comentario', () => {
    vi.stubGlobal('confirm', vi.fn(() => true));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    http.delete.mockReturnValue(throwError(() => new Error('failed')));

    component.eliminarComentario(7);

    expect(http.delete).toHaveBeenCalledWith('/comentarios/7');
    expect(foro.cargarPublicaciones).not.toHaveBeenCalled();
  });
});
