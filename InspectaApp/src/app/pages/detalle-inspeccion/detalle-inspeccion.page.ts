import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { IonAlert, IonBackButton, IonButton, IonButtons, IonCard, IonCardContent, IonChip, IonCol, IonContent, IonGrid, IonHeader, IonLoading, IonModal, IonRow, IonTitle, IonToolbar, NavController, ToastController } from '@ionic/angular';

import type { Inspection } from '../../core/models/inspection.model';
import { AuthService } from '../../core/services/auth.service';
import { InspectionService } from '../../core/services/inspection.service';

@Component({
  selector: 'app-detalle-inspeccion',
  standalone: true,
  imports: [IonAlert, IonBackButton, IonButton, IonButtons, IonCard, IonCardContent, IonChip, IonCol, IonContent, IonGrid, IonHeader, IonLoading, IonModal, IonRow, IonTitle, IonToolbar],
  templateUrl: './detalle-inspeccion.page.html',
  styleUrls: ['./detalle-inspeccion.page.scss'],
})
export class DetalleInspeccionPage {
  private readonly route = inject(ActivatedRoute);
  private readonly inspections = inject(InspectionService);
  private readonly auth = inject(AuthService);
  private readonly nav = inject(NavController);
  private readonly toast = inject(ToastController);
  private revision = 0;

  readonly item = signal<Inspection | null>(null);
  readonly photos = signal<Record<number, string>>({});
  readonly photoFailures = signal<Record<number, boolean>>({});
  readonly busy = signal(false);
  readonly deleting = signal(false);
  readonly failed = signal(false);
  readonly selectedPhoto = signal<string | null>(null);
  readonly confirmOpen = signal(false);
  readonly deleteButtons = [
    { text: 'Cancelar', role: 'cancel' },
    { text: 'Eliminar', role: 'confirm' },
  ];

  async ionViewWillEnter(): Promise<void> {
    await this.load();
  }

  ionViewWillLeave(): void {
    this.revision++;
    this.busy.set(false);
    this.confirmOpen.set(false);
    this.releasePhotos();
    this.item.set(null);
  }

  ngOnDestroy(): void {
    this.revision++;
    this.releasePhotos();
  }

  private releasePhotos(): void {
    this.selectedPhoto.set(null);
    Object.values(this.photos()).forEach(url => URL.revokeObjectURL(url));
    this.photos.set({});
    this.photoFailures.set({});
  }

  async load(): Promise<void> {
    const version = ++this.revision;
    const rawId = this.route.snapshot.paramMap.get('id');
    const id = Number(rawId);
    this.item.set(null);
    this.failed.set(false);
    this.releasePhotos();
    if (!rawId || !/^\d+$/.test(rawId) || !Number.isSafeInteger(id) || id < 1) {
      await this.notify('Identificador de inspección inválido.', 'danger');
      await this.nav.navigateRoot('/inspecciones');
      return;
    }
    this.busy.set(true);
    try {
      const record = await this.inspections.detail(id);
      if (version !== this.revision) return;
      this.item.set(record);
      this.busy.set(false);
      await Promise.all(record.fotografias.map(async photo => {
        try {
          const blob = await this.inspections.getPhoto(photo.id);
          if (version !== this.revision) return;
          const url = URL.createObjectURL(blob);
          this.photos.update(values => ({ ...values, [photo.id]: url }));
        } catch {
          if (version === this.revision) this.photoFailures.update(values => ({ ...values, [photo.id]: true }));
        }
      }));
    } catch (error: unknown) {
      if (version !== this.revision) return;
      this.busy.set(false);
      if (!(await this.handleAccessError(error))) {
        this.failed.set(true);
        await this.notify('No se pudo cargar la inspección. Intenta nuevamente.', 'danger');
      }
    } finally {
      if (version === this.revision) this.busy.set(false);
    }
  }

  formatDate(value: string | null | undefined): string {
    if (!value) return 'No aplica';
    const parts = value.slice(0, 10).split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : value;
  }

  openPhoto(url: string): void {
    this.selectedPhoto.set(url);
  }

  async onDeleteDismiss(event: Event): Promise<void> {
    this.confirmOpen.set(false);
    const role = (event as CustomEvent<{ role?: string }>).detail?.role;
    if (role === 'confirm') await this.remove();
  }

  private async remove(): Promise<void> {
    const record = this.item();
    if (!record || this.deleting()) return;
    this.deleting.set(true);
    try {
      await this.inspections.remove(record.id);
      this.deleting.set(false);
      await this.notify(`Inspección ${record.codigo} eliminada.`, 'success');
      await this.nav.navigateBack('/inspecciones');
    } catch (error: unknown) {
      this.deleting.set(false);
      if (!(await this.handleAccessError(error))) {
        await this.notify('No se pudo eliminar la inspección. Intenta nuevamente.', 'danger');
      }
    } finally {
      this.deleting.set(false);
    }
  }

  private async handleAccessError(error: unknown): Promise<boolean> {
    if (!(error instanceof HttpErrorResponse)) return false;
    if (error.status === 401) {
      await this.auth.logout();
      await this.notify('Tu sesión ha expirado. Inicia sesión nuevamente.', 'danger');
      await this.nav.navigateRoot('/login');
      return true;
    }
    if (error.status === 404 || error.status === 403) {
      await this.notify(error.status === 404 ? 'Inspección no encontrada.' : 'No tienes acceso a esta inspección.', 'danger');
      await this.nav.navigateRoot('/inspecciones');
      return true;
    }
    return false;
  }

  private async notify(message: string, color: 'success' | 'danger'): Promise<void> {
    const toast = await this.toast.create({ message, color, duration: 3000, position: 'top' });
    await toast.present();
  }
}
