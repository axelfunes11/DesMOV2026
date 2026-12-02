import { DataTypes, Model } from "sequelize";
import sequelize from "../database/sequelize";
export default class InspectionTypeModel extends Model {
    declare id: number;
    declare nombre: string;
}
InspectionTypeModel.init({
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    nombre: { type: DataTypes.STRING(100), allowNull: false, unique: true }
}, { sequelize, tableName: "tipos_inspeccion", timestamps: false });
