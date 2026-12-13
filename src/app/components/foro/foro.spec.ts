import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { signal, WritableSignal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../service/auth.service';
import { ForoService, PublicacionView } from '../../service/foro.service';
import { ForoComponent } from './foro';

describe('Foro', () => {
  let component: ForoComponent;
  let fixture: ComponentFixture<ForoComponent>;
  let foro: {
    categorias: string[];
    publicaciones: WritableSignal<PublicacionView[]>;
    cargarPublicaciones: ReturnType<typeof vi.fn>;
    crearPublicacion: ReturnType<typeof vi.fn>;
    agregarComentario: ReturnType<typeof vi.fn>;
  };
  let auth: { getUsuario: ReturnType<typeof vi.fn> };
  let http: { get: ReturnType<typeof vi.fn> };

  const publicacion = (overrides: Partial<PublicacionView> = {}): PublicacionView => ({
    id: 1,
    titulo: 'Titulo',
    contenido: 'Contenido',
    fechaPublicacion: '2026-01-01',
    estado: true,
    idUsuario: 1,
    autorNombre: 'ana',
    categoria: 'General',
    comentarios: [],
    ...overrides,
  });

  beforeEach(async () => {
    foro = {
      categorias: ['General', 'Ayuda'],
      publicaciones: signal<PublicacionView[]>([
        publicacion(),
        publicacion({ id: 2, titulo: 'Otro tema', contenido: 'Texto unico', autorNombre: 'luis', categoria: 'Ayuda' }),
        publicacion({ id: 3, sancionada: true }),
      ]),
      cargarPublicaciones: vi.fn(),
      crearPublicacion: vi.fn(),
      agregarComentario: vi.fn(),
    };
    auth = { getUsuario: vi.fn((): { usuario: string } | null => null) };
    http = { get: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [ForoComponent],
      providers: [
        { provide: ForoService, useValue: foro },
        { provide: AuthService, useValue: auth },
        { provide: HttpClient, useValue: http },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ForoComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('muestra las categorías del foro', () => {
    expect(component).toBeTruthy();
    expect(component.categorias).toContain('General');
  });

  it('carga las publicaciones al iniciar', () => {
    component.ngOnInit();
    expect(foro.cargarPublicaciones).toHaveBeenCalledOnce();
  });

  it('oculta las publicaciones sancionadas y aplica los filtros de categoría y texto', () => {
    expect(component.publicacionesFiltradas.map((item) => item.id)).toEqual([1, 2]);

    component.categoriaSeleccionada = 'Ayuda';
    expect(component.publicacionesFiltradas.map((item) => item.id)).toEqual([2]);

    component.textoBusqueda = '  UNICO ';
    expect(component.publicacionesFiltradas.map((item) => item.id)).toEqual([2]);
  });

  it.each<[string, number]>([
    ['Titulo', 1],
    ['contenido', 1],
    ['luis', 2],
  ])('busca en el título, el contenido y el nombre del autor (%s)', (query, expectedId) => {
    component.textoBusqueda = query;
    expect(component.publicacionesFiltradas.map((item) => item.id)).toEqual([expectedId]);
  });

  it('no publica un tema con datos inválidos', () => {
    component.publicarTema();
    expect(http.get).not.toHaveBeenCalled();
  });

  it('solicita iniciar sesión antes de publicar', () => {
    const alert = vi.fn();
    vi.stubGlobal('alert', alert);
    component.formTema.setValue({ categoria: 'General', titulo: 'Tema', contenido: 'Texto valido' });
    auth.getUsuario.mockReturnValue(null);

    component.publicarTema();

    expect(alert).toHaveBeenCalledWith('Debes iniciar sesión para publicar');
    expect(http.get).not.toHaveBeenCalled();
  });

  it('informa cuando no encuentra al usuario autenticado', () => {
    const alert = vi.fn();
    vi.stubGlobal('alert', alert);
    component.formTema.setValue({ categoria: 'General', titulo: 'Tema', contenido: 'Texto valido' });
    auth.getUsuario.mockReturnValue({ usuario: 'ana' });
    http.get.mockReturnValue(of([]));

    component.publicarTema();

    expect(alert).toHaveBeenCalledWith('No se encontró tu usuario en el sistema.');
    expect(foro.crearPublicacion).not.toHaveBeenCalled();
  });

  it('publica un tema y actualiza la lista del foro', () => {
    auth.getUsuario.mockReturnValue({ usuario: 'ana' });
    http.get.mockReturnValue(of([{ id: 4, usuario: 'ana' }]));
    foro.crearPublicacion.mockReturnValue(of({}));
    component.formTema.setValue({ categoria: 'General', titulo: 'Tema', contenido: 'Texto valido' });

    component.publicarTema();

    expect(foro.crearPublicacion).toHaveBeenCalledWith('Tema', 'Texto valido', 4, 'General');
    expect(foro.cargarPublicaciones).toHaveBeenCalledOnce();
    expect(component.formTema.getRawValue()).toEqual({ categoria: 'General', titulo: '', contenido: '' });
  });

  it('informa si ocurre un error al publicar', () => {
    const alert = vi.fn();
    vi.stubGlobal('alert', alert);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    auth.getUsuario.mockReturnValue({ usuario: 'ana' });
    http.get.mockReturnValue(of([{ id: 4, usuario: 'ana' }]));
    foro.crearPublicacion.mockReturnValue(throwError(() => ({
      error: { message: 'No disponible' },
      statusText: 'Error',
    })));
    component.formTema.setValue({ categoria: 'General', titulo: 'Tema', contenido: 'Texto valido' });

    component.publicarTema();

    expect(alert).toHaveBeenCalledWith('Error al publicar: No disponible');
  });

  it('ignora comentarios vacíos y solicita iniciar sesión', () => {
    const alert = vi.fn();
    vi.stubGlobal('alert', alert);
    component.comentar(12);
    expect(alert).not.toHaveBeenCalled();

    component.nuevoComentario[12] = 'Respuesta';
    auth.getUsuario.mockReturnValue(null);
    component.comentar(12);

    expect(alert).toHaveBeenCalledWith('Inicia sesión para comentar');
    expect(http.get).not.toHaveBeenCalled();
  });

  it('informa cuando no encuentra al usuario que comenta', () => {
    const alert = vi.fn();
    vi.stubGlobal('alert', alert);
    component.nuevoComentario[12] = 'Respuesta';
    auth.getUsuario.mockReturnValue({ usuario: 'ana' });
    http.get.mockReturnValue(of([]));

    component.comentar(12);

    expect(alert).toHaveBeenCalledWith('No se encontró tu usuario.');
    expect(foro.agregarComentario).not.toHaveBeenCalled();
  });

  it('agrega el comentario y limpia el borrador después de guardarlo', () => {
    component.nuevoComentario[12] = '  Respuesta  ';
    auth.getUsuario.mockReturnValue({ usuario: 'ana' });
    http.get.mockReturnValue(of([{ id: 4, usuario: 'ana' }]));
    foro.agregarComentario.mockReturnValue(of({}));

    component.comentar(12);

    expect(foro.agregarComentario).toHaveBeenCalledWith(12, 'Respuesta', 4);
    expect(component.nuevoComentario[12]).toBe('');
    expect(foro.cargarPublicaciones).toHaveBeenCalledOnce();
  });
});