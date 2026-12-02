import { DataTypes, Model } from "sequelize";
import sequelize from "../database/sequelize";
export default class PhotoModel extends Model {
    declare id: number;
    declare inspectionId: number;
    declare datos: Buffer;
    declare mimeType: string;
}
PhotoModel.init({
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    inspectionId: { type: DataTypes.INTEGER, allowNull: false },
    datos: { type: DataTypes.BLOB, allowNull: false },
    mimeType: { type: DataTypes.STRING(40), allowNull: false }
}, { sequelize, tableName: "fotografias" });
