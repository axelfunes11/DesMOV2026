import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import { LoginRequest, LoginResponse, InspectorProfile, UpdateProfileRequest } from '../models/auth.model';
import { SessionService } from './session.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly session = inject(SessionService);
  private readonly apiUrl = environment.apiUrl;

  async login(credentials: LoginRequest): Promise<LoginResponse> {
    const response = await firstValueFrom(this.http.post<ApiResponse<LoginResponse>>(
      `${this.apiUrl}/auth/login`, credentials));
    if (!response.body?.login || !response.body.token) {
      throw new Error('Credenciales incorrectas');
    }
    await this.session.saveToken(response.body.token);
    return response.body;
  }
  async getProfile(): Promise<InspectorProfile> {
    const response = await firstValueFrom(this.http.get<ApiResponse<InspectorProfile>>(
      `${this.apiUrl}/perfil`));
    return response.body;
  }
  async updateProfile(profile: UpdateProfileRequest): Promise<InspectorProfile> {
    const response = await firstValueFrom(this.http.put<ApiResponse<InspectorProfile>>(
      `${this.apiUrl}/perfil`, profile));
    return response.body;
  }
  async logout(): Promise<void> {
    await this.session.clearSession();
  }
}
