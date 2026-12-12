import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ForoService } from '../../service/foro.service';
import { AuthService } from '../../service/auth.service';
import { HttpClient } from '@angular/common/http';
import { environment } from '../.././environments/environment';

@Component({
  selector: 'app-foro',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './foro.html'
})
export class ForoComponent implements OnInit {
  foroService = inject(ForoService);
  auth = inject(AuthService);
  http = inject(HttpClient);
  private fb = inject(FormBuilder);

  categorias = this.foroService.categorias;
  categoriaSeleccionada = '';
  textoBusqueda = '';
  nuevoComentario: { [pubId: number]: string } = {};

  formTema = this.fb.group({
    categoria: ['General'],
    titulo: ['', [Validators.required, Validators.minLength(3)]],
    contenido: ['', [Validators.required, Validators.minLength(5)]]
  });

  get publicacionesFiltradas() {
    const texto = this.textoBusqueda.trim().toLowerCase();
    const catSeleccionada = this.categoriaSeleccionada;

    return this.foroService.publicaciones().filter((pub) => {
      if (pub.sancionada) return false;
      
      if (catSeleccionada && pub.categoria !== catSeleccionada) {
        return false;
      }

      if (texto) {
        return pub.titulo.toLowerCase().includes(texto)
          || pub.contenido.toLowerCase().includes(texto)
          || pub.autorNombre.toLowerCase().includes(texto);
      }
      
      return true;
    });
  }

  ngOnInit(): void {
    this.foroService.cargarPublicaciones();
  }

  publicarTema(): void {
    if (this.formTema.invalid) return;

    const u = this.auth.getUsuario();
    if (!u) {
      alert('Debes iniciar sesión para publicar');
      return;
    }

    const { titulo, contenido, categoria } = this.formTema.getRawValue();

    this.http.get<any[]>(`${environment.usuariosUrl}/usuarios`).subscribe({
      next: (usuarios) => {
        const userReal = usuarios.find(x => x.usuario === u.usuario);
        
        if (!userReal) {
          alert('No se encontró tu usuario en el sistema.');
          return;
        }

        this.foroService.crearPublicacion(titulo!, contenido!, userReal.id, categoria!).subscribe({
          next: () => {
            this.formTema.reset({ categoria: 'General', titulo: '', contenido: '' });
            this.foroService.cargarPublicaciones();
          },
          error: (err) => {
            console.error(err);
            alert('Error al publicar: ' + (err.error?.message || err.statusText));
          }
        });
      }
    });
  }

  comentar(pubId: number): void {
    const texto = (this.nuevoComentario[pubId] || '').trim();
    if (!texto) return;

    const u = this.auth.getUsuario();
    if (!u) {
      alert('Inicia sesión para comentar');
      return;
    }

    this.http.get<any[]>(`${environment.usuariosUrl}/usuarios`).subscribe({
      next: (usuarios) => {
        const userReal = usuarios.find(x => x.usuario === u.usuario);
        if (!userReal) {
          alert('No se encontró tu usuario.');
          return;
        }

        this.foroService.agregarComentario(pubId, texto, userReal.id).subscribe({
          next: () => {
            this.nuevoComentario[pubId] = '';
            this.foroService.cargarPublicaciones();
          }
        });
      }
    });
  }
}