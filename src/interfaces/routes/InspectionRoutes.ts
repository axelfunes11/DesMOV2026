import { Router, Request, Response, NextFunction } from "express";
import { authMiddleware } from "../middlewares/AuthMiddleware";
import { InspectionServiceImpl } from "../../infrastructure/services/InspectionServiceImpl";
import { InspectionController } from "../controllers/InspectionController";
import { UserModel } from "../../infrastructure/models";
import { createResponse } from "../responses/StandardResponse";
import { ApiError } from "../../domain/services/InspectionService";
const router = Router();
const controller = new InspectionController(new InspectionServiceImpl());
const paths = ["/perfil", "/tipos-inspeccion", "/inspecciones", "/fotografias"];
router.use(paths, authMiddleware);
router.use(paths, async (_req,res,next) => {
    try { if (!(await UserModel.findByPk(res.locals.userId, { attributes: ["id"] }))) throw new ApiError(401,"Usuario de sesión inexistente"); next(); }
    catch (error) { next(error); }
});
router.get("/perfil", controller.profile);
router.put("/perfil", controller.updateProfile);
router.get("/tipos-inspeccion", controller.types);
router.post("/inspecciones", controller.create);
router.get("/inspecciones", controller.list);
router.get("/inspecciones/:id", controller.detail);
router.delete("/inspecciones/:id", controller.remove);
router.get("/fotografias/:id", controller.photo);
router.use(paths, (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status = error instanceof ApiError ? error.status : 500;
    if (status === 500) console.error(error);
    res.status(status).json(createResponse(status, status === 500 ? "Internal Server Error" : "Error", {
        detail: error instanceof ApiError ? error.message : "Error interno del servidor"
    }));
});
export default router;
