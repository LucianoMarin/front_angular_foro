import { FormControl } from '@angular/forms';
import { passwordSeguraValidator } from './password.validator';

describe('Validador de contraseña', () => {
  const validate = (value: string) => passwordSeguraValidator(new FormControl(value));

  it('permite dejar vacía una contraseña opcional', () => {
    expect(validate('')).toBeNull();
  });

  it('rechaza una contraseña demasiado corta', () => {
    expect(validate('a1!')).toEqual({ minLongitud: true });
  });

  it('rechaza una contraseña demasiado larga', () => {
    expect(validate('Abcdefgh123456789012!')).toEqual({ maxLongitud: true });
  });

  it('requiere letras y números', () => {
    expect(validate('12345678!')).toEqual({ letrasYNumeros: true });
    expect(validate('Abcdefgh!')).toEqual({ letrasYNumeros: true });
  });

  it('requiere un carácter especial', () => {
    expect(validate('Abcdefgh123')).toEqual({ caracterEspecial: true });
  });

  it('acepta una contraseña que cumple todas las reglas', () => {
    expect(validate('Abcdef12!')).toBeNull();
  });
});
