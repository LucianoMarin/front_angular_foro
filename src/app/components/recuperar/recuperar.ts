import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { environment } from '../.././environments/environment';

function passwordSeguraValidator(control: AbstractControl): ValidationErrors | null {
  const valor: string = control.value || '';
  if (!valor) return null;

  const errores: ValidationErrors = {};
  if (valor.length < 8) errores['minLongitud'] = true;
  if (valor.length > 20) errores['maxLongitud'] = true;
  if (!/(?=.*[a-zA-Z])(?=.*\d)/.test(valor)) errores['letrasYNumeros'] = true;
  if (!/[!@#$%^&*(),.?":{}|<>]/.test(valor)) errores['caracterEspecial'] = true;

  return Object.keys(errores).length > 0 ? errores : null;
}

@Component({
  selector: 'app-recuperar',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './recuperar.html'
})
export class RecuperarComponent {
  private fb = inject(FormBuilder);
  private http = inject(HttpClient);

  mensaje = signal('');
  cargando = signal(false);

  form = this.fb.group({
    usuario: ['', [Validators.required, Validators.minLength(3)]],
    nuevaPassword: ['', [Validators.required, passwordSeguraValidator]]
  });

  cambiar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.cargando.set(true);
    this.mensaje.set('');

    const { usuario, nuevaPassword } = this.form.value;

    this.http.get<any[]>(`${environment.usuariosUrl}/usuarios`).subscribe({
      next: (lista) => {
        const encontrado = lista.find(u => u.usuario === usuario);
        
        if (!encontrado) {
          this.cargando.set(false);
          this.mensaje.set('El usuario ingresado no existe.');
          return;
        }

        const body = {
          ...encontrado,
          clave: nuevaPassword
        };

        this.http.put(`${environment.usuariosUrl}/usuarios/${encontrado.id}`, body).subscribe({
          next: () => {
            this.cargando.set(false);
            this.mensaje.set('Contraseña actualizada correctamente. Ya puedes iniciar sesión.');
            this.form.reset();
          },
          error: () => {
            this.cargando.set(false);
            this.mensaje.set('No se pudo actualizar la contraseña. Intenta de nuevo.');
          }
        });
      },
      error: () => {
        this.cargando.set(false);
        this.mensaje.set('Error al conectar con el servidor.');
      }
    });
  }
}