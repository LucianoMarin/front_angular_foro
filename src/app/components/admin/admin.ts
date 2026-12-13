import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ForoService, SancionContenido } from '../../service/foro.service';
import { AuthService } from '../../service/auth.service';
import { RouterModule } from '@angular/router';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { environment } from '../.././environments/environment';
import { switchMap, of } from 'rxjs';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './admin.html'
})
export class AdminComponent implements OnInit {
  foroService = inject(ForoService);
  auth = inject(AuthService);
  http = inject(HttpClient);

  motivoSancion: { [id: number]: string } = {};

  ngOnInit(): void {
    if (!this.auth.esAdmin()) {
      return;
    }
    this.foroService.cargarPublicaciones();
  }

  banearPublicacion(pubId: number): void {
    const adminId = this.obtenerAdminId();
    if (adminId === null) return;

    const motivo = (this.motivoSancion[pubId] || '').trim() || 'Incumplimiento de normas';

    this.foroService.banearPublicacion(pubId, adminId, motivo).subscribe({
      next: () => {
        this.motivoSancion[pubId] = '';
        this.foroService.cargarPublicaciones();
      },
      error: (err: unknown) => this.reportarErrorSancion('sancionar la publicación', err)
    });
  }

  desbanearPublicacion(pubId: number): void {
    this.http.put(`${environment.foroUrl}/publicaciones/${pubId}`, { estado: true }).pipe(
      switchMap(() => {
        return this.http.get<SancionContenido[]>(`${environment.moderacionUrl}/moderacion`).pipe(
          switchMap(sanciones => {
            const sancion = sanciones.find(s => s.tipoObjetivo === 'PUBLICACION' && s.objetivoId === pubId && s.activa);
            if (sancion && sancion.id) {
              return this.http.delete(`${environment.moderacionUrl}/moderacion/${sancion.id}`, { responseType: 'text' });
            }
            return of(null);
          })
        );
      })
    ).subscribe({
      next: () => {
        this.foroService.cargarPublicaciones();
      },
      error: (err: unknown) => {
        this.reportarErrorSancion('restaurar la publicación', err);
        this.foroService.cargarPublicaciones();
      }
    });
  }

  eliminarPublicacion(pubId: number): void {
    if (!confirm('¿Estás seguro de eliminar esta publicación permanentemente?')) return;

    this.http.delete(`${environment.foroUrl}/publicaciones/${pubId}`).subscribe({
      next: () => {
        this.foroService.cargarPublicaciones();
      },
      error: (err: any) => {
        console.warn('La publicación tiene comentarios. Eliminándolos primero...');
        
        const pub = this.foroService.publicaciones().find(p => p.id === pubId);
        if (pub && pub.comentarios.length > 0) {
          const deletes = pub.comentarios.map(c => 
            this.http.delete(`${environment.foroUrl}/comentarios/${c.id}`).toPromise()
          );
          
          Promise.all(deletes).then(() => {
            this.http.delete(`${environment.foroUrl}/publicaciones/${pubId}`).subscribe({
              next: () => this.foroService.cargarPublicaciones(),
              error: (e: any) => console.error('Error final al eliminar:', e)
            });
          });
        }
      }
    });
  }

  banearComentario(pubId: number, comId: number): void {
    const adminId = this.obtenerAdminId();
    if (adminId === null) return;

    const motivo = (this.motivoSancion[comId] || '').trim() || 'Comentario inapropiado';

    this.foroService.banearComentario(comId, adminId, motivo).subscribe({
      next: () => {
        this.motivoSancion[comId] = '';
        this.foroService.cargarPublicaciones();
      },
      error: (err: unknown) => this.reportarErrorSancion('sancionar el comentario', err)
    });
  }

  private reportarErrorSancion(accion: string, err: unknown): void {
    console.error(`Error al ${accion}:`, err);

    const detalle = err instanceof HttpErrorResponse
      ? (typeof err.error === 'string' ? err.error : err.error?.message || err.message)
      : err instanceof Error ? err.message : 'Error desconocido';

    alert(`No se pudo ${accion}: ${detalle}`);
  }

  private obtenerAdminId(): number | null {
    const adminId = this.auth.getUsuarioId();
    if (adminId === null) {
      alert('No se pudo identificar al administrador. Cierra sesión e inicia sesión nuevamente.');
    }
    return adminId;
  }

  desbanearComentario(comId: number): void {
    this.http.get<SancionContenido[]>(`${environment.moderacionUrl}/moderacion`).pipe(
      switchMap(sanciones => {
        const sancion = sanciones.find(s => s.tipoObjetivo === 'COMENTARIO' && s.objetivoId === comId && s.activa);
        if (sancion && sancion.id) {
          return this.http.delete(`${environment.moderacionUrl}/moderacion/${sancion.id}`, { responseType: 'text' });
        }
        return of(null);
      })
    ).subscribe({
      next: () => {
        this.foroService.cargarPublicaciones();
      },
      error: (err: unknown) => {
        this.reportarErrorSancion('desbanear el comentario', err);
        this.foroService.cargarPublicaciones();
      }
    });
  }

  eliminarComentario(comId: number): void {
    if (confirm('¿Estás seguro de eliminar este comentario permanentemente?')) {
      this.http.delete(`${environment.foroUrl}/comentarios/${comId}`).subscribe({
        next: () => {
          this.foroService.cargarPublicaciones();
        },
        error: (err: any) => {
          console.error('Error al eliminar comentario:', err);
        }
      });
    }
  }
}