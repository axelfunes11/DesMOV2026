import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { from, switchMap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SessionService } from '../services/session.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(SessionService);
  if (!req.url.startsWith(environment.apiUrl + '/') ||
      req.url === environment.apiUrl + '/auth/login') {
    return next(req);
  }
  return from(session.getToken()).pipe(
    switchMap(token => next(token ? req.clone({
      setHeaders: { Authorization: `Bearer ${token}` }
    }) : req))
  );
};
