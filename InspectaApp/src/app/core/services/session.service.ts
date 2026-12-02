import { Injectable } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly TOKEN_KEY = 'inspecta_token';

  async saveToken(token: string): Promise<void> {
    await Preferences.set({ key: this.TOKEN_KEY, value: token });
  }
  async getToken(): Promise<string | null> {
    return (await Preferences.get({ key: this.TOKEN_KEY })).value;
  }
  async clearSession(): Promise<void> {
    await Preferences.remove({ key: this.TOKEN_KEY });
  }
}
