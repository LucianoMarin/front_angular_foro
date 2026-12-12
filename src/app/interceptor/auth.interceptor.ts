import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '../service/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.getToken();

  const esApi = req.url.includes('/usuarios') 
    || req.url.includes('/publicaciones')
    || req.url.includes('/comentarios')
    || req.url.includes('/moderacion');

  if (token && esApi && !req.url.includes('/auth/login')) {
    const cloned = req.clone({
      setHeaders: { 
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
    return next(cloned);
  }
  return next(req);
};