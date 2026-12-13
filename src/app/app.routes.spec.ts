import { routes } from './app.routes';

describe('Rutas de la aplicación', () => {
  it('incluye las páginas y la redirección predeterminada', () => {
    expect(routes.map((route) => route.path)).toEqual([
      '',
      'login',
      'registro',
      'recuperar',
      'foro',
      'admin',
      'admin/usuarios',
      'perfil',
      '**',
    ]);
    expect(routes[0]).toMatchObject({ redirectTo: 'login', pathMatch: 'full' });
    expect(routes[routes.length - 1]).toMatchObject({ redirectTo: 'login' });
  });
});
