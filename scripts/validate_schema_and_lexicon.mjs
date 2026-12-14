/**
 * scripts/validate_schema_and_lexicon.mjs
 * Validador determinista en CI para la Capa 0 (CanonicalSchemaRegistry),
 * Data Lexicon (data/nl_lexicon_aysen.json) y cobertura 77/77 de Obsidian Wiki.
 *
 * Uso: node scripts/validate_schema_and_lexicon.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();

function loadUmdBundle() {
  globalThis.window = globalThis;
  const hubsCode = fs.readFileSync(path.join(ROOT, 'data/aysen_hubs_data.js'), 'utf8');
  const wikiCode = fs.readFileSync(path.join(ROOT, 'data/aysen_wiki_compiled.js'), 'utf8');
  vm.runInThisContext(hubsCode);
  vm.runInThisContext(wikiCode);
  const NL2Chart = require(path.join(ROOT, 'js/nl2chart_engine.js'));
  const Omni = require(path.join(ROOT, 'js/omniroute_client.js'));
  const lexicon = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/nl_lexicon_aysen.json'), 'utf8'));
  if (typeof NL2Chart.setLexicon === 'function') NL2Chart.setLexicon(lexicon);
  Omni.init(globalThis.AYSEN_HUBS_DATA, { forceRebuild: true });
  return { NL2Chart, Omni, lexicon };
}

function normalizeNorm(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s_-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function listAllWikiMd(dir, prefix = '') {
  let out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name.startsWith('.')) continue;
    const rel = prefix ? `${prefix}/${ent.name}` : ent.name;
    const abs = path.join(dir, ent.name);
    if (ent.isDirectory()) out = out.concat(listAllWikiMd(abs, rel));
    else if (ent.name.endsWith('.md')) out.push(rel);
  }
  return out;
}

function run() {
  const { Omni, lexicon } = loadUmdBundle();
  const idx = Omni.getIndex();
  const reg = Omni.CanonicalSchemaRegistry;
  assert.ok(reg, 'CanonicalSchemaRegistry must be exported');

  // 1. Verificar 0 llaves sombra activas en el indice (variables y canonicalVariablesByKey solo tienen canonicalId)
  const shadowEntries = Object.entries(reg.SHADOW_ALIAS_MAP || {});
  assert.ok(shadowEntries.length >= 24, `Se esperaban >=24 llaves sombra mapeadas, actual: ${shadowEntries.length}`);
  const activeShadowsInVars = idx.variables.filter(v => reg.isShadowKey(v.key) || v.key !== v.canonicalId).map(v => v.key);
  const activeShadowsInCanonMap = [];
  const brokenAliasLookups = [];
  const missingCanonicals = [];
  const canonMap = idx.canonicalVariablesByKey || idx.variablesByKey;
  for (const [shadowKey, canonicalId] of shadowEntries) {
    if (shadowKey !== canonicalId && idx.canonicalVariablesByKey && idx.canonicalVariablesByKey[shadowKey]) {
      activeShadowsInCanonMap.push(`${shadowKey} -> ${canonicalId}`);
    }
    if (!canonMap[canonicalId]) {
      missingCanonicals.push(`${shadowKey} -> ${canonicalId}`);
    } else if (idx.variablesByKey[shadowKey] && idx.variablesByKey[shadowKey].key !== canonicalId) {
      brokenAliasLookups.push(`${shadowKey}.key=${idx.variablesByKey[shadowKey].key} != ${canonicalId}`);
    }
  }
  assert.equal(activeShadowsInVars.length, 0, `Llaves sombra activas en idx.variables: ${activeShadowsInVars.join(', ')}`);
  assert.equal(activeShadowsInCanonMap.length, 0, `Llaves sombra activas en canonicalVariablesByKey: ${activeShadowsInCanonMap.join(', ')}`);
  assert.equal(brokenAliasLookups.length, 0, `Alias lookup roto en variablesByKey: ${brokenAliasLookups.join(', ')}`);
  assert.equal(missingCanonicals.length, 0, `Llaves canonicas faltantes en el indice: ${missingCanonicals.join(', ')}`);

  // 2. Verificar 3 pares desincronizados reconciliados
  const desyncPairs = reg.RECONCILED_DESYNC_PAIRS || {};
  for (const expectedKey of [
    'tasa_ocupacion_estival_pct',
    'tasa_ocupacion_emat_estival_pct',
    'episodios_gec_mp25_anual',
    'fndr_per_capita_mclp',
    'fndr_gore_2023_per_capita_mclp'
  ]) {
    assert.ok(desyncPairs[expectedKey], `Par desincronizado faltante en RECONCILED_DESYNC_PAIRS: ${expectedKey}`);
  }

  // 3. Verificar provenance BAROMETRO_UAYSEN y prohibicion de suma en intensive_avg / weighted_ratio
  for (const baroKey of [
    'evaluacion_uaysen_promedio_i8',
    'nota_percepcion_cultura_b4b',
    'percepcion_ctci_prioritaria_pct_i1i',
    'participacion_cultural_pct_c2',
    'aporte_universidades_f4g_pct'
  ]) {
    const v = idx.variablesByKey[baroKey];
    assert.ok(v, `Variable Barometro faltante: ${baroKey}`);
    assert.equal(v.sourceId, 'BAROMETRO_UAYSEN', `Procedencia invalida en ${baroKey}: ${v.sourceId}`);
    const src = Omni.resolveSourceForKey(baroKey);
    assert.ok(src && /Barómetro|Universidad de Aysén/i.test(src.institucion || ''), `resolveSourceForKey(${baroKey}) no apunta a UAysén: ${src?.institucion}`);
    assert.notEqual(v.scaleType, 'extensive_sum', `${baroKey} no puede ser extensive_sum`);
    assert.equal(reg.canSum(baroKey), false, `canSum(${baroKey}) debe ser false`);
  }

  for (const intensiveKey of [
    'consumo_lena_m3_hogar_ano',
    'medicos_por_mil_hab',
    'ventas_por_empresa_uf',
    'gasto_cultura_per_capita_clp',
    'dependencia_fcm_pct',
    'esperanza_vida_total_anos'
  ]) {
    const v = idx.variablesByKey[intensiveKey];
    assert.ok(v, `Variable intensiva/ratio faltante: ${intensiveKey}`);
    assert.ok(v.scaleType === 'intensive_avg' || v.scaleType === 'weighted_ratio', `${intensiveKey} debe tener scaleType intensive_avg o weighted_ratio, got ${v.scaleType}`);
    assert.equal(v.aggregation, 'avg', `${intensiveKey} debe tener aggregation === 'avg'`);
    assert.equal(reg.canSum(intensiveKey), false, `canSum(${intensiveKey}) debe ser false`);
  }

  // 4. Verificar 0 colisiones de sinonimos y 0 sinonimos genericos prohibidos en nl_lexicon_aysen.json
  const bannedGenerics = new Set(['barometro', 'por empresa', 'sinim', 'ine', 'uaysen', 'gore']);
  const synToVars = new Map();
  const bannedFound = [];
  for (const v of (lexicon.variables || [])) {
    for (const rawSyn of (v.synonyms || [])) {
      const syn = normalizeNorm(rawSyn);
      if (!syn) continue;
      if (bannedGenerics.has(syn)) {
        bannedFound.push(`${v.id}: "${rawSyn}"`);
      }
      if (!synToVars.has(syn)) synToVars.set(syn, new Set());
      synToVars.get(syn).add(v.canonicalId || v.id);
    }
  }
  assert.equal(bannedFound.length, 0, `Sinonimos genericos prohibidos detectados: ${bannedFound.join(', ')}`);

  const collisions = [];
  for (const [syn, varsSet] of synToVars.entries()) {
    if (varsSet.size > 1) {
      collisions.push(`"${syn}" -> [${Array.from(varsSet).join(', ')}]`);
    }
  }
  assert.equal(collisions.length, 0, `Colisiones de sinonimos en nl_lexicon_aysen.json: ${collisions.join(' | ')}`);

  // 5. Verificar 77/77 paginas Wiki indexadas en UnifiedWikiRetriever
  const wikiMdFiles = listAllWikiMd(path.join(ROOT, 'wiki'));
  const wikiStats = Omni.UnifiedWikiRetriever.getStats();
  const indexedPaths = new Set(Omni.UnifiedWikiRetriever.getAllPages().map(p => p.relPath));
  const missingWiki = wikiMdFiles.filter(rel => !indexedPaths.has(rel));
  assert.equal(wikiMdFiles.length, 77, `Se esperaban 77 archivos Markdown en wiki/, encontrados: ${wikiMdFiles.length}`);
  assert.equal(wikiStats.totalPages, 77, `UnifiedWikiRetriever debe indexar 77/77 paginas, actual: ${wikiStats.totalPages}`);
  assert.equal(missingWiki.length, 0, `Paginas Wiki sin indexar: ${missingWiki.join(', ')}`);

  // 6. Verificar 0 emojis en archivos clave del motor y validador
  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
  for (const rel of [
    'js/omniroute_client.js',
    'js/nl2chart_engine.js',
    'data/nl_lexicon_aysen.json',
    'consultor.html',
    'scripts/validate_schema_and_lexicon.mjs'
  ]) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.equal(emojiRe.test(content), false, `Emoji prohibido detectado en ${rel}`);
  }

  console.log(
    `[validate_schema_and_lexicon] OK: ${idx.variables.length} variables canonicas (${shadowEntries.length} llaves sombra consolidadas, 0 activas), ` +
    `${Object.keys(desyncPairs).length} desincronizaciones reconciliadas, ${lexicon.variables.length} entradas de lexico (0 colisiones), ` +
    `${wikiStats.totalPages}/77 paginas Wiki indexadas, 0 emojis.`
  );
}

run();
