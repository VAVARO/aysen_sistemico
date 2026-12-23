#!/usr/bin/env node
/**
 * scripts/build_normativa_rag_bundle.cjs
 * ======================================
 * Compila de forma determinista el paquete normativo en `data/aysen_normativa_rag.js`
 * (`window.AYSEN_NORMATIVA_RAG`) para consumo síncrono en el navegador (Consultor IA
 * y GlosarioTooltip) y en suites Node/Python.
 *
 * Fuentes de verdad (inmutables por este script):
 *   - data/normativa/normativa_hub_01.json .. normativa_hub_10.json
 *   - data/normativa/normativa_consolidado_maestro_aysen.json
 *   - data/normativa/glosario_siglas_aysen.json
 *   - docs/rag/normativa/hub_01_normativa.md .. hub_10_normativa.md
 *   - docs/rag/normativa/consolidado_normativo_inter_hub.md
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const NORM_DIR = path.join(ROOT, 'data', 'normativa');
const RAG_DIR = path.join(ROOT, 'docs', 'rag', 'normativa');
const OUT_FILE = path.join(ROOT, 'data', 'aysen_normativa_rag.js');

const ROMAN_BY_NUM = {
  1: 'I', 2: 'II', 3: 'III', 4: 'IV', 5: 'V',
  6: 'VI', 7: 'VII', 8: 'VIII', 9: 'IX', 10: 'X'
};

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function build() {
  const glosario = readJson(path.join(NORM_DIR, 'glosario_siglas_aysen.json'));
  const consolidado = readJson(path.join(NORM_DIR, 'normativa_consolidado_maestro_aysen.json'));

  const lawsByIdNorma = {};
  const lawsByHub = {};
  const studiesByHub = {};
  const gapsByHub = {};
  const actorsByHub = {};
  const projectsByHub = {};
  const hubMeta = {};

  for (let i = 1; i <= 10; i++) {
    const pad = String(i).padStart(2, '0');
    const roman = ROMAN_BY_NUM[i];
    const hubJson = readJson(path.join(NORM_DIR, `normativa_hub_${pad}.json`));

    hubMeta[roman] = {
      hub_id: hubJson.hub_id,
      hub_numero: roman,
      hub_nombre: hubJson.hub_nombre,
      fecha_investigacion: hubJson.fecha_investigacion
    };

    lawsByHub[roman] = (hubJson.normas_vigentes || []).map(n => {
      const idStr = String(n.bcn_id_norma || '').trim();
      const entry = {
        id_norma_interna: n.id_norma_interna,
        jerarquia: n.jerarquia,
        numero: String(n.numero || ''),
        nombre_oficial: n.nombre_oficial,
        nombre_corto: n.nombre_corto,
        anio_promulgacion: n.anio_promulgacion,
        ultima_modificacion_anio: n.ultima_modificacion_anio,
        estado: n.estado,
        bcn_id_norma: idStr,
        url_bcn: n.url_bcn,
        resumen_operativo: n.resumen_operativo,
        especificidad_aysen: n.especificidad_aysen,
        hub_numero: roman,
        hub_id: hubJson.hub_id
      };
      if (idStr) {
        if (!lawsByIdNorma[idStr]) {
          lawsByIdNorma[idStr] = {
            ...entry,
            hubs: [roman]
          };
        } else if (!lawsByIdNorma[idStr].hubs.includes(roman)) {
          lawsByIdNorma[idStr].hubs.push(roman);
        }
      }
      return entry;
    });

    studiesByHub[roman] = (hubJson.evidencia_academica_y_tercer_sector || []).map(s => ({
      tipo: s.tipo_fuente || s.tipo || '',
      autor: s.autores_institucion || s.autor || '',
      anio: s.anio,
      titulo: s.titulo,
      url: s.url_o_doi_verificado || s.url || '',
      hallazgo: s.hallazgo_clave_aysen || s.hallazgo || '',
      enfoque: s.sesgo_o_enfoque_declarado || s.enfoque || '',
      brecha: s.brecha_que_documenta || '',
      hub_numero: roman
    }));

    gapsByHub[roman] = (hubJson.brechas_gobernanza_aysen || []).map(g => ({
      titulo: g.titulo,
      tipo: g.tipo_brecha || g.tipo || '',
      de_jure: g.de_jure,
      de_facto: g.de_facto,
      hub_numero: roman
    }));

    actorsByHub[roman] = (hubJson.actores || []).map(a => ({
      id: a.id,
      nombre_oficial: a.nombre_oficial,
      sigla: a.sigla,
      nivel: a.nivel,
      rol_en_sistema: a.rol_en_sistema,
      mandato: a.mandato,
      url_oficial: a.url_oficial,
      hub_numero: roman
    }));

    projectsByHub[roman] = (hubJson.evolucion_normativa && hubJson.evolucion_normativa.proyectos_en_tramite) || [];
  }

  const docs = [];
  for (let i = 1; i <= 10; i++) {
    const pad = String(i).padStart(2, '0');
    const roman = ROMAN_BY_NUM[i];
    const mdName = `hub_${pad}_normativa.md`;
    const mdPath = path.join(RAG_DIR, mdName);
    const content = fs.readFileSync(mdPath, 'utf8').replace(/\r\n/g, '\n');
    const titleMatch = content.match(/^#\s+(.+)$/m);
    docs.push({
      id: `normativa_hub_${pad}`,
      filename: mdName,
      hub_numero: roman,
      hub_id: hubMeta[roman].hub_id,
      title: titleMatch ? titleMatch[1].trim() : `Hub ${roman} — Marco Normativo`,
      content
    });
  }

  const consName = 'consolidado_normativo_inter_hub.md';
  const consContent = fs.readFileSync(path.join(RAG_DIR, consName), 'utf8').replace(/\r\n/g, '\n');
  const consTitleMatch = consContent.match(/^#\s+(.+)$/m);
  docs.push({
    id: 'consolidado_normativo_inter_hub',
    filename: consName,
    hub_numero: 'ALL',
    hub_id: 'consolidado',
    title: consTitleMatch ? consTitleMatch[1].trim() : 'Consolidado Maestro Inter-Hub',
    content: consContent
  });

  const payload = {
    version: glosario.version || '1.0.0',
    actualizado: glosario.actualizado || '2026-12-23',
    stats: {
      hubs: 10,
      docsCount: docs.length,
      totalLawsRegistered: Object.values(lawsByHub).reduce((acc, arr) => acc + arr.length, 0),
      uniqueBcnIdNormas: Object.keys(lawsByIdNorma).length,
      totalActors: Object.values(actorsByHub).reduce((acc, arr) => acc + arr.length, 0),
      totalGaps: Object.values(gapsByHub).reduce((acc, arr) => acc + arr.length, 0),
      totalStudies: Object.values(studiesByHub).reduce((acc, arr) => acc + arr.length, 0),
      totalGlosario: (glosario.entradas || []).length
    },
    validBcnIdNormas: Object.keys(lawsByIdNorma).sort(),
    hubMeta,
    patronesGobernanza: consolidado.patrones_estructurales_gobernanza || [],
    docs,
    lawsByIdNorma,
    lawsByHub,
    studiesByHub,
    gapsByHub,
    actorsByHub,
    projectsByHub,
    glosario
  };

  const banner = [
    '/**',
    ' * data/aysen_normativa_rag.js — AUTOGENERADO por scripts/build_normativa_rag_bundle.cjs',
    ' * NO editar manualmente. Fuentes: data/normativa/*.json y docs/rag/normativa/*.md',
    ` * Vigencia: ${payload.actualizado} | Normas únicas BCN: ${payload.stats.uniqueBcnIdNormas} | Siglas: ${payload.stats.totalGlosario} | Docs RAG: ${payload.stats.docsCount}`,
    ' */',
    '(function (root) {',
    '  "use strict";',
    `  var data = ${JSON.stringify(payload)};`,
    '  if (typeof module === "object" && module.exports) module.exports = data;',
    '  if (root) root.AYSEN_NORMATIVA_RAG = data;',
    '})(typeof window !== "undefined" ? window : globalThis);',
    ''
  ].join('\n');

  fs.writeFileSync(OUT_FILE, banner, 'utf8');
  console.log('OK -> data/aysen_normativa_rag.js', JSON.stringify(payload.stats));
}

build();
