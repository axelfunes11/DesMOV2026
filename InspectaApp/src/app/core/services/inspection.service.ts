import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import { CreateInspectionRequest, Estado, Inspection, InspectionType } from '../models/inspection.model';

@Injectable({ providedIn: 'root' })
export class InspectionService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  async getTypes(): Promise<InspectionType[]> {
    return (await firstValueFrom(this.http.get<ApiResponse<InspectionType[]>>(
      `${this.apiUrl}/tipos-inspeccion`))).body;
  }
  async create(data: CreateInspectionRequest): Promise<Inspection> {
    return (await firstValueFrom(this.http.post<ApiResponse<Inspection>>(
      `${this.apiUrl}/inspecciones`, data))).body;
  }
  async list(estado?: Estado): Promise<Inspection[]> {
    const params = estado ? new HttpParams().set('estado', estado) : new HttpParams();
    return (await firstValueFrom(this.http.get<ApiResponse<Inspection[]>>(
      `${this.apiUrl}/inspecciones`, { params }))).body;
  }
  async detail(id: number): Promise<Inspection> {
    return (await firstValueFrom(this.http.get<ApiResponse<Inspection>>(
      `${this.apiUrl}/inspecciones/${id}`))).body;
  }
  async remove(id: number): Promise<void> {
    await firstValueFrom(this.http.delete<ApiResponse<{ eliminado: boolean }>>(
      `${this.apiUrl}/inspecciones/${id}`));
  }
  // Las imágenes requieren JWT: no se cargan directamente desde <img src>.
  async getPhoto(id: number): Promise<Blob> {
    return firstValueFrom(this.http.get(`${this.apiUrl}/fotografias/${id}`, {
      responseType: 'blob'
    }));
  }
}
