import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { IonButton, IonButtons, IonCard, IonCardContent, IonContent, IonFab, IonFabButton, IonHeader, IonLoading, IonTitle, IonToast, IonToolbar, NavController } from '@ionic/angular';
import { InspectorProfile } from '../../core/models/auth.model';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-inspecciones',
  standalone: true,
  imports: [IonButton, IonButtons, IonCard, IonCardContent, IonContent, IonFab, IonFabButton, IonHeader, IonLoading, IonTitle, IonToast, IonToolbar],
  templateUrl: './inspecciones.page.html',
  styleUrls: ['./inspecciones.page.scss'],
})
export class InspeccionesPage {
  private readonly auth = inject(AuthService);
  private readonly nav = inject(NavController);
  readonly profile = signal<InspectorProfile | null>(null);
  readonly busy = signal(false);
  readonly message = signal('');
  readonly toastOpen = signal(false);

  async ionViewWillEnter(): Promise<void> {
    this.profile.set(null);
    this.busy.set(true);
    try {
      this.profile.set(await this.auth.getProfile());
    } catch (error: unknown) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        await this.logout();
      } else {
        this.message.set('No se pudo cargar el perfil.');
        this.toastOpen.set(true);
      }
    } finally {
      this.busy.set(false);
    }
  }

  async newInspection(): Promise<void> {
    await this.nav.navigateForward('/inspecciones/nueva');
  }

  async openProfile(): Promise<void> {
    await this.nav.navigateForward('/perfil');
  }

  async logout(): Promise<void> {
    try {
      await this.auth.logout();
      this.profile.set(null);
      await this.nav.navigateRoot('/login');
    } catch {
      this.message.set('No se pudo cerrar la sesión. Intenta nuevamente.');
      this.toastOpen.set(true);
    }
  }
}
