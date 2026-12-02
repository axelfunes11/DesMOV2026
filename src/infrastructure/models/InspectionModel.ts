import { DataTypes, Model } from "sequelize";
import sequelize from "../database/sequelize";
export default class InspectionModel extends Model {
    declare id: number;
    declare userId: number;
    declare tipoId: number;
    declare codigo: string;
    declare sitio: string;
    declare fecha: string;
    declare estado: "Conforme" | "No conforme";
    declare severidad: "Baja" | "Media" | "Alta" | "Crítica" | null;
    declare observaciones: string | null;
    declare requiereSeguimiento: boolean;
    declare fechaSeguimiento: string | null;
}
InspectionModel.init({
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    userId: { type: DataTypes.INTEGER, allowNull: false },
    tipoId: { type: DataTypes.INTEGER, allowNull: false },
    codigo: { type: DataTypes.STRING(12), allowNull: false },
    sitio: { type: DataTypes.STRING(60), allowNull: false },
    fecha: { type: DataTypes.DATEONLY, allowNull: false },
    estado: { type: DataTypes.ENUM("Conforme", "No conforme"), allowNull: false },
    severidad: { type: DataTypes.ENUM("Baja", "Media", "Alta", "Crítica"), allowNull: true },
    observaciones: { type: DataTypes.TEXT, allowNull: true },
    requiereSeguimiento: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    fechaSeguimiento: { type: DataTypes.DATEONLY, allowNull: true }
}, { sequelize, tableName: "inspecciones", indexes: [{ unique: true, fields: ["userId", "codigo"] }, { fields: ["userId", "estado"] }] });
