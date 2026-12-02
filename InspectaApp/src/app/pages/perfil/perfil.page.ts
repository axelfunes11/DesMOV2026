import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { IonBackButton, IonButton, IonButtons, IonCard, IonCardContent, IonContent, IonHeader, IonInput, IonLoading, IonTitle, IonToast, IonToolbar, NavController } from '@ionic/angular';
import { InspectorProfile, UpdateProfileRequest } from '../../core/models/auth.model';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [FormsModule, IonBackButton, IonButton, IonButtons, IonCard, IonCardContent, IonContent, IonHeader, IonInput, IonLoading, IonTitle, IonToast, IonToolbar],
  templateUrl: './perfil.page.html',
  styleUrls: ['./perfil.page.scss'],
})
export class PerfilPage {
  private readonly auth = inject(AuthService);
  private readonly nav = inject(NavController);
  readonly profile = signal<InspectorProfile | null>(null);
  readonly busy = signal(false);
  readonly saving = signal(false);
  readonly message = signal('');
  readonly toastOpen = signal(false);
  readonly toastColor = signal<'success' | 'danger'>('danger');
  data: UpdateProfileRequest = { nombreCompleto: '', telefono: '', cargo: '', zonaAsignada: '' };

  async ionViewWillEnter(): Promise<void> {
    this.profile.set(null);
    this.busy.set(true);
    try {
      this.setProfile(await this.auth.getProfile());
    } catch (error: unknown) {
      await this.handleError(error, 'No se pudo cargar el perfil.');
    } finally {
      this.busy.set(false);
    }
  }

  private setProfile(profile: InspectorProfile): void {
    this.data = {
      nombreCompleto: profile.nombreCompleto ?? '',
      telefono: profile.telefono ?? '',
      cargo: profile.cargo ?? '',
      zonaAsignada: profile.zonaAsignada ?? '',
    };
    this.profile.set(profile);
  }

  get payload(): UpdateProfileRequest {
    return {
      nombreCompleto: this.data.nombreCompleto.trim(),
      telefono: this.data.telefono.trim(),
      cargo: this.data.cargo.trim(),
      zonaAsignada: this.data.zonaAsignada.trim(),
    };
  }

  get validData(): boolean {
    const { nombreCompleto, telefono, cargo, zonaAsignada } = this.payload;
    return nombreCompleto.length >= 3 && nombreCompleto.length <= 100 &&
      telefono.length >= 7 && telefono.length <= 30 &&
      cargo.length >= 2 && cargo.length <= 100 &&
      zonaAsignada.length >= 2 && zonaAsignada.length <= 100;
  }

  async save(form: NgForm): Promise<void> {
    if (!this.profile() || form.invalid || !this.validData || this.busy()) return;
    this.busy.set(true);
    this.saving.set(true);
    try {
      this.setProfile(await this.auth.updateProfile(this.payload));
      form.resetForm(this.data);
      this.notify('Perfil actualizado correctamente.', 'success');
    } catch (error: unknown) {
      await this.handleError(error, 'No se pudo actualizar el perfil.');
    } finally {
      this.saving.set(false);
      this.busy.set(false);
    }
  }

  private notify(message: string, color: 'success' | 'danger'): void {
    this.message.set(message);
    this.toastColor.set(color);
    this.toastOpen.set(true);
  }

  private async handleError(error: unknown, fallback: string): Promise<void> {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 401) {
        await this.auth.logout();
        await this.nav.navigateRoot('/login');
        return;
      }
      if (error.status === 422 && typeof error.error?.body?.detail === 'string') {
        this.notify(error.error.body.detail, 'danger');
        return;
      }
      if (error.status === 0) {
        this.notify('No se pudo conectar al servidor.', 'danger');
        return;
      }
    }
    this.notify(fallback, 'danger');
  }
}
