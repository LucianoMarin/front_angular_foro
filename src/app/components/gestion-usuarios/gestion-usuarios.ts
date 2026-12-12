import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../service/auth.service';
import { environment } from '../.././environments/environment';

interface UsuarioAdmin {
  id: number;
  usuario: string;
  intento: number;
  rol: { id: number; nombre: string };
}

@Component({
  selector: 'app-gestion-usuarios',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './gestion-usuarios.html'
})
export class GestionUsuariosComponent implements OnInit {
  private http = inject(HttpClient);
  auth = inject(AuthService);

  usuarios = signal<UsuarioAdmin[]>([]);
  cargando = signal(false);
  mensaje = signal('');

  ngOnInit(): void {
    this.cargarUsuarios();
  }

  cargarUsuarios(): void {
    this.cargando.set(true);
    this.mensaje.set('');
    
    this.http.get<UsuarioAdmin[]>(`${environment.usuariosUrl}/usuarios`).subscribe({
      next: (data) => {
        this.usuarios.set(data);
        this.cargando.set(false);
      },
      error: (err) => {
        console.error(err);
        this.mensaje.set(`Error al cargar usuarios. Código: ${err.status}`);
        this.cargando.set(false);
      }
    });
  }

  cambiarRol(usuario: UsuarioAdmin, nuevoRol: string): void {
    if (usuario.usuario === this.auth.getUsuario()?.usuario) {
      alert('No puedes cambiarte el rol a ti mismo.');
      return;
    }

    const rolId = nuevoRol === 'ROL_ADMIN' ? 2 : 1;
    
    const body = {
      usuario: usuario.usuario,
      intento: usuario.intento,
      rol: { id: rolId, nombre: nuevoRol }
    };

    this.http.put(`${environment.usuariosUrl}/usuarios/${usuario.id}`, body).subscribe({
      next: () => {
        this.mensaje.set(`Rol de ${usuario.usuario} actualizado.`);
        this.cargarUsuarios();
      },
      error: (err) => {
        console.error(err);
        this.mensaje.set('Error al actualizar el rol.');
      }
    });
  }

  cambiarEstado(usuario: UsuarioAdmin): void {
    if (usuario.usuario === this.auth.getUsuario()?.usuario) {
      alert('No puedes bloquearte a ti mismo.');
      return;
    }

    const nuevoIntento = usuario.intento >= 3 ? 0 : 3;
    
    const body = {
      usuario: usuario.usuario,
      intento: nuevoIntento,
      rol: usuario.rol
    };

    this.http.put(`${environment.usuariosUrl}/usuarios/${usuario.id}`, body).subscribe({
      next: () => {
        this.mensaje.set(`Estado de ${usuario.usuario} actualizado.`);
        this.cargarUsuarios();
      },
      error: (err) => {
        console.error(err);
        this.mensaje.set('Error al cambiar el estado.');
      }
    });
  }

  eliminarUsuario(id: number): void {
    if (!confirm('¿Estás seguro de que deseas eliminar este usuario?')) return;

    this.http.delete(`${environment.usuariosUrl}/usuarios/${id}`).subscribe({
      next: () => {
        this.mensaje.set('Usuario eliminado correctamente.');
        this.cargarUsuarios();
      },
      error: () => {
        this.mensaje.set('Error al eliminar el usuario.');
      }
    });
  }
}