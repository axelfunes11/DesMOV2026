export type Estado = 'Conforme' | 'No conforme';
export type Severidad = 'Baja' | 'Media' | 'Alta' | 'Crítica';
export interface InspectionType {
  id: number;
  nombre: string;
}
export interface InspectionPhoto {
  id: number;
  url: string;
}
export interface CreateInspectionRequest {
  sitio: string;
  tipoId: number;
  fecha: string;
  estado: Estado;
  severidad?: Severidad | null;
  observaciones?: string | null;
  requiereSeguimiento: boolean;
  fechaSeguimiento?: string | null;
  fotografias: string[];
}
export interface Inspection extends Omit<CreateInspectionRequest, 'fotografias'> {
  id: number;
  codigo: string;
  userId: number;
  tipo: InspectionType;
  fotografias: InspectionPhoto[];
}
