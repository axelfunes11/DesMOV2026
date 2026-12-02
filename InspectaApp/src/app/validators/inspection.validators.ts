import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export function todayGuatemala(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Guatemala', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date());
  return ['year', 'month', 'day'].map(key => parts.find(p => p.type === key)?.value).join('-');
}

export function dateOnly(value: unknown): string {
  return typeof value === 'string' ? value.slice(0, 10) : '';
}

export const noFutureDate: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const date = dateOnly(control.value);
  if (!date) return null;
  return date > todayGuatemala() ? { futureDate: true } : null;
};

export const followUpAfterInspection: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  if (!group.get('requiereSeguimiento')?.value) return null;
  const inspection = dateOnly(group.get('fecha')?.value);
  const followUp = dateOnly(group.get('fechaSeguimiento')?.value);
  return inspection && followUp && followUp <= inspection ? { followUpOrder: true } : null;
};

export function trimmedLength(min: number, max: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const length = String(control.value ?? '').trim().length;
    return length < min || length > max ? { trimmedLength: { min, max } } : null;
  };
}

export const evidenceCount: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const critical = group.get('estado')?.value === 'No conforme' && group.get('severidad')?.value === 'Crítica';
  const min = critical ? 2 : 1;
  const photos: unknown = group.get('fotografias')?.value;
  const count = Array.isArray(photos) ? photos.length : 0;
  return count >= min && count <= 3 ? null : { evidenceCount: { min, max: 3 } };
};
