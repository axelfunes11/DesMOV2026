import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { IonButton, IonButtons, IonCard, IonCardContent, IonChip, IonContent, IonFab, IonFabButton, IonHeader, IonLoading, IonRefresher, IonRefresherContent, IonSearchbar, IonSegment, IonSegmentButton, IonLabel, IonTitle, IonToast, IonToolbar, NavController } from '@ionic/angular';

import type { InspectorProfile } from '../../core/models/auth.model';
import type { Estado, Inspection } from '../../core/models/inspection.model';
import { AuthService } from '../../core/services/auth.service';
import { InspectionService } from '../../core/services/inspection.service';

type Filter = 'Todas' | Estado;

@Component({
  selector: 'app-inspecciones',
  standalone: true,
  imports: [IonButton, IonButtons, IonCard, IonCardContent, IonChip, IonContent, IonFab, IonFabButton, IonHeader, IonLoading, IonRefresher, IonRefresherContent, IonSearchbar, IonSegment, IonSegmentButton, IonLabel, IonTitle, IonToast, IonToolbar],
  templateUrl: './inspecciones.page.html',
  styleUrls: ['./inspecciones.page.scss'],
})
export class InspeccionesPage {
  private readonly auth = inject(AuthService);
  private readonly inspections = inject(InspectionService);
  private readonly nav = inject(NavController);
  private revision = 0;
  readonly profile = signal<InspectorProfile | null>(null);
  readonly items = signal<Inspection[]>([]);
  readonly thumbnails = signal<Record<number, string>>({});
  readonly photoFailures = signal<Record<number, boolean>>({});
  readonly busy = signal(false);
  readonly failed = signal(false);
  readonly filter = signal<Filter>('Todas');
  readonly search = signal('');
  readonly message = signal('');
  readonly toastOpen = signal(false);
  readonly visibleItems = computed(() => {
    const query = this.search().trim().toLocaleLowerCase('es');
    return this.items().filter(item => !query ||
      item.sitio.toLocaleLowerCase('es').includes(query) ||
      item.codigo.toLocaleLowerCase('es').includes(query));
  });

  async ionViewWillEnter(): Promise<void> {
    await this.load();
  }

  ionViewWillLeave(): void {
    this.revision++;
    this.busy.set(false);
    this.items.set([]);
    this.releasePhotos();
  }

  ngOnDestroy(): void {
    this.revision++;
    this.releasePhotos();
  }

  private releasePhotos(): void {
    Object.values(this.thumbnails()).forEach(url => URL.revokeObjectURL(url));
    this.thumbnails.set({});
    this.photoFailures.set({});
  }

  async load(showLoading = true): Promise<void> {
    const version = ++this.revision;
    this.busy.set(showLoading);
    this.failed.set(false);
    this.items.set([]);
    this.releasePhotos();
    const selected = this.filter();
    try {
      const [profile, records] = await Promise.all([
        this.auth.getProfile(),
        this.inspections.list(selected === 'Todas' ? undefined : selected),
      ]);
      if (version !== this.revision) return;
      this.profile.set(profile);
      this.items.set(records);
      this.busy.set(false);
      // Descargar las miniaturas por lotes pequeños con el interceptor JWT.
      for (let i = 0; i < records.length; i += 4) {
        if (version !== this.revision) return;
        await Promise.all(records.slice(i, i + 4).map(item => this.loadThumbnail(item, version)));
      }
    } catch (error: unknown) {
      if (version !== this.revision) return;
      if (error instanceof HttpErrorResponse && error.status === 401) {
        await this.logout();
      } else {
        this.failed.set(true);
        this.notify('No se pudieron cargar las inspecciones. Intenta nuevamente.');
      }
    } finally {
      if (version === this.revision) this.busy.set(false);
    }
  }

  private async loadThumbnail(item: Inspection, version: number): Promise<void> {
    const first = item.fotografias?.[0];
    if (!first) {
      if (version === this.revision) this.photoFailures.update(values => ({ ...values, [item.id]: true }));
      return;
    }
    try {
      const blob = await this.inspections.getPhoto(first.id);
      if (version !== this.revision) return;
      const url = URL.createObjectURL(blob);
      this.thumbnails.update(values => ({ ...values, [item.id]: url }));
    } catch {
      if (version === this.revision) this.photoFailures.update(values => ({ ...values, [item.id]: true }));
    }
  }

  async changeFilter(value: unknown): Promise<void> {
    if (value !== 'Todas' && value !== 'Conforme' && value !== 'No conforme') return;
    if (value === this.filter()) return;
    this.filter.set(value);
    await this.load();
  }

  async refresh(event: Event): Promise<void> {
    try {
      await this.load(false);
    } finally {
      const target = event.target as (EventTarget & { complete?: () => Promise<void> | void }) | null;
      await target?.complete?.();
    }
  }

  formatDate(value: string): string {
    const date = value.slice(0, 10);
    const parts = date.split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : value;
  }

  severityColor(severity: string): string {
    if (severity === 'Crítica' || severity === 'Alta') return 'danger';
    if (severity === 'Media') return 'warning';
    return 'medium';
  }

  async openDetail(id: number): Promise<void> {
    await this.nav.navigateForward(['/inspecciones', id]);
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
      this.revision++;
      this.busy.set(false);
      this.profile.set(null);
      this.items.set([]);
      this.releasePhotos();
      await this.nav.navigateRoot('/login');
    } catch {
      this.notify('No se pudo cerrar la sesión. Intenta nuevamente.');
    }
  }

  private notify(message: string): void {
    this.message.set(message);
    this.toastOpen.set(true);
  }
}
