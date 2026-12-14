/**
 * tests/consultor_golden_suite.mjs
 * Suite de regresion Golden para el pipeline declarativo de 4 etapas + Capa 0.
 * Valida todos los criterios de aceptacion: predicados/negaciones, desambiguacion,
 * causalidad, series temporales, guardrails muestrales/no-suma, cadena multiturno 5 turnos e isPureRepair.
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

console.log('1. Validando predicados logicos, negaciones y exclusiones...');
{
  const r1 = runGolden('Comunas con 0 patentes acuícolas y >80% FCM');
  assert.deepEqual(r1.chart.focusComunas, ['Lago Verde', 'Chile Chico', 'Río Ibáñez', 'Cochrane', "O'Higgins"]);
  assert.ok(r1.reply.includes('5 comunas'), `Esperaba 5 comunas: ${r1.reply}`);
  assert.ok(!r1.reply.includes('Tortel') && !r1.reply.includes('Coyhaique'));

  const r2 = runGolden('¿Qué comunas NO tienen museos RMC ni hospitales?');
  assert.deepEqual(r2.chart.focusComunas, ['Lago Verde', 'Guaitecas', 'Tortel']);
  assert.ok(r2.reply.includes('3 comunas'), `Esperaba 3 comunas: ${r2.reply}`);
  assert.ok(!r2.reply.includes('Cisnes'));

  const rEmpty = runGolden('Comunas con 0 camas hospitalarias y >95% FCM y >10 museos RMC');
  assert.ok(/ninguna|0 comunas|conjunto vac[ií]o/i.test(rEmpty.reply), `Esperaba conjunto vacio explicito: ${rEmpty.reply}`);
  assert.equal(rEmpty.chart.render, false);

  const r3 = runGolden('3 comunas con menor población sin contar Lago Verde');
  assert.deepEqual(r3.chart.focusComunas, ['Tortel', "O'Higgins", 'Guaitecas']);
  assert.ok(r3.chart.excludedEntityIds.includes('11102'), 'Debe excluir Lago Verde (11102)');
  assert.ok(r3.reply.includes('Tortel') && r3.reply.includes("O'Higgins") && r3.reply.includes('Guaitecas'));
}

console.log('2. Validando desambiguacion contextual de siglas y dominios...');
{
  const m = runGolden('Faenas mineras SERNAGEOMIN en Chile Chico y Coyhaique');
  assert.equal(m.chart.varX, 'concesiones_mineras_ha');
  assert.ok(m.reply.includes('128.511') || m.reply.includes('Cerro Bayo'), `Debe responder mineria: ${m.reply}`);
  assert.ok(!/actividad volcánica reciente/i.test(m.reply), 'No debe confundir SERNAGEOMIN minero con volcanes');

  const f = runGolden('Fondo FIUT UAysén y catastro FONDEQUIP NCA');
  assert.equal(f.relatedHub, 'X');
  assert.ok(f.reply.includes('FIUT') && f.reply.includes('FONDEQUIP'), `Debe responder Hub X CTCi: ${f.reply}`);
  assert.ok(!/Fondo Común Municipal/i.test(f.reply), 'No debe secuestrar hacia FCM municipal');

  const s = runGolden('¿Por qué Aysén supera a Coyhaique en ventas promedio por empresa SII?');
  assert.equal(s.chart.varX, 'ventas_por_empresa_uf');
  assert.ok(s.reply.includes('21.009') && s.reply.includes('6.701'), `Debe incluir desglose SII: ${s.reply}`);
  assert.ok(s.reply.includes('56.200') && s.reply.includes('2.675'), `Debe incluir numerador/denominador SII: ${s.reply}`);

  const adr = runGolden('ADR sobre arquitectura de datos y 38 fuentes');
  assert.ok(/ADR-002/i.test(adr.reply) && /38\s+fuentes/i.test(adr.reply), `Debe recuperar ADR-002 de Wiki: ${adr.reply}`);
  assert.ok(!/tarifa diaria promedio/i.test(adr.reply), 'No debe confundir ADR de arquitectura con tarifa hotelera');

  const pib = runGolden('Composición PIB regional BCCh');
  assert.ok(pib.reply.includes('27,2%') && pib.reply.includes('13 actividades'), `Debe exponer PIB regional BCCh: ${pib.reply}`);
  assert.ok(pib.chart.render === true && pib.chart.customCategoryData === true);
}

console.log('3. Validando causalidad, series temporales y guardrails obligatorios...');
{
  const c = runGolden("¿Por qué Lago Verde, Tortel y O'Higgins tienen mayor gasto cultural per cápita que Coyhaique?");
  assert.equal(c.chart.varX, 'gasto_cultura_per_capita_clp');
  assert.ok(c.reply.includes('43.537') && c.reply.includes('32.860') && c.reply.includes('11.850'), `Debe contrastar ratios: ${c.reply}`);
  assert.ok(c.reply.includes('882') || c.reply.includes('563'), `Debe incluir denominador poblacional: ${c.reply}`);

  const fp = runGolden("¿Por qué Coyhaique tiene mayor gasto cultural per cápita que Lago Verde?");
  assert.ok(/Premisa fáctica corregida|NO supera/i.test(fp.reply), `Debe detectar premisa falsa: ${fp.reply}`);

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

  const lena = runGolden('Consumo de leña por hogar en Coyhaique, Cisnes y Río Ibáñez');
  assert.equal(lena.chart.varX, 'consumo_lena_m3_hogar_ano');
  assert.ok(!/Total regional/i.test(lena.reply), `Prohibida suma regional en variable intensiva: ${lena.reply}`);
  assert.ok(!lena.reply.includes('136,2'), 'No debe aparecer la suma imposible 136,2');
  assert.ok(/Promedio regional/i.test(lena.reply), `Debe mostrar Promedio regional: ${lena.reply}`);

  const rsh = runGolden('Hacinamiento RSH y carencia de servicios básicos RSH');
  const varsRsh = [rsh.chart.varX, rsh.chart.varY];
  assert.ok(varsRsh.includes('rsh_carencia_servicios_basicos_jun2026_pct') && varsRsh.includes('rsh_hacinamiento_jun2026_pct'), `Variables RSH esperadas: ${JSON.stringify(varsRsh)}`);
  assert.notEqual(rsh.chart.varX, rsh.chart.varY, 'Cero duplicacion en variables RSH');

  const smallScatter = runGolden('Dispersión entre consumo de leña por hogar y presupuesto per cápita en Lago Verde, Tortel y Guaitecas');
  assert.ok(!/r\s*=\s*-?\d/i.test(smallScatter.reply), `Bloqueo de Pearson r con N < 4: ${smallScatter.reply}`);
}

console.log('4. Validando cadena multiturno de 5 turnos, resetConversationState e isPureRepair...');
{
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
  assert.ok(!t4.reply.includes('Coyhaique ('), 'T4 no debe listar valores de Coyhaique en extremos');

  const t5 = Omni.resolveClosedWorldDeterministic('¿Y cómo influye ahí el traslado en barcaza o SAMU?');
  assert.ok(t5.chart.excludedEntityIds.includes('11101'), 'T5 debe preservar exclusion de Coyhaique');
  const t5Vars = [t5.chart.varX, t5.chart.varY];
  assert.ok(t5Vars.includes('traslado_coyhaique_hrs') || t5Vars.includes('aeroevacuaciones_samu_n'), `T5 vars: ${JSON.stringify(t5Vars)}`);
  assert.ok(!t5.reply.includes('101') && !/máx\s+Coyhaique/i.test(t5.reply), `T5 no debe envenenar con Coyhaique: ${t5.reply}`);

  const repairRes = Omni.resolveClosedWorldDeterministic('no me refería a eso');
  assert.ok(repairRes && typeof repairRes.reply === 'string' && repairRes.reply.length > 20, 'isPureRepair no debe devolver undefined');
  assert.notEqual(repairRes.reply, t5.reply, 'isPureRepair no debe repetir verbatim la respuesta anterior');

  const stReset = Omni.resetConversationState();
  assert.equal(stReset.turnCount, 0);
  assert.deepEqual(stReset.excludedEntityIds, []);
  assert.deepEqual(stReset.activeVarKeys, []);
}

console.log('5. Ejecutando validador automatico scripts/validate_schema_and_lexicon.mjs...');
execFileSync('node', [path.join(ROOT, 'scripts/validate_schema_and_lexicon.mjs')], { stdio: 'inherit' });

console.log('[consultor_golden_suite] 100% PASSED.');
