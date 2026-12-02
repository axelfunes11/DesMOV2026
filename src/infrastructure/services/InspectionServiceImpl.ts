import { ApiError, Estado, InspectionInput, InspectionService, ProfileInput } from "../../domain/services/InspectionService";
import sequelize from "../database/sequelize";
import { UserModel, InspectionTypeModel, InspectionModel, PhotoModel } from "../models";
import { parsePhoto } from "../../utils/InspectionValidation";
const include = [{ model: InspectionTypeModel, as: "tipo" }, { model: PhotoModel, as: "fotografias", attributes: ["id"], separate: true, order: [["id", "ASC"] as [string,string]] }];
function serialize(row: InspectionModel) {
    const value = row.toJSON() as any;
    value.fotografias = (value.fotografias || []).map((p: { id: number }) => ({ id: p.id, url: `/api/v1/fotografias/${p.id}` }));
    return value;
}
export class InspectionServiceImpl implements InspectionService {
    private async user(id: number) {
        const u = await UserModel.findByPk(id);
        if (!u) throw new ApiError(401, "Usuario de sesión no encontrado");
        return u;
    }
    private profile(u: UserModel) {
        return { id: u.id, email: u.email, nombreCompleto: u.inspectionFullName || [u.name, u.lastName].filter(Boolean).join(" "), telefono: u.phone || "", cargo: u.cargo || "", zonaAsignada: u.zonaAsignada || "", carnet: process.env.CARNET_SUFFIX };
    }
    async getProfile(userId: number) { return this.profile(await this.user(userId)); }
    async updateProfile(userId: number, data: ProfileInput) {
        const u = await this.user(userId);
        await u.update({ inspectionFullName: data.nombreCompleto, phone: data.telefono, cargo: data.cargo, zonaAsignada: data.zonaAsignada });
        return this.profile(u);
    }
    async types() { return InspectionTypeModel.findAll({ order: [["id","ASC"]] }); }
    async create(userId: number, data: InspectionInput) {
        const carnet = process.env.CARNET_SUFFIX;
        if (!carnet || !/^\d{4}$/.test(carnet)) throw new ApiError(500, "Configurar CARNET_SUFFIX con cuatro dígitos");
        const { fotografias, ...fields } = data;
        const id = await sequelize.transaction(async t => {
            const u = await UserModel.findByPk(userId, { transaction: t, lock: t.LOCK.UPDATE });
            if (!u) throw new ApiError(401, "Usuario no encontrado");
            if (!(await InspectionTypeModel.findByPk(data.tipoId, { transaction: t }))) throw new ApiError(422, "Tipo de inspección inexistente");
            const next = u.inspectionSequence + 1;
            if (next > 999) throw new ApiError(422, "Se alcanzó el límite de correlativos de tres dígitos");
            await u.update({ inspectionSequence: next }, { transaction: t });
            const inspection = await InspectionModel.create({ ...fields, userId, codigo: `INS-${carnet}-${String(next).padStart(3,"0")}` }, { transaction: t });
            await PhotoModel.bulkCreate(fotografias.map(p => ({ inspectionId: inspection.id, ...parsePhoto(p) })), { transaction: t });
            return inspection.id;
        });
        return this.detail(userId, id);
    }
    async list(userId: number, estado?: Estado) {
        const rows = await InspectionModel.findAll({ where: { userId, ...(estado ? { estado } : {}) }, include, order: [["id","DESC"]] });
        return rows.map(serialize);
    }
    async detail(userId: number, id: number) {
        const row = await InspectionModel.findByPk(id, { include });
        if (!row) throw new ApiError(404, "Inspección no encontrada");
        if (row.userId !== userId) throw new ApiError(403, "No tiene acceso a esta inspección");
        return serialize(row);
    }
    async remove(userId: number, id: number) {
        await sequelize.transaction(async t => {
            const row = await InspectionModel.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
            if (!row) throw new ApiError(404, "Inspección no encontrada");
            if (row.userId !== userId) throw new ApiError(403, "No tiene acceso a esta inspección");
            await PhotoModel.destroy({ where: { inspectionId: id }, transaction: t });
            await row.destroy({ transaction: t });
        });
    }
    async photo(userId: number, id: number) {
        const p = await PhotoModel.findByPk(id);
        if (!p) throw new ApiError(404, "Fotografía no encontrada");
        const row = await InspectionModel.findByPk(p.inspectionId);
        if (!row) throw new ApiError(404, "Inspección no encontrada");
        if (row.userId !== userId) throw new ApiError(403, "No tiene acceso a esta fotografía");
        return { datos: p.datos, mimeType: p.mimeType };
    }
}
