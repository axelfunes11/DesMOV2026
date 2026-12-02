import { Request, Response, NextFunction } from "express";
import { ApiError, InspectionService } from "../../domain/services/InspectionService";
import { validateInspection, validateProfile } from "../../utils/InspectionValidation";
import { createResponse } from "../responses/StandardResponse";
function id(req: Request): number {
    const raw = req.params.id;
    const n = Number(raw);
    if (typeof raw !== "string" || !/^\d+$/.test(raw) || !Number.isSafeInteger(n) || n < 1) throw new ApiError(404, "Identificador inválido");
    return n;
}
export class InspectionController {
    constructor(private readonly service: InspectionService) {}
    private send = (status: number, action: (req: Request, res: Response) => Promise<unknown>) => async (req: Request, res: Response, next: NextFunction) => {
        try { const data = await action(req,res); res.status(status).json(createResponse(status, status === 201 ? "Created" : "OK", data)); }
        catch (error) { next(error); }
    };
    profile = this.send(200, (_req,res) => this.service.getProfile(res.locals.userId));
    updateProfile = this.send(200, (req,res) => this.service.updateProfile(res.locals.userId, validateProfile(req.body)));
    types = this.send(200, () => this.service.types());
    create = this.send(201, (req,res) => this.service.create(res.locals.userId, validateInspection(req.body)));
    list = this.send(200, (req,res) => {
        const estado = req.query.estado;
        if (estado !== undefined && estado !== "Conforme" && estado !== "No conforme") throw new ApiError(422, "Filtro estado inválido");
        return this.service.list(res.locals.userId, estado);
    });
    detail = this.send(200, (req,res) => this.service.detail(res.locals.userId, id(req)));
    remove = this.send(200, async (req,res) => { await this.service.remove(res.locals.userId, id(req)); return { eliminado: true }; });
    photo = async (req: Request, res: Response, next: NextFunction) => {
        try { const p = await this.service.photo(res.locals.userId, id(req)); res.set("Cache-Control","private, no-store").type(p.mimeType).send(p.datos); }
        catch (error) { next(error); }
    };
}
