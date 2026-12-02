export interface LoginRequest {
  email: string;
  password: string;
}
export interface User {
  id: number;
  name: string;
  lastName: string;
  email: string;
}
export interface LoginResponse {
  login: boolean;
  user: User;
  token: string;
}
export interface InspectorProfile {
  id: number;
  email: string;
  nombreCompleto: string;
  telefono: string;
  cargo: string;
  zonaAsignada: string;
  carnet: string;
}
export type UpdateProfileRequest = Pick<InspectorProfile,
  'nombreCompleto' | 'telefono' | 'cargo' | 'zonaAsignada'>;
