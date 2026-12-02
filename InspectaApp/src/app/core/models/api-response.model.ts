export interface ApiResponse<T> {
  standardResponse: { httpCode: number; message: string };
  body: T;
}
