import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../services/auth.service';
import { SessionService } from '../services/session.service';

export const authGuard: CanActivateFn = async () => {
  const session = inject(SessionService);
  const auth = inject(AuthService);
  const router = inject(Router);
  const token = await session.getToken();
  if (!token) return router.createUrlTree(['/login']);
  try {
    await auth.getProfile();
    return true;
  } catch (error) {
    if (error instanceof HttpErrorResponse && error.status === 401) {
      await session.clearSession();
    }
    return router.createUrlTree(['/login']);
  }
};
