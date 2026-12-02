export type Estado = "Conforme" | "No conforme";
export type Severidad = "Baja" | "Media" | "Alta" | "Crítica";
export interface InspectionInput {
    sitio: string; tipoId: number; fecha: string; estado: Estado;
    severidad?: Severidad | null; observaciones?: string | null;
    requiereSeguimiento: boolean; fechaSeguimiento?: string | null;
    fotografias: string[];
}
export interface ProfileInput { nombreCompleto: string; telefono: string; cargo: string; zonaAsignada: string; }
export class ApiError extends Error {
    constructor(public status: number, message: string) { super(message); }
}
export interface InspectionService {
    getProfile(userId: number): Promise<unknown>;
    updateProfile(userId: number, data: ProfileInput): Promise<unknown>;
    types(): Promise<unknown>;
    create(userId: number, data: InspectionInput): Promise<unknown>;
    list(userId: number, estado?: Estado): Promise<unknown>;
    detail(userId: number, id: number): Promise<unknown>;
    remove(userId: number, id: number): Promise<void>;
    photo(userId: number, id: number): Promise<{ datos: Buffer; mimeType: string }>;
}
