import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { IonBackButton, IonButton, IonButtons, IonCard, IonCardContent, IonContent, IonDatetime, IonHeader, IonInput, IonLoading, IonRadio, IonRadioGroup, IonSelect, IonSelectOption, IonTextarea, IonTitle, IonToast, IonToggle, IonToolbar, NavController } from '@ionic/angular';
import { CreateInspectionRequest, Estado, InspectionType, Severidad } from '../../core/models/inspection.model';
import { AuthService } from '../../core/services/auth.service';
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
  private readonly nav = inject(NavController);
  private readonly destroyRef = inject(DestroyRef);
  readonly types = signal<InspectionType[]>([]);
  readonly busy = signal(false);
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

  get c() { return this.form.controls; }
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

  async save(): Promise<void> {
    if (this.form.invalid || this.busy()) return;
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
      this.notify(`Inspección registrada: ${created.codigo}`, 'success');
      // La navegación definitiva al listado se integrará junto con la cámara.
      this.form.reset({ fecha: todayGuatemala(), requiereSeguimiento: false, fotografias: [] });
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
