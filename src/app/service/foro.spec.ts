import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { ForoService } from './foro.service';
import { environment } from '../environments/environment';
import {
  ComentarioBackend,
  PublicacionBackend,
  SancionContenido,
} from './foro.service';

describe('Servicio del foro', () => {
  let service: ForoService;
  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(ForoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('inicia con la lista de publicaciones vacía', () => {
    expect(service).toBeTruthy();
    expect(service.publicaciones()).toEqual([]);
    expect(service.cargando()).toBe(false);
    expect(service.error()).toBeNull();
  });

  it('combina publicaciones, comentarios, autores, categorías guardadas y sanciones activas', () => {
    sessionStorage.setItem('categorias', JSON.stringify({ 1: 'Personalizada' }));
    service.cargarPublicaciones();

    const publications: PublicacionBackend[] = [
      { id: 1, titulo: 'Tema', contenido: 'Texto', fechaPublicacion: '2026-01-01', estado: true, idUsuario: 10 },
      { id: 2, titulo: 'Oculta', contenido: 'Texto', fechaPublicacion: '2026-01-02', estado: false, idUsuario: 99 },
    ];
    const comments: ComentarioBackend[] = [
      {
        id: 3,
        contenido: 'Comentario',
        fechaPublicacion: '2026-01-03',
        idUsuario: 20,
        publicacion: { id: 1 },
      },
    ];
    const sanctions: SancionContenido[] = [
      { tipoObjetivo: 'PUBLICACION', objetivoId: 2, adminId: 1, motivo: 'Regla', activa: true },
      { tipoObjetivo: 'COMENTARIO', objetivoId: 3, adminId: 1, motivo: 'Regla', activa: true },
      { tipoObjetivo: 'PUBLICACION', objetivoId: 1, adminId: 1, motivo: 'Antigua', activa: false },
    ];

    http.expectOne(`${environment.foroUrl}/publicaciones`).flush(publications);
    http.expectOne(`${environment.foroUrl}/comentarios`).flush(comments);
    http.expectOne(`${environment.moderacionUrl}/moderacion`).flush(sanctions);
    http.expectOne(`${environment.usuariosUrl}/usuarios`).flush([{ id: 10, usuario: 'luciano' }]);

    expect(service.publicaciones()).toEqual([
      expect.objectContaining({
        id: 1,
        categoria: 'Personalizada',
        autorNombre: 'luciano',
        sancionada: false,
        motivoSancion: undefined,
        comentarios: [
          expect.objectContaining({
            id: 3,
            autorNombre: 'Usuario 20',
            sancionado: true,
          }),
        ],
      }),
      expect.objectContaining({
        id: 2,
        categoria: 'Ayuda',
        autorNombre: 'Usuario 99',
        sancionada: true,
        motivoSancion: 'Regla',
        comentarios: [],
      }),
    ]);
    expect(service.cargando()).toBe(false);
    expect(service.error()).toBeNull();
  });

  it('continúa la carga cuando no se pueden obtener los comentarios', () => {
    service.cargarPublicaciones();

    http.expectOne(`${environment.foroUrl}/publicaciones`).flush([]);
    http.expectOne(`${environment.foroUrl}/comentarios`).error(new ProgressEvent('network error'));
    http.expectOne(`${environment.moderacionUrl}/moderacion`).flush([]);
    http.expectOne(`${environment.usuariosUrl}/usuarios`).flush([]);

    expect(service.publicaciones()).toEqual([]);
    expect(service.error()).toBeNull();
    expect(service.cargando()).toBe(false);
  });

  it('registra errores al cargar sanciones y mantiene las publicaciones visibles', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    service.cargarPublicaciones();

    http.expectOne(`${environment.foroUrl}/publicaciones`).flush([
      { id: 1, titulo: 'Tema', contenido: 'Texto', fechaPublicacion: '2026-01-01', estado: true, idUsuario: 10 },
    ]);
    http.expectOne(`${environment.foroUrl}/comentarios`).flush([]);
    http.expectOne(`${environment.moderacionUrl}/moderacion`).error(new ProgressEvent('network error'));
    http.expectOne(`${environment.usuariosUrl}/usuarios`).flush([]);

    expect(errorSpy).toHaveBeenCalledWith(
      'No se pudieron cargar las sanciones de moderación:',
      expect.anything()
    );
    expect(service.publicaciones()).toHaveLength(1);
    expect(service.publicaciones()[0].comentarios).toEqual([]);
  });

  it('oculta una publicación si tiene una sanción activa aunque el backend aún la marque activa', () => {
    service.cargarPublicaciones();

    http.expectOne(`${environment.foroUrl}/publicaciones`).flush([
      { id: 1, titulo: 'Tema', contenido: 'Texto', fechaPublicacion: '2026-01-01', estado: true, idUsuario: 10 },
    ]);
    http.expectOne(`${environment.foroUrl}/comentarios`).flush([]);
    http.expectOne(`${environment.moderacionUrl}/moderacion`).flush([
      { tipoObjetivo: 'PUBLICACION', objetivoId: 1, adminId: 4, motivo: 'Regla', activa: true },
    ]);
    http.expectOne(`${environment.usuariosUrl}/usuarios`).flush([]);

    expect(service.publicaciones()[0].sancionada).toBe(true);
    expect(service.publicaciones()[0].motivoSancion).toBe('Regla');
  });

  it('registra un error cuando falla la solicitud de publicaciones', () => {
    service.cargarPublicaciones();

    const publications = http.expectOne(`${environment.foroUrl}/publicaciones`);
    http.expectOne(`${environment.foroUrl}/comentarios`).flush([]);
    http.expectOne(`${environment.moderacionUrl}/moderacion`).flush([]);
    http.expectOne(`${environment.usuariosUrl}/usuarios`).flush([]);
    publications.error(new ProgressEvent('network error'));

    expect(service.error()).toBe('No se pudieron cargar las publicaciones.');
    expect(service.cargando()).toBe(false);
  });

  it('crea una publicación y guarda la categoría seleccionada', () => {
    sessionStorage.setItem('categorias', JSON.stringify({ 8: 'Anterior' }));
    let response: PublicacionBackend | undefined;
    service.crearPublicacion('Tema nuevo', 'Contenido', 4, 'Debate').subscribe((value) => (response = value));

    const request = http.expectOne(`${environment.foroUrl}/publicaciones`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toMatchObject({
      titulo: 'Tema nuevo',
      contenido: 'Contenido',
      estado: true,
      idUsuario: 4,
    });
    expect(request.request.body.fechaPublicacion).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    request.flush({ id: 12, titulo: 'Tema nuevo', contenido: 'Contenido', fechaPublicacion: '2026-01-01', estado: true, idUsuario: 4 });

    expect(response?.id).toBe(12);
    expect(JSON.parse(sessionStorage.getItem('categorias') || '{}')).toEqual({
      8: 'Anterior',
      12: 'Debate',
    });
  });

  it('envía un comentario con la referencia a su publicación', () => {
    service.agregarComentario(12, 'Respuesta', 4).subscribe();

    const request = http.expectOne(`${environment.foroUrl}/comentarios`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toMatchObject({
      contenido: 'Respuesta',
      idUsuario: 4,
      publicacion: { id: 12 },
    });
    request.flush({ id: 13 });
  });

  it('sanciona una publicación en moderación y en el foro', () => {
    service.banearPublicacion(12, 4, 'Motivo').subscribe();

    const sanction = http.expectOne(`${environment.moderacionUrl}/moderacion`);
    expect(sanction.request.method).toBe('POST');
    expect(sanction.request.body).toMatchObject({
      tipoObjetivo: 'PUBLICACION',
      objetivoId: 12,
      adminId: 4,
      motivo: 'Motivo',
      activa: true,
    });
    const publication = http.expectOne(`${environment.foroUrl}/publicaciones/12`);
    expect(publication.request.method).toBe('PUT');
    expect(publication.request.body).toEqual({ estado: false });
    sanction.flush({});
    publication.flush({});
  });

  it('restaura una publicación y elimina su sanción activa si existe', () => {
    service.desbanearPublicacion(12).subscribe();
    http.expectOne(`${environment.foroUrl}/publicaciones/12`).flush({});
    http.expectOne(`${environment.moderacionUrl}/moderacion`).flush([
      { id: 7, tipoObjetivo: 'PUBLICACION', objetivoId: 12, adminId: 4, motivo: 'Motivo', activa: true },
    ]);
    const deletion = http.expectOne(`${environment.moderacionUrl}/moderacion/7`);
    expect(deletion.request.method).toBe('DELETE');
    deletion.flush('Eliminada');

    service.desbanearPublicacion(15).subscribe();
    http.expectOne(`${environment.foroUrl}/publicaciones/15`).flush({});
    http.expectOne(`${environment.moderacionUrl}/moderacion`).flush([]);
    http.expectNone(`${environment.moderacionUrl}/moderacion/undefined`);
  });

  it('elimina publicaciones y registra sanciones para comentarios', () => {
    service.eliminarPublicacion(12).subscribe();
    const deletion = http.expectOne(`${environment.foroUrl}/publicaciones/12`);
    expect(deletion.request.method).toBe('DELETE');
    deletion.flush({});

    service.banearComentario(13, 4, 'Inapropiado').subscribe();
    const sanction = http.expectOne(`${environment.moderacionUrl}/moderacion`);
    expect(sanction.request.method).toBe('POST');
    expect(sanction.request.body).toMatchObject({
      tipoObjetivo: 'COMENTARIO',
      objetivoId: 13,
      adminId: 4,
      motivo: 'Inapropiado',
      activa: true,
    });
    sanction.flush({});
  });
});