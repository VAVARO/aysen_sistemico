/**
 * tests/consultor_golden_suite.mjs
 * Suite de regresion Golden (15/15) para el pipeline declarativo de 4 etapas + Capa 0.
 *
 * Uso: node tests/consultor_golden_suite.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();

globalThis.window = globalThis;
vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'data/aysen_hubs_data.js'), 'utf8'));
vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'data/aysen_wiki_compiled.js'), 'utf8'));
const NL2Chart = require(path.join(ROOT, 'js/nl2chart_engine.js'));
const Omni = require(path.join(ROOT, 'js/omniroute_client.js'));
const lexicon = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/nl_lexicon_aysen.json'), 'utf8'));
NL2Chart.setLexicon(lexicon);
Omni.init(globalThis.AYSEN_HUBS_DATA, { forceRebuild: true });

function runGolden(q) {
  Omni.resetConversationState();
  return Omni.resolveClosedWorldDeterministic(q);
}

const tests = [
  {
    name: '01/15 Predicados compuestos con "= 0" + umbral ("pero" y "y")',
    fn: () => {
      const rZeroBut = runGolden('¿Qué comunas tienen 0 patentes acuícolas pero más de 80% FCM?');
      assert.deepEqual(rZeroBut.chart.focusComunas, ['Lago Verde', 'Chile Chico', 'Río Ibáñez', 'Cochrane', "O'Higgins"]);
      assert.equal(rZeroBut.chart.varX, 'patente_acuicola_pua_mclp');
      assert.equal(rZeroBut.chart.varY, 'dependencia_fcm_pct');
      assert.ok(rZeroBut.reply.includes('5 comunas') && rZeroBut.reply.includes('= 0') && rZeroBut.reply.includes('> 80'));
      assert.ok(!rZeroBut.reply.includes('Tortel'));

      const rZeroBeds = runGolden('¿Qué comunas tienen 0 camas hospitalarias y más de 90% FCM?');
      assert.deepEqual(rZeroBeds.chart.focusComunas, ["O'Higgins", 'Tortel']);
      assert.equal(rZeroBeds.chart.varX, 'camas_hospitalarias');
      assert.equal(rZeroBeds.chart.varY, 'dependencia_fcm_pct');
      assert.ok(rZeroBeds.reply.includes('2 comunas') && rZeroBeds.reply.includes('= 0') && rZeroBeds.reply.includes('> 90'));
    }
  },
  {
    name: '02/15 Predicados simbolicos: 0 patentes acuicolas y >80% FCM',
    fn: () => {
      const r1 = runGolden('Comunas con 0 patentes acuícolas y >80% FCM');
      assert.deepEqual(r1.chart.focusComunas, ['Lago Verde', 'Chile Chico', 'Río Ibáñez', 'Cochrane', "O'Higgins"]);
      assert.ok(r1.reply.includes('5 comunas'), `Esperaba 5 comunas: ${r1.reply}`);
      assert.ok(!r1.reply.includes('Tortel') && !r1.reply.includes('Coyhaique'));
    }
  },
  {
    name: '03/15 Negaciones multiples ("NO tienen X ni Y") y conjunto vacio explicito',
    fn: () => {
      const r2 = runGolden('¿Qué comunas NO tienen museos RMC ni hospitales?');
      assert.deepEqual(r2.chart.focusComunas, ['Lago Verde', 'Guaitecas', 'Tortel']);
      assert.ok(r2.reply.includes('3 comunas'), `Esperaba 3 comunas: ${r2.reply}`);
      assert.ok(!r2.reply.includes('Cisnes'));

      const rEmpty = runGolden('Comunas con 0 camas hospitalarias y >95% FCM y >10 museos RMC');
      assert.ok(/ninguna|0 comunas|conjunto vac[ií]o/i.test(rEmpty.reply), `Esperaba conjunto vacio: ${rEmpty.reply}`);
      assert.equal(rEmpty.chart.render, false);
    }
  },
  {
    name: '04/15 Exclusiones arbitrarias en ranking y grafico (NL2ChartEngine.filterComunasForChart)',
    fn: () => {
      const r3 = runGolden('3 comunas con menor población sin contar Lago Verde');
      assert.deepEqual(r3.chart.focusComunas, ['Tortel', "O'Higgins", 'Guaitecas']);
      assert.ok(r3.chart.excludedEntityIds.includes('11102'), 'Debe excluir Lago Verde (11102)');
      assert.deepEqual(r3.chart.excludedComunas, ['Lago Verde']);
      assert.ok(r3.reply.includes('Tortel') && r3.reply.includes("O'Higgins") && r3.reply.includes('Guaitecas'));

      const parsed = NL2Chart.parseQuery('3 comunas con menor población sin contar Lago Verde');
      assert.deepEqual(parsed.excludedComunas, ['Lago Verde']);
      assert.equal(parsed.excludeOutlierCoyhaique, false);

      const filtered = NL2Chart.filterComunasForChart(globalThis.AYSEN_HUBS_DATA.comunas, {
        excludedComunas: ['Lago Verde', 'Tortel']
      });
      assert.equal(filtered.length, 8);
      assert.equal(filtered.some(c => c.nombre === 'Lago Verde' || c.nombre === 'Tortel'), false);
      assert.equal(filtered.some(c => c.nombre === 'Coyhaique'), true);
    }
  },
  {
    name: '05/15 Desambiguacion SERNAGEOMIN minero vs volcanes',
    fn: () => {
      const m = runGolden('Faenas mineras SERNAGEOMIN en Chile Chico y Coyhaique');
      assert.equal(m.chart.varX, 'concesiones_mineras_ha');
      assert.ok(m.reply.includes('128.511') || m.reply.includes('Cerro Bayo'), `Debe responder mineria: ${m.reply}`);
      assert.ok(!/actividad volcánica reciente/i.test(m.reply), 'No debe confundir SERNAGEOMIN minero con volcanes');
    }
  },
  {
    name: '06/15 Desambiguacion fondos CTCi (FIUT/FONDEQUIP NCA) vs FCM',
    fn: () => {
      const f = runGolden('Fondo FIUT UAysén y catastro FONDEQUIP NCA');
      assert.equal(f.relatedHub, 'X');
      assert.ok(f.reply.includes('FIUT') && f.reply.includes('FONDEQUIP'), `Debe responder Hub X CTCi: ${f.reply}`);
      assert.ok(!/Fondo Común Municipal/i.test(f.reply), 'No debe secuestrar hacia FCM municipal');
    }
  },
  {
    name: '07/15 Desambiguacion SII ventas promedio por empresa vs holdings salmoneros',
    fn: () => {
      const s = runGolden('¿Por qué Aysén supera a Coyhaique en ventas promedio por empresa SII?');
      assert.equal(s.chart.varX, 'ventas_por_empresa_uf');
      assert.ok(s.reply.includes('21.009') && s.reply.includes('6.701'), `Debe incluir desglose SII: ${s.reply}`);
      assert.ok(s.reply.includes('56.200') && s.reply.includes('2.675'), `Debe incluir numerador/denominador SII: ${s.reply}`);
    }
  },
  {
    name: '08/15 Desambiguacion ADR arquitectura Wiki y Composicion PIB regional BCCh',
    fn: () => {
      const adr = runGolden('ADR sobre arquitectura de datos y 38 fuentes');
      assert.ok(/ADR-002/i.test(adr.reply) && /38\s+fuentes/i.test(adr.reply), `Debe recuperar ADR-002: ${adr.reply}`);
      assert.ok(!/tarifa diaria promedio/i.test(adr.reply), 'No debe confundir ADR de arquitectura con tarifa hotelera');

      const pib = runGolden('Composición PIB regional BCCh');
      assert.ok(pib.reply.includes('27,2%') && pib.reply.includes('13 actividades'), `Debe exponer PIB regional BCCh: ${pib.reply}`);
      assert.ok(pib.chart.render === true && pib.chart.customCategoryData === true);
    }
  },
  {
    name: '09/15 M12-07 Holding especifico + SNASPE (AquaChile / Agrosuper)',
    fn: () => {
      for (const q of [
        '¿Cuántas concesiones tiene AquaChile en Aysén y cuántas están en áreas SNASPE?',
        '¿Cuántas concesiones tiene Agrosuper en comunas de Aysén y en SNASPE?'
      ]) {
        const h = runGolden(q);
        assert.equal(h.relatedHub, 'II');
        assert.ok(Array.isArray(h.chart.holdingRows) && h.chart.holdingRows.length === 1, `Debe filtrar a 1 holding para: ${q}`);
        assert.equal(h.chart.holdingRows[0].nombre, 'AquaChile');
        assert.equal(h.chart.holdingRows[0].concesiones_snaspe, 106);
        assert.ok(h.reply.includes('AquaChile') && h.reply.includes('210') && h.reply.includes('106') && h.reply.includes('Guaitecas'), `Detalle holding incompleto: ${h.reply}`);
        assert.ok(!h.reply.includes('Completan la tabla principal:'), 'No debe devolver lista generica de 12 holdings');
      }
    }
  },
  {
    name: '10/15 M12-08 Consultas multi-localidad subcomunales (Bahia Exploradores y Laguna San Rafael)',
    fn: () => {
      for (const q of [
        'Bahía Exploradores y acceso a Laguna San Rafael',
        '¿A qué comunas pertenecen Bahía Exploradores y el acceso a Laguna San Rafael?'
      ]) {
        const ml = runGolden(q);
        assert.ok(ml.reply.includes('Bahía Exploradores (Río Ibáñez)'), `Falta primera localidad Río Ibáñez: ${ml.reply}`);
        assert.ok(ml.reply.includes('Laguna San Rafael (Aysén)'), `Falta segunda localidad Aysén: ${ml.reply}`);
        assert.ok(Array.isArray(ml.chart.focusComunas) && ml.chart.focusComunas.includes('Río Ibáñez') && ml.chart.focusComunas.includes('Aysén'), `focusComunas esperadas: ${JSON.stringify(ml.chart.focusComunas)}`);
      }
    }
  },
  {
    name: '11/15 Causalidad gasto cultural per capita y deteccion de premisa falsa',
    fn: () => {
      const c = runGolden("¿Por qué Lago Verde, Tortel y O'Higgins tienen mayor gasto cultural per cápita que Coyhaique?");
      assert.equal(c.chart.varX, 'gasto_cultura_per_capita_clp');
      assert.ok(c.reply.includes('43.537') && c.reply.includes('32.860') && c.reply.includes('11.850'), `Debe contrastar ratios: ${c.reply}`);
      assert.ok(c.reply.includes('882') || c.reply.includes('563'), `Debe incluir denominador poblacional: ${c.reply}`);

      const fp = runGolden("¿Por qué Coyhaique tiene mayor gasto cultural per cápita que Lago Verde?");
      assert.ok(/Premisa fáctica corregida|NO supera/i.test(fp.reply), `Debe detectar premisa falsa: ${fp.reply}`);
    }
  },
  {
    name: '12/15 Serie historica Barometro 2018-2026 y cautela muestral n < 30 en B4_B / I8',
    fn: () => {
      const baro = runGolden('Serie histórica 2018-2026 del Barómetro en confianza institucional');
      assert.equal(baro.chart.type, 'line');
      assert.ok(baro.chart.customTemporalSeries && baro.chart.customTemporalSeries.labels.includes('2018') && baro.chart.customTemporalSeries.labels.includes('2026'));
      assert.ok(baro.reply.includes('52,1%') && baro.reply.includes('56,2%'));

      const bi = runGolden('Nota cultural B4_B y evaluación UAysén I8 en Lago Verde y Tortel');
      const varsBi = [bi.chart.varX, bi.chart.varY];
      assert.ok(varsBi.includes('evaluacion_uaysen_promedio_i8') && varsBi.includes('nota_percepcion_cultura_b4b'), `Got ${JSON.stringify(varsBi)}`);
      assert.ok(bi.sources.every(src => /Barómetro|Universidad de Aysén/i.test(src.institucion)), 'Procedencia exclusiva BAROMETRO_UAYSEN (nunca SINIM)');
      assert.ok(/n\s*<\s*30/i.test(bi.reply) && /N\s*=\s*465/i.test(bi.reply), `Falta cautela muestral en texto: ${bi.reply}`);
      assert.ok(bi.chart.subtitle && /n\s*<\s*30/i.test(bi.chart.subtitle), `Falta cautela muestral en subtitle: ${bi.chart.subtitle}`);
    }
  },
  {
    name: '13/15 Guardrails estadisticos: no-suma intensiva, RSH sin duplicacion y bloqueo Pearson N < 4',
    fn: () => {
      const lena = runGolden('Consumo de leña por hogar en Coyhaique, Cisnes y Río Ibáñez');
      assert.equal(lena.chart.varX, 'consumo_lena_m3_hogar_ano');
      assert.ok(!/Total regional/i.test(lena.reply), `Prohibida suma regional en variable intensiva: ${lena.reply}`);
      assert.ok(!lena.reply.includes('136,2'), 'No debe aparecer la suma imposible 136,2');
      assert.ok(/Promedio regional/i.test(lena.reply), `Debe mostrar Promedio regional: ${lena.reply}`);

      const rsh = runGolden('Hacinamiento RSH y carencia de servicios básicos RSH');
      const varsRsh = [rsh.chart.varX, rsh.chart.varY];
      assert.ok(varsRsh.includes('rsh_carencia_servicios_basicos_jun2026_pct') && varsRsh.includes('rsh_hacinamiento_jun2026_pct'));
      assert.notEqual(rsh.chart.varX, rsh.chart.varY, 'Cero duplicacion en variables RSH');

      const smallScatter = runGolden('Dispersión entre consumo de leña por hogar y presupuesto per cápita en Lago Verde, Tortel y Guaitecas');
      assert.ok(!/r\s*=\s*-?\d/i.test(smallScatter.reply), `Bloqueo de Pearson r con N < 4: ${smallScatter.reply}`);
    }
  },
  {
    name: '14/15 Cadena multiturno de 5 turnos, isPureRepair y resetConversationState()',
    fn: () => {
      Omni.resetConversationState();
      const t1 = Omni.resolveClosedWorldDeterministic('Muéstrame los médicos por comuna');
      assert.equal(t1.chart.varX, 'medicos_estimados_n', `T1 fallo: ${t1.chart.varX}`);
      assert.ok(t1.reply.includes('243'), `T1 debe reportar 243 medicos totales: ${t1.reply}`);

      const t2 = Omni.resolveClosedWorldDeterministic('Ahora en tasa por mil habitantes');
      assert.equal(t2.chart.varX, 'medicos_por_mil_hab', `T2 debe escalar a medicos_por_mil_hab: ${t2.chart.varX}`);

      const t3 = Omni.resolveClosedWorldDeterministic('Cruza eso con las listas de espera SIGTE');
      assert.equal(t3.chart.type, 'scatter');
      assert.equal(t3.chart.varX, 'medicos_por_mil_hab');
      assert.equal(t3.chart.varY, 'espera_no_ges_n');

      const t4 = Omni.resolveClosedWorldDeterministic('Saca a Coyhaique');
      assert.equal(t4.chart.type, 'scatter');
      assert.equal(t4.chart.varX, 'medicos_por_mil_hab');
      assert.equal(t4.chart.varY, 'espera_no_ges_n');
      assert.ok(t4.chart.excludedEntityIds.includes('11101'), 'T4 debe excluir 11101');
      assert.deepEqual(t4.chart.excludedComunas, ['Coyhaique']);
      assert.ok(!t4.reply.includes('Coyhaique ('), 'T4 no debe listar valores de Coyhaique en extremos');

      const t5 = Omni.resolveClosedWorldDeterministic('¿Y cómo influye ahí el traslado en barcaza o SAMU?');
      assert.ok(t5.chart.excludedEntityIds.includes('11101'), 'T5 debe preservar exclusion de Coyhaique');
      assert.deepEqual(t5.chart.excludedComunas, ['Coyhaique']);
      const t5Vars = [t5.chart.varX, t5.chart.varY];
      assert.ok(t5Vars.includes('traslado_coyhaique_hrs') || t5Vars.includes('aeroevacuaciones_samu_n'));
      assert.ok(!t5.reply.includes('101') && !/máx\s+Coyhaique/i.test(t5.reply), `T5 no debe envenenar con Coyhaique: ${t5.reply}`);

      const repairRes = Omni.resolveClosedWorldDeterministic('no me refería a eso');
      assert.ok(repairRes && typeof repairRes.reply === 'string' && repairRes.reply.length > 20);
      assert.notEqual(repairRes.reply, t5.reply);

      const stReset = Omni.resetConversationState();
      assert.equal(stReset.turnCount, 0);
      assert.deepEqual(stReset.excludedEntityIds, []);
      assert.deepEqual(stReset.activeVarKeys, []);
    }
  },
  {
    name: '15/15 Validador automatico CI scripts/validate_schema_and_lexicon.mjs',
    fn: () => {
      execFileSync('node', [path.join(ROOT, 'scripts/validate_schema_and_lexicon.mjs')], { stdio: 'inherit' });
    }
  }
];

let passed = 0;
for (const t of tests) {
  t.fn();
  passed += 1;
  console.log(`[PASS] ${t.name}`);
}
console.log(`[consultor_golden_suite] ${passed}/${tests.length} PASS.`);
