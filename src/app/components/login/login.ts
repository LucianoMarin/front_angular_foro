import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../service/auth.service';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './login.html'
})
export class LoginComponent {
  fb = inject(FormBuilder);
  auth = inject(AuthService);
  router = inject(Router);
  
  errorLogin = false;
  mensajeError = 'Credenciales incorrectas.';

  form = this.fb.group({
    usuario: ['', [Validators.required, Validators.minLength(3)]],
    password: ['', Validators.required]
  });

  ingresar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.errorLogin = false;

    const usuario = (this.form.value.usuario || '').trim();
    const password = (this.form.value.password || '').trim();

    this.auth.login(usuario, password).subscribe({
      next: () => {
        if (this.auth.getToken()) {
          this.router.navigate(['/foro']).then(() => {
            setTimeout(() => {
              window.location.reload();
            }, 100);
          });
        }
      },
      error: (err: Error) => {
        this.mensajeError = err.message;
        this.errorLogin = true;
      }
    });
  }
}