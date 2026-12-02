import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { IonButton, IonCard, IonCardContent, IonContent, IonInput, IonLoading, IonToast, NavController } from '@ionic/angular';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, IonButton, IonCard, IonCardContent, IonContent, IonInput, IonLoading, IonToast],
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly nav = inject(NavController);
  email = '';
  password = '';
  readonly busy = signal(false);
  readonly message = signal('');
  readonly toastOpen = signal(false);

  async login(form: NgForm): Promise<void> {
    if (form.invalid || this.busy()) return;
    this.busy.set(true);
    try {
      await this.auth.login({ email: this.email.trim(), password: this.password });
      form.resetForm({ email: '', password: '' });
      this.busy.set(false);
      await this.nav.navigateRoot('/inspecciones');
    } catch (error: unknown) {
      const status = error instanceof HttpErrorResponse ? error.status : undefined;
      this.message.set(status === 401 || status === 400
        ? 'Correo o contraseña incorrectos.'
        : status === 0 ? 'No se pudo conectar al servidor. Revisa tu conexión.'
        : 'No se pudo iniciar sesión. Intenta nuevamente.');
      this.toastOpen.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}
