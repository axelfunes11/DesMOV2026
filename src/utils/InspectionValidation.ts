import { ApiError, InspectionInput, ProfileInput } from "../domain/services/InspectionService";
const fail = (message: string): never => { throw new ApiError(422, message); };
function text(value: unknown, min: number, max: number, field: string): string {
    if (typeof value !== "string") return fail(`${field}: texto obligatorio`);
    const t = value.trim();
    if (t.length < min || t.length > max) return fail(`${field}: debe tener entre ${min} y ${max} caracteres`);
    return t;
}
function date(value: unknown, field: string): string {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return fail(`${field}: formato AAAA-MM-DD`);
    const d = new Date(`${value}T00:00:00Z`);
    if (!Number.isFinite(d.valueOf()) || d.toISOString().slice(0,10) !== value) return fail(`${field}: fecha inválida`);
    return value;
}
function today(): string {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guatemala", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
    return ["year","month","day"].map(k => parts.find(p => p.type === k)?.value).join("-");
}
export function parsePhoto(raw: unknown): { datos: Buffer; mimeType: string } {
    if (typeof raw !== "string" || raw.length > 2800000) return fail("Fotografía inválida o demasiado grande (máximo 2 MB)");
    const value = raw.replace(/^data:image\/(jpeg|jpg);base64,/, "");
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value) || value.length % 4 !== 0) return fail("Fotografía base64 inválida");
    const datos = Buffer.from(value, "base64");
    if (datos.length < 4 || datos.length > 2*1024*1024 || datos[0] !== 0xff || datos[1] !== 0xd8 || datos[2] !== 0xff || datos[datos.length-2] !== 0xff || datos[datos.length-1] !== 0xd9) return fail("Se requiere una fotografía JPEG válida de máximo 2 MB");
    return { datos, mimeType: "image/jpeg" };
}
export function validateProfile(body: any): ProfileInput {
    return { nombreCompleto: text(body?.nombreCompleto, 3, 100, "Nombre completo"), telefono: text(body?.telefono, 7, 30, "Teléfono"), cargo: text(body?.cargo, 2, 100, "Cargo"), zonaAsignada: text(body?.zonaAsignada, 2, 100, "Zona asignada") };
}
export function validateInspection(body: any): InspectionInput {
    const sitio = text(body?.sitio, 5, 60, "Sitio");
    if (!Number.isSafeInteger(body?.tipoId) || body.tipoId < 1) return fail("Tipo de inspección obligatorio");
    const fecha = date(body.fecha, "Fecha de inspección");
    if (fecha > today()) return fail("La fecha de inspección no puede ser futura");
    if (body.estado !== "Conforme" && body.estado !== "No conforme") return fail("Estado inválido");
    let severidad = null;
    if (body.estado === "No conforme") {
        if (!["Baja","Media","Alta","Crítica"].includes(body.severidad)) return fail("Severidad obligatoria");
        severidad = body.severidad;
    }
    const observaciones = body.estado === "No conforme" ? text(body.observaciones, 20, 5000, "Observaciones") : (body.observaciones == null || body.observaciones === "" ? null : text(body.observaciones, 0, 5000, "Observaciones"));
    if (body.requiereSeguimiento !== undefined && typeof body.requiereSeguimiento !== "boolean") return fail("Seguimiento inválido");
    const requiereSeguimiento = body.requiereSeguimiento === true;
    const fechaSeguimiento = requiereSeguimiento ? date(body.fechaSeguimiento, "Fecha de seguimiento") : null;
    if (fechaSeguimiento && fechaSeguimiento <= fecha) return fail("La fecha de seguimiento debe ser posterior a la inspección");
    if (!Array.isArray(body.fotografias) || body.fotografias.length < (severidad === "Crítica" ? 2 : 1) || body.fotografias.length > 3) return fail(severidad === "Crítica" ? "Se requieren entre 2 y 3 fotografías" : "Se requieren entre 1 y 3 fotografías");
    for (const photo of body.fotografias) parsePhoto(photo);
    return { sitio, tipoId: body.tipoId, fecha, estado: body.estado, severidad, observaciones, requiereSeguimiento, fechaSeguimiento, fotografias: body.fotografias };
}
