import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Capacitor } from '@capacitor/core';
import { IonBackButton, IonButton, IonButtons, IonCard, IonCardContent, IonContent, IonDatetime, IonHeader, IonInput, IonLoading, IonRadio, IonRadioGroup, IonSelect, IonSelectOption, IonTextarea, IonTitle, IonToast, IonToggle, IonToolbar, NavController, ToastController } from '@ionic/angular';

import type { CreateInspectionRequest, Estado, InspectionType, Severidad } from '../../core/models/inspection.model';
import { AuthService } from '../../core/services/auth.service';
import { CameraRecoveryService, validCameraPhoto } from '../../core/services/camera-recovery.service';
import { InspectionService } from '../../core/services/inspection.service';
import { dateOnly, evidenceCount, followUpAfterInspection, noFutureDate, todayGuatemala, trimmedLength } from '../../validators/inspection.validators';

@Component({
  selector: 'app-nueva-inspeccion',
  standalone: true,
  imports: [ReactiveFormsModule, IonBackButton, IonButton, IonButtons, IonCard, IonCardContent, IonContent, IonDatetime, IonHeader, IonInput, IonLoading, IonRadio, IonRadioGroup, IonSelect, IonSelectOption, IonTextarea, IonTitle, IonToast, IonToggle, IonToolbar],
  templateUrl: './nueva-inspeccion.page.html',
  styleUrls: ['./nueva-inspeccion.page.scss'],
})
export class NuevaInspeccionPage {
  private readonly fb = inject(FormBuilder);
  private readonly inspections = inject(InspectionService);
  private readonly auth = inject(AuthService);
  private readonly cameraRecovery = inject(CameraRecoveryService);
  private readonly nav = inject(NavController);
  private readonly toast = inject(ToastController);
  private readonly destroyRef = inject(DestroyRef);
  readonly types = signal<InspectionType[]>([]);
  readonly busy = signal(false);
  readonly capturing = signal(false);
  readonly message = signal('');
  readonly toastOpen = signal(false);
  readonly toastColor = signal<'success' | 'danger'>('danger');
  readonly severities: Severidad[] = ['Baja', 'Media', 'Alta', 'Crítica'];

  readonly form = this.fb.group({
    sitio: this.fb.nonNullable.control('', [Validators.required, trimmedLength(5, 60)]),
    tipoId: this.fb.control<number | null>(null, Validators.required),
    fecha: this.fb.nonNullable.control(todayGuatemala(), [Validators.required, noFutureDate]),
    estado: this.fb.control<Estado | null>(null, Validators.required),
    severidad: this.fb.control<Severidad | null>(null),
    observaciones: this.fb.nonNullable.control('', trimmedLength(0, 5000)),
    requiereSeguimiento: this.fb.nonNullable.control(false),
    fechaSeguimiento: this.fb.control<string | null>({ value: null, disabled: true }),
    fotografias: this.fb.nonNullable.control<string[]>([]),
  }, { validators: [followUpAfterInspection, evidenceCount] });

  get c(): typeof this.form.controls {
  return this.form.controls;
}
  get nonConforming(): boolean { return this.c.estado.value === 'No conforme'; }
  get minPhotos(): number { return this.nonConforming && this.c.severidad.value === 'Crítica' ? 2 : 1; }

  constructor() {
    this.c.estado.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.applyStateRules());
    this.c.requiereSeguimiento.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.applyFollowUpRules());
    this.applyStateRules();
    this.applyFollowUpRules();
  }

  private applyStateRules(): void {
    if (this.nonConforming) {
      this.c.severidad.enable({ emitEvent: false });
      this.c.severidad.setValidators(Validators.required);
      this.c.observaciones.setValidators([Validators.required, trimmedLength(20, 5000)]);
    } else {
      this.c.severidad.reset(null, { emitEvent: false });
      this.c.severidad.clearValidators();
      this.c.severidad.disable({ emitEvent: false });
      this.c.observaciones.setValidators(trimmedLength(0, 5000));
    }
    this.c.severidad.updateValueAndValidity({ emitEvent: false });
    this.c.observaciones.updateValueAndValidity({ emitEvent: false });
    this.form.updateValueAndValidity({ emitEvent: false });
  }

  private applyFollowUpRules(): void {
    if (this.c.requiereSeguimiento.value) {
      this.c.fechaSeguimiento.enable({ emitEvent: false });
      this.c.fechaSeguimiento.setValidators(Validators.required);
    } else {
      this.c.fechaSeguimiento.reset(null, { emitEvent: false });
      this.c.fechaSeguimiento.clearValidators();
      this.c.fechaSeguimiento.disable({ emitEvent: false });
    }
    this.c.fechaSeguimiento.updateValueAndValidity({ emitEvent: false });
    this.form.updateValueAndValidity({ emitEvent: false });
  }

  async ionViewWillEnter(): Promise<void> {
    const recovered = this.cameraRecovery.consume();
    if (recovered) {
      this.form.patchValue(recovered.form, { emitEvent: false });
      this.applyStateRules();
      this.applyFollowUpRules();
      this.c.fotografias.markAsDirty();
      this.c.fotografias.markAsTouched();
      this.form.updateValueAndValidity();
      this.notify(recovered.message, recovered.success ? 'success' : 'danger');
      await this.cameraRecovery.clear().catch(() => undefined);
    }
    await this.loadTypes();
  }

  async loadTypes(): Promise<void> {
    this.busy.set(true);
    try {
      this.types.set(await this.inspections.getTypes());
      if (!this.types().some(t => t.id === this.c.tipoId.value)) this.c.tipoId.reset(null);
    } catch (error: unknown) {
      await this.handleError(error, 'No se pudieron cargar las categorías.');
    } finally { this.busy.set(false); }
  }

  invalid(control: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[control];
    return c.invalid && (c.touched || c.dirty);
  }

  async capturePhoto(): Promise<void> {
    if (this.busy() || this.capturing() || this.c.fotografias.value.length >= 3) return;
    if (!Capacitor.isNativePlatform()) {
      this.notify('La evidencia se captura desde el dispositivo Android físico.', 'danger');
      return;
    }
    this.capturing.set(true);
    let remembered = false;
    try {
      let permission = await Camera.checkPermissions();
      if (permission.camera === 'prompt' || permission.camera === 'prompt-with-rationale') {
        permission = await Camera.requestPermissions({ permissions: ['camera'] });
      }
      if (permission.camera !== 'granted') {
        this.notify('Permiso de cámara denegado. Habilítalo en Ajustes > Aplicaciones > InspectaApp > Permisos.', 'danger');
        return;
      }
      await this.cameraRecovery.remember(this.form.getRawValue());
      remembered = true;
      const photo = await Camera.getPhoto({
        source: CameraSource.Camera,
        resultType: CameraResultType.Base64,
        quality: 40,
        width: 800,
        height: 800,
        correctOrientation: true,
        allowEditing: false,
        saveToGallery: false,
      });
      const data = validCameraPhoto(photo);
      if (!data) {
        this.notify('No se obtuvo una fotografía JPEG válida de hasta 2 MB. Intenta nuevamente.', 'danger');
        return;
      }
      if (this.c.fotografias.value.length < 3) {
        this.c.fotografias.setValue([...this.c.fotografias.value, data]);
        this.c.fotografias.markAsDirty();
        this.c.fotografias.markAsTouched();
        this.form.updateValueAndValidity();
        this.notify('Fotografía agregada correctamente.', 'success');
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      const code = (error as { code?: string } | null)?.code;
      if (code === 'OS-PLUG-CAMR-0006' || /cancel/i.test(message)) return;
      if (code === 'OS-PLUG-CAMR-0003' || /permission|denied|permiso/i.test(message)) {
        this.notify('No hay acceso a la cámara. Revisa los permisos en Ajustes.', 'danger');
      } else {
        this.notify('No se pudo capturar la fotografía. Intenta nuevamente.', 'danger');
      }
    } finally {
      if (remembered) await this.cameraRecovery.clear().catch(() => undefined);
      this.capturing.set(false);
    }
  }

  removePhoto(index: number): void {
    if (this.busy() || this.capturing()) return;
    this.c.fotografias.setValue(this.c.fotografias.value.filter((_, i) => i !== index));
    this.c.fotografias.markAsDirty();
    this.c.fotografias.markAsTouched();
    this.form.updateValueAndValidity();
  }

  async save(): Promise<void> {
    if (this.form.invalid || this.busy() || this.capturing() || this.types().length === 0) return;
    const value = this.form.getRawValue();
    if (value.tipoId === null || value.estado === null) return;
    const payload: CreateInspectionRequest = {
      sitio: value.sitio.trim(), tipoId: value.tipoId, fecha: dateOnly(value.fecha),
      estado: value.estado, severidad: this.nonConforming ? value.severidad : null,
      observaciones: value.observaciones.trim(), requiereSeguimiento: value.requiereSeguimiento,
      fechaSeguimiento: value.requiereSeguimiento ? dateOnly(value.fechaSeguimiento) : null,
      fotografias: value.fotografias,
    };
    this.busy.set(true);
    try {
      const created = await this.inspections.create(payload);
      this.form.reset({ fecha: todayGuatemala(), requiereSeguimiento: false, fotografias: [] });
      this.busy.set(false);
      const confirmation = await this.toast.create({
        message: `Inspección registrada: ${created.codigo}`,
        color: 'success', duration: 3500, position: 'top',
      });
      await confirmation.present();
      await this.nav.navigateBack('/inspecciones');
    } catch (error: unknown) {
      await this.handleError(error, 'No se pudo registrar la inspección.');
    } finally { this.busy.set(false); }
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
      if (typeof error.error?.body?.detail === 'string') {
        this.notify(error.error.body.detail, 'danger');
        return;
      }
      if (error.status === 0) { this.notify('No se pudo conectar al servidor.', 'danger'); return; }
    }
    this.notify(fallback, 'danger');
  }
}
