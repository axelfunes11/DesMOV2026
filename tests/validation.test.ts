import { test } from "node:test";
import assert from "node:assert/strict";
import { validateInspection, validateProfile } from "../src/utils/InspectionValidation";
// Marcadores JPEG mínimos solo para pruebas unitarias del filtro, no una imagen renderizable.
const photo = Buffer.from([255,216,255,224,255,217]).toString("base64");
const good = { sitio:"Bodega central", tipoId:1, fecha:"2020-01-01", estado:"Conforme", fotografias:[photo], requiereSeguimiento:false };
test("conforme válido", () => assert.equal(validateInspection(good).estado,"Conforme"));
test("fecha futura rechazada", () => assert.throws(() => validateInspection({...good,fecha:"2099-01-01"}))); 
test("fecha imposible rechazada", () => assert.throws(() => validateInspection({...good,fecha:"2020-02-30"}))); 
test("crítica requiere dos fotos", () => assert.throws(() => validateInspection({...good,estado:"No conforme",severidad:"Crítica",observaciones:"Observaciones de prueba suficientes"}))); 
test("crítica con dos fotos", () => assert.equal(validateInspection({...good,estado:"No conforme",severidad:"Crítica",observaciones:"Observaciones de prueba suficientes",fotografias:[photo,photo]}).fotografias.length,2));
test("seguimiento debe ser posterior", () => assert.throws(() => validateInspection({...good,requiereSeguimiento:true,fechaSeguimiento:"2020-01-01"}))); 
test("límite máximo de fotos", () => assert.throws(() => validateInspection({...good,fotografias:[photo,photo,photo,photo]}))); 
test("perfil incompleto", () => assert.throws(() => validateProfile({nombreCompleto:"Inspector"}))); 
