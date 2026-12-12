import { Component, inject, OnInit } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../service/auth.service';
import { environment } from '../../environments/environment';
import { CommonModule } from '@angular/common';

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
  selector: 'app-perfil',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './perfil.html'
})
export class PerfilComponent implements OnInit {
  fb = inject(FormBuilder);
  auth = inject(AuthService);
  router = inject(Router);
  http = inject(HttpClient);

  guardado = false;
  mensaje = '';

  form = this.fb.group({
    nombre: ['', [Validators.required, Validators.minLength(3)]],
    password: ['', [passwordSeguraValidator]]
  });

  ngOnInit(): void {
    const u = this.auth.getUsuario();
    if (!u) {
      this.router.navigate(['/login']);
      return;
    }
    this.form.patchValue({ nombre: u.usuario });
  }

  guardar(): void {
    if (this.form.invalid) return;

    const u = this.auth.getUsuario();
    if (!u || u.id == null) {
      this.mensaje = 'No hay usuario logueado.';
      return;
    }

    const body: any = { usuario: this.form.value.nombre };
    if (this.form.value.password) {
      body.clave = this.form.value.password;
    }

    this.http.put(`${environment.usuariosUrl}/usuarios/${u.id}`, body).subscribe({
      next: () => {
        this.auth.setUsuario({
          id: u.id,
          usuario: this.form.value.nombre!,
          rol: u.rol
        });
        this.guardado = true;
        this.mensaje = 'Perfil actualizado.';
      },
      error: () => {
        this.mensaje = 'No se pudo actualizar el perfil.';
      }
    });
  }
}