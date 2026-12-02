import sequelize from "./sequelize";
import { InspectionTypeModel } from "../models";

export const initDatabase = async (): Promise<void> => {

    try {

        await sequelize.authenticate();

        console.log(
            "Conexión a PostgreSQL establecida correctamente."
        );

        // PostgreSQL: upgrade only these columns, keeping all previous data.
        // IF EXISTS also permits initialization of an empty database via sync().
        await sequelize.query(`ALTER TABLE IF EXISTS "users"
            ADD COLUMN IF NOT EXISTS "inspectionFullName" VARCHAR(100),
            ADD COLUMN IF NOT EXISTS "cargo" VARCHAR(100),
            ADD COLUMN IF NOT EXISTS "zonaAsignada" VARCHAR(100),
            ADD COLUMN IF NOT EXISTS "inspectionSequence" INTEGER NOT NULL DEFAULT 0`);
        await sequelize.sync();
        for (const nombre of ["Extintores", "Instalaciones eléctricas", "Bodegas", "Maquinaria"]) {
            await InspectionTypeModel.findOrCreate({ where: { nombre } });
        }

        console.log(
            "Modelos sincronizados correctamente."
        );

    } catch (error) {

        console.error(
            "Error al conectar con PostgreSQL:",
            error
        );

        throw error;
    }
};