import { inject, Injectable, NgZone } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import type { RestoredListenerEvent } from '@capacitor/app';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { filter, firstValueFrom } from 'rxjs';

import type { Estado, Severidad } from '../models/inspection.model';

import { AuthService } from './auth.service';

export interface InspectionDraft {
  sitio: string;
  tipoId: number | null;
  fecha: string;
  estado: Estado | null;
  severidad: Severidad | null;
  observaciones: string;
  requiereSeguimiento: boolean;
  fechaSeguimiento: string | null;
  fotografias: string[];
}
interface PendingCapture {
  owner: number;
  savedAt: number;
  form: InspectionDraft;
}
interface RecoveredCapture {
  form: InspectionDraft;
  message: string;
  success: boolean;
}

// IndexedDB can store large Base64 photos without filling native Preferences.
async function draftStore<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('inspecta-camera-recovery', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('drafts');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('drafts', mode);
      const request = action(tx.objectStore('drafts'));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error ?? request.error);
      tx.onabort = () => reject(tx.error ?? new Error('No se pudo conservar el borrador'));
    });
  } finally {
    db.close();
  }
}

export function validCameraPhoto(photo: unknown): string | null {
  const value = photo as { base64String?: unknown; format?: unknown } | null;
  const data = value?.base64String;
  if (typeof data !== 'string' || typeof value?.format !== 'string' || !['jpeg', 'jpg'].includes(value.format.toLowerCase()) || !data.startsWith('/9j/')) return null;
  const padding = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0;
  if (data.length * 3 / 4 - padding > 2 * 1024 * 1024 || data.length > 2800000) return null;
  return data;
}

@Injectable({ providedIn: 'root' })
export class CameraRecoveryService {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly zone = inject(NgZone);
  private recovered: RecoveredCapture | null = null;
  private initialized = false;

  async initialize(): Promise<void> {
    if (this.initialized || Capacitor.getPlatform() !== 'android') return;
    this.initialized = true;
    await App.addListener('appRestoredResult', event => {
      void this.zone.run(() => this.restore(event)).catch(error => {
        console.error('InspectaApp: recuperación de cámara fallida', error);
      });
    });
  }

  async remember(form: InspectionDraft): Promise<void> {
    const profile = await this.auth.getProfile();
    const draft: PendingCapture = { owner: profile.id, savedAt: Date.now(), form };
    await draftStore('readwrite', store => store.put(draft, 'pending'));
  }

  async clear(): Promise<void> {
    await draftStore('readwrite', store => store.delete('pending'));
  }

  consume(): RecoveredCapture | null {
    const result = this.recovered;
    this.recovered = null;
    return result;
  }

  private async restore(event: RestoredListenerEvent): Promise<void> {
    if (event.pluginId !== 'Camera' || event.methodName !== 'getPhoto') return;
    const draft: PendingCapture | undefined = await draftStore('readonly', store => store.get('pending'));
    if (!draft) return;
    if (Date.now() - draft.savedAt > 60 * 60 * 1000) {
      await this.clear();
      return;
    }
    const profile = await this.auth.getProfile();
    if (profile.id !== draft.owner) {
      await this.clear();
      return;
    }
    const photo = event.success ? validCameraPhoto(event.data) : null;
    const photos = draft.form.fotografias;
    const success = !!photo && photos.length < 3;
    this.recovered = {
      form: { ...draft.form, fotografias: success && photo ? [...photos, photo] : photos },
      success,
      message: success ? 'Fotografía recuperada correctamente.' : 'Formulario recuperado. Vuelve a capturar la fotografía.',
    };
    // Let the initial guarded dashboard navigation finish before opening the form.
    if (!this.router.navigated) {
      await firstValueFrom(this.router.events.pipe(filter(event => event instanceof NavigationEnd)));
    }
    const opened = await this.router.navigateByUrl('/inspecciones/nueva', { replaceUrl: true });
    if (opened && this.recovered === null) await this.clear();
  }
}
