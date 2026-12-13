import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin, of } from 'rxjs';
import { map, switchMap, catchError } from 'rxjs/operators';
import { environment } from '.././environments/environment';

export interface PublicacionBackend {
  id: number;
  titulo: string;
  contenido: string;
  fechaPublicacion: string;
  estado: boolean;
  idUsuario: number;
}

export interface ComentarioBackend {
  id: number;
  contenido: string;
  fechaPublicacion: string;
  idUsuario: number;
  publicacion: { id: number };
}

export interface SancionContenido {
  id?: number;
  tipoObjetivo: 'PUBLICACION' | 'COMENTARIO';
  objetivoId: number;
  adminId: number;
  motivo: string;
  activa: boolean;
  fechaSancion?: string;
}

export interface ComentarioView extends ComentarioBackend {
  autorNombre: string;
  sancionado?: boolean;
}

export interface PublicacionView extends PublicacionBackend {
  autorNombre: string;
  categoria: string;
  comentarios: ComentarioView[];
  sancionada?: boolean;
  motivoSancion?: string;
}

@Injectable({ providedIn: 'root' })
export class ForoService {
  private http = inject(HttpClient);

  publicaciones = signal<PublicacionView[]>([]);
  cargando = signal(false);
  error = signal<string | null>(null);
  categorias = ['General', 'Tecnología', 'Ayuda', 'Debate', 'Otros'];

  cargarPublicaciones(): void {
    this.cargando.set(true);
    this.error.set(null);

    const categoriasGuardadas: { [id: number]: string } = JSON.parse(sessionStorage.getItem('categorias') || '{}');

    forkJoin({
      pubs: this.http.get<PublicacionBackend[]>(`${environment.foroUrl}/publicaciones`),
      coms: this.http.get<ComentarioBackend[]>(`${environment.foroUrl}/comentarios`).pipe(catchError(() => of([]))),
      sanciones: this.http.get<SancionContenido[]>(`${environment.moderacionUrl}/moderacion`).pipe(
        catchError((err) => {
          console.error('No se pudieron cargar las sanciones de moderación:', err);
          return of([]);
        })
      ),
      usuarios: this.http.get<any[]>(`${environment.usuariosUrl}/usuarios`).pipe(catchError(() => of([])))
    }).pipe(
      map(({ pubs, coms, sanciones, usuarios }) => {
        const sanPub = new Map<number, SancionContenido>();
        const sanCom = new Map<number, SancionContenido>();

        sanciones.filter(s => s.activa).forEach(s => {
          if (s.tipoObjetivo === 'PUBLICACION') sanPub.set(s.objetivoId, s);
          else sanCom.set(s.objetivoId, s);
        });

        const mapaUsuarios = new Map<number, string>();
        usuarios.forEach(u => mapaUsuarios.set(u.id, u.usuario));

        const comsPorPub = new Map<number, ComentarioBackend[]>();
        coms.forEach(c => {
          const pid = c.publicacion?.id;
          if (pid == null) return;
          if (!comsPorPub.has(pid)) comsPorPub.set(pid, []);
          comsPorPub.get(pid)!.push(c);
        });

        return pubs.map<PublicacionView>(p => {
          const sancion = sanPub.get(p.id);
          const cat = categoriasGuardadas[p.id] || this.categorias[p.id % this.categorias.length];

          return {
            ...p,
            autorNombre: mapaUsuarios.get(p.idUsuario) || `Usuario ${p.idUsuario}`,
            categoria: cat,
            sancionada: !p.estado || !!sancion,
            motivoSancion: sancion?.motivo,
            comentarios: (comsPorPub.get(p.id) || []).map<ComentarioView>(c => {
              const sancionC = sanCom.get(c.id);
              return {
                ...c,
                autorNombre: mapaUsuarios.get(c.idUsuario) || `Usuario ${c.idUsuario}`,
                sancionado: !!sancionC
              };
            })
          };
        });
      })
    ).subscribe({
      next: (view) => {
        this.publicaciones.set(view);
        this.cargando.set(false);
      },
      error: (err) => {
        console.error(err);
        this.error.set('No se pudieron cargar las publicaciones.');
        this.cargando.set(false);
      }
    });
  }

  crearPublicacion(titulo: string, contenido: string, idUsuario: number, categoria: string) {
    const body = { titulo, contenido, fechaPublicacion: new Date().toISOString().split('T')[0], estado: true, idUsuario };
    
    return this.http.post<PublicacionBackend>(`${environment.foroUrl}/publicaciones`, body).pipe(
      map(pubCreada => {
        const categoriasGuardadas: { [id: number]: string } = JSON.parse(sessionStorage.getItem('categorias') || '{}');
        categoriasGuardadas[pubCreada.id] = categoria;
        sessionStorage.setItem('categorias', JSON.stringify(categoriasGuardadas));
        
        return pubCreada;
      })
    );
  }

  agregarComentario(publicacionId: number, contenido: string, idUsuario: number) {
    const body = { contenido, fechaPublicacion: new Date().toISOString().slice(0, 10), idUsuario, publicacion: { id: publicacionId } };
    return this.http.post<ComentarioBackend>(`${environment.foroUrl}/comentarios`, body);
  }

  banearPublicacion(pubId: number, adminId: number, motivo: string) {
    const sancion: SancionContenido = { tipoObjetivo: 'PUBLICACION', objetivoId: pubId, adminId, motivo, activa: true };
    return forkJoin([
      this.http.post<SancionContenido>(`${environment.moderacionUrl}/moderacion`, sancion),
      this.http.put<PublicacionBackend>(`${environment.foroUrl}/publicaciones/${pubId}`, { estado: false })
    ]);
  }

  desbanearPublicacion(pubId: number) {
    return this.http.put<PublicacionBackend>(`${environment.foroUrl}/publicaciones/${pubId}`, { estado: true }).pipe(
      switchMap(() => {
        return this.http.get<SancionContenido[]>(`${environment.moderacionUrl}/moderacion`).pipe(
          switchMap(sanciones => {
            const sancion = sanciones.find(s => s.tipoObjetivo === 'PUBLICACION' && s.objetivoId === pubId && s.activa);
            if (sancion && sancion.id) return this.http.delete(`${environment.moderacionUrl}/moderacion/${sancion.id}`, { responseType: 'text' });
            return of(null);
          })
        );
      })
    );
  }

  eliminarPublicacion(pubId: number) {
    return this.http.delete(`${environment.foroUrl}/publicaciones/${pubId}`);
  }

  banearComentario(comId: number, adminId: number, motivo: string) {
    const sancion: SancionContenido = { tipoObjetivo: 'COMENTARIO', objetivoId: comId, adminId, motivo, activa: true };
    return this.http.post<SancionContenido>(`${environment.moderacionUrl}/moderacion`, sancion);
  }
}