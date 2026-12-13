import { appConfig } from './app.config';

describe('Configuración de la aplicación', () => {
  it('registra el enrutador y los proveedores HTTP', () => {
    expect(appConfig.providers).toHaveLength(2);
  });
});
