import { Routes } from '@angular/router';
import { LoginComponent } from './components/login/login';
import { RegistroComponent } from './components/registro/registro';
import { RecuperarComponent } from './components/recuperar/recuperar';
import { ForoComponent } from './components/foro/foro';
import { AdminComponent } from './components/admin/admin';
import { PerfilComponent } from './components/perfil/perfil';
import { GestionUsuariosComponent } from './components/gestion-usuarios/gestion-usuarios';

export const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'login', component: LoginComponent },
  { path: 'registro', component: RegistroComponent },
  { path: 'recuperar', component: RecuperarComponent },
  { path: 'foro', component: ForoComponent },
  { path: 'admin', component: AdminComponent },
  { path: 'admin/usuarios', component: GestionUsuariosComponent },
  { path: 'perfil', component: PerfilComponent },
  { path: '**', redirectTo: 'login' }
];