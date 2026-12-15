/**
 * js/nl2chart_engine.js
 * ============================================================================
 * Motor de Traducción de Lenguaje Natural a Gráficos (NL2Chart) para Aysén Sistémico
 * Arquitectura: 100% Client-Side, Zero-API, Latencia 0ms, Costo $0, CERO EMOJIS
 * Autor: Álvaro Contreras Barrios
 * Actualización: Mensual (día 1 de cada mes)
 *
 * Mapea expresiones cotidianas, modismos chilenos y consultas ciudadanas legas
 * a variables canónicas, satélites y configuraciones de gráficos para
 * laboratorio.html y plataforma_aysen.html.
 * ============================================================================
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.NL2ChartEngine = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. ADAPTADOR OPCIONAL DESACOPLADO PARA LLM (DESACTIVADO POR DEFECTO)
  // --------------------------------------------------------------------------
  class OptionalLLMResolver {
    constructor(options = {}) {
      this.enabled = Boolean(options.enabled);
      this.apiKey = options.apiKey || null;
      this.endpoint = options.endpoint || 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
      this.model = options.model || 'gemini-2.5-flash';
      this.timeoutMs = options.timeoutMs || 4000;
    }

    configure(config = {}) {
      if (typeof config.enabled === 'boolean') this.enabled = config.enabled;
      if (config.apiKey !== undefined) this.apiKey = config.apiKey;
      if (config.endpoint) this.endpoint = config.endpoint;
      if (config.model) this.model = config.model;
      if (config.timeoutMs) this.timeoutMs = config.timeoutMs;
      return this;
    }

    isEnabled() {
      return Boolean(this.enabled && this.apiKey);
    }

    async resolve(queryText, candidates = []) {
      if (!this.isEnabled()) {
        return {
          resolved: false,
          reason: 'OptionalLLMResolver no esta activo o carece de apiKey valida.'
        };
      }

      try {
        const promptText = `Eres un clasificador semantico para el observatorio de Aysen.
Analiza la siguiente consulta y selecciona la variable o cruce mas adecuado entre las opciones disponibles.
Consulta: "${queryText}"
Opciones disponibles:
${candidates.map(c => `- ID: ${c.id} (${c.name}, Hub: ${c.hub})`).slice(0, 15).join('\n')}

Responde UNICAMENTE en formato JSON plano:
{"varX": "id_var_x", "varY": "id_var_y_o_null", "chartType": "scatter|bar|temporal|holding", "confidence": 0.85, "explanation": "Breve explicacion"}`;

        const url = `${this.endpoint}?key=${encodeURIComponent(this.apiKey)}`;
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), this.timeoutMs) : null;

        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller ? controller.signal : undefined,
          body: JSON.stringify({
            contents: [{ parts: [{ text: promptText }] }]
          })
        });

        if (timer) clearTimeout(timer);
        if (!response.ok) {
          return { resolved: false, reason: `HTTP Error ${response.status}` };
        }

        const data = await response.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const jsonMatch = rawText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          return { resolved: true, data: parsed };
        }
        return { resolved: false, reason: 'No se pudo parsear respuesta JSON del modelo.' };
      } catch (err) {
        return { resolved: false, reason: err.message || 'Error en conexion con endpoint LLM.' };
      }
    }
  }

  // --------------------------------------------------------------------------
  // 2. ESTADO DEL LÉXICO, ÍNDICE EN MEMORIA Y NORMALIZACIÓN
  // --------------------------------------------------------------------------
  let _lexicon = null;
  let _tokenIndex = null;
  let _allIndexedSynonyms = null;
  const _llmResolver = new OptionalLLMResolver();

  function normalizeText(text) {
    if (!text) return '';
    return String(text)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // Elimina tildes y diacríticos
      .replace(/\b(pm|mp)\s*2[.,]5\b/gi, 'mp25')
      .replace(/(\d)\.(\d)/g, '$1_DEC_$2')
      .replace(/[^a-z0-9\s_-]/g, ' ')   // Puntuación a espacios
      .replace(/_DEC_/g, '.')
      .replace(/\s+/g, ' ')            // Colapsar espacios múltiples
      .trim();
  }

  function _buildIndex() {
    if (!_lexicon || !Array.isArray(_lexicon.variables)) {
      _tokenIndex = null;
      _allIndexedSynonyms = null;
      return;
    }

    const tokenMap = new Map();
    const allEntries = [];

    for (const v of _lexicon.variables) {
      const synList = v.synonyms || [];
      for (const syn of synList) {
        const nSyn = normalizeText(syn);
        if (!nSyn || nSyn.length < 2) continue;

        const words = nSyn.split(' ').filter(Boolean);
        const wordCount = words.length;

        // Ponderación base según longitud del n-grama
        let weight = 0.85;
        if (wordCount >= 4) weight = 0.99;
        else if (wordCount === 3) weight = 0.96;
        else if (wordCount === 2) weight = 0.93;
        else if (nSyn === normalizeText(v.id) || nSyn === normalizeText(v.shortName)) weight = 0.95;

        // Ajustes de especificidad y prioridad contractual
        if ((nSyn === 'concesiones' || nSyn === 'jaulas' || nSyn === 'cultivo de salmon' || nSyn === 'concesiones de salmones' || nSyn === 'concesiones de salmon') && v.id === 'concesiones_salmon') weight += 0.08;
        if ((nSyn === 'biomasa' || nSyn === 'cosecha de salmon' || nSyn === 'toneladas de salmon' || nSyn === 'biomasa salmon') && v.id === 'biomasa_salmon_ton') weight += 0.08;
        if ((nSyn === 'pago de patente' || nSyn === 'patentes' || nSyn === 'ingresos propios' || nSyn === 'ipp' || nSyn === 'pago de patentes') && v.id === 'ipp_per_capita_clp') weight += 0.09;
        if ((nSyn === 'plata municipal' || nSyn === 'presupuesto municipal' || nSyn === 'presupuesto') && v.id === 'presupuesto_mclp') weight += 0.08;
        if ((nSyn === 'presupuesto per capita' || nSyn === 'presupuesto por habitante') && v.id === 'presupuesto_per_capita_mclp') weight += 0.09;
        if ((nSyn === 'problemas respiratorios' || nSyn === 'urgencias' || nSyn === 'enfermedades de invierno' || nSyn === 'urgencias respiratorias') && v.id === 'urgencias_respiratorias_pct') weight += 0.08;
        if ((nSyn === 'hospitalizados' || nSyn === 'camas' || nSyn === 'camas hospitalarias' || nSyn === 'hospitales') && v.id === 'camas_hospitalarias') weight += 0.08;
        if ((nSyn === 'contaminacion' || nSyn === 'humo' || nSyn === 'aire sucio' || nSyn === 'smog' || nSyn === 'mp25') && v.id === 'dias_sobre_norma_mp25') weight += 0.08;
        if ((nSyn === 'estufas' || nSyn === 'calefaccion a lena' || nSyn === 'estufas a lena' || nSyn === 'lena') && v.id === 'hogares_lena_pct') weight += 0.07;
        if ((nSyn === 'precio lena' || nSyn === 'metro de lena' || nSyn === 'precio de lena') && v.id === 'precio_lena_m3') weight += 0.08;
        if ((nSyn === 'cortes de luz' || nSyn === 'apagones' || nSyn === 'interrupciones electricas' || nSyn === 'saidi') && v.id === 'saidi_horas_anual') weight += 0.09;
        if ((nSyn === 'tarifa de luz' || nSyn === 'boleta de luz' || nSyn === 'tarifa bt1' || nSyn === 'tarifa electrica bt1') && v.id === 'tarifa_bt1_clp') weight += 0.08;
        if ((nSyn === 'diesel aislado' || nSyn === 'costo diesel' || nSyn === 'generador diesel') && v.id === 'costo_diesel_aislado_clp') weight += 0.08;
        if ((nSyn === 'caminos de ripio' || nSyn === 'ripio' || nSyn === 'ruta 7 ripio') && v.id === 'ruta7_ripio_km') weight += 0.08;
        if ((nSyn === 'aislamiento' || nSyn === 'horas de viaje' || nSyn === 'distancia' || nSyn === 'horas a coyhaique') && v.id === 'traslado_coyhaique_hrs') weight += 0.08;
        if ((nSyn === 'ruta 7 pavimentada' || nSyn === 'pavimento' || nSyn === 'asfalto' || nSyn === 'carretera austral') && v.id === 'ruta7_pavimentada_km') weight += 0.08;
        if ((nSyn === 'turismo' || nSyn === 'turistas' || nSyn === 'pernoctaciones' || nSyn === 'ocupacion' || nSyn === 'ocupacion hotelera') && v.id === 'pernoctaciones_emat') weight += 0.07;
        if ((nSyn === 'presion turistica' || nSyn === 'turistas por habitante' || nSyn === 'ratio presion turistica') && v.id === 'ratio_presion_turistica') weight += 0.08;
        if ((nSyn === 'parques' || nSyn === 'visitantes' || nSyn === 'visitas parques' || nSyn === 'visitantes parques') && v.id === 'visitantes_snaspe') weight += 0.08;
        if ((nSyn === 'hoteles' || nSyn === 'prestadores' || nSyn === 'prestadores sernatur' || nSyn === 'alojamientos turisticos') && v.id === 'prestadores_sernatur') weight += 0.08;
        if ((nSyn === 'pobreza' || nSyn === 'casen' || nSyn === 'vulnerabilidad' || nSyn === 'pobreza multidimensional' || nSyn === 'pobreza casen') && v.id === 'pobreza_multidim_pct') weight += 0.08;
        if ((nSyn === 'ingresos' || nSyn === 'pobreza por ingresos' || nSyn === 'linea de la pobreza' || nSyn === 'bajos ingresos') && v.id === 'pobreza_ingresos_pct') weight += 0.08;
        if ((nSyn === 'dependencia' || nSyn === 'fcm' || nSyn === 'fondo comun municipal' || nSyn === 'aporte del estado') && v.id === 'dependencia_fcm_pct') weight += 0.09;
        if ((nSyn === 'inversion' || nSyn === 'plata seia' || nSyn === 'inversion seia' || nSyn === 'millones de dolares seia') && v.id === 'inversion_seia_mmusd') weight += 0.08;
        if ((nSyn === 'proyectos' || nSyn === 'proyectos seia' || nSyn === 'proyectos aprobados' || nSyn === 'seia') && v.id === 'proyectos_seia_aprobados') weight += 0.08;
        if ((nSyn === 'glaciares' || nSyn === 'hielo' || nSyn === 'campos de hielo' || nSyn === 'superficie glaciar') && v.id === 'superficie_glaciar_km2') weight += 0.08;
        if ((nSyn === 'agua' || nSyn === 'derechos de agua' || nSyn === 'daa no consuntivos') && v.id === 'daa_no_consuntivos_m3s') weight += 0.08;
        if ((nSyn === 'guardaparques' || nSyn === 'guardaparque' || nSyn === 'conaf' || nSyn === 'conaf guardaparques') && v.id === 'ha_snaspe_por_guardaparque') weight += 0.08;
        if ((nSyn === 'protegido' || nSyn === 'snaspe' || nSyn === 'areas protegidas' || nSyn === 'territorio protegido') && v.id === 'superficie_snaspe_pct') weight += 0.08;
        if ((nSyn === 'medicos' || nSyn === 'doctores' || nSyn === 'posta' || nSyn === 'salud' || nSyn === 'atencion medica') && v.id === 'medicos_por_mil_hab') weight += 0.08;
        if ((nSyn === 'samu' || nSyn === 'aeroevacuaciones' || nSyn === 'evacuacion medica' || nSyn === 'aeroevacuaciones samu') && v.id === 'aeroevacuaciones_samu_n') weight += 0.09;
        if ((nSyn === 'lista de espera' || nSyn === 'espera no ges' || nSyn === 'espera') && v.id === 'espera_no_ges_n') weight += 0.08;

        const entry = {
          syn,
          nSyn,
          words,
          wordCount,
          variable: v,
          weight
        };

        allEntries.push(entry);

        for (const w of words) {
          if (!tokenMap.has(w)) tokenMap.set(w, []);
          tokenMap.get(w).push(entry);
        }
      }
    }

    _allIndexedSynonyms = allEntries;
    _tokenIndex = tokenMap;
  }

  // Carga automática del léxico en entorno Node.js
  if (typeof module === 'object' && module.exports) {
    try {
      const fs = require('fs');
      const path = require('path');
      const defaultPath = path.resolve(__dirname, '../data/nl_lexicon_aysen.json');
      if (fs.existsSync(defaultPath)) {
        _lexicon = JSON.parse(fs.readFileSync(defaultPath, 'utf8'));
        _buildIndex();
      }
    } catch (_) {
      // Ignorar si fs no está disponible
    }
  } else if (typeof window !== 'undefined' && window.NL_LEXICON_AYSEN) {
    _lexicon = window.NL_LEXICON_AYSEN;
    _buildIndex();
  }

  const BAROMETRO_VAR_IDS = new Set([
    'nota_percepcion_cultura_b4b',
    'evaluacion_uaysen_promedio_i8',
    'percepcion_ctci_prioritaria_pct_i1i',
    'participacion_cultural_pct_c2',
    'aporte_universidades_f4g_pct',
    'barometro_confianza_institucional_pct',
    'barometro_redes_apoyo_comunitario_pct',
    'barometro_orgullo_identidad_pct',
    'barometro_prioridad_conectividad_pct',
    'barometro_tension_desarrollo_conservacion_pct',
    'barometro_intencion_migracion_juvenil_pct',
    'barometro_evaluacion_acceso_salud_pct',
    'barometro_preocupacion_contaminacion_lena_pct'
  ]);

  const GREEN_BAROMETRO_COMUNAS = new Set(['coyhaique', 'aysen', 'puerto aysen', '11101', '11201']);

  function buildBarometroReliabilitySubtitle(varIds, includedComunas) {
    const ids = Array.isArray(varIds) ? varIds.filter(Boolean) : [varIds].filter(Boolean);
    const usesBarometro = ids.some(id => BAROMETRO_VAR_IDS.has(id) || String(id).startsWith('barometro_'));
    if (!usesBarometro) return null;

    if (Array.isArray(includedComunas) && includedComunas.length > 0) {
      const hasNonGreen = includedComunas.some(c => {
        const key = normalizeText(typeof c === 'object' ? (c.id || c.comuna_ine || c.nombre || c.name) : c);
        return key && !GREEN_BAROMETRO_COMUNAS.has(key);
      });
      if (!hasNonGreen) return null;
    }

    return 'Cautela muestral Barómetro UAysén (N=465): submuestra rural n < 30 (semáforo rojo de baja precisión comunal; solo Coyhaique y Aysén alcanzan semáforo verde).';
  }

  const AYSEN_COMUNAS_CANON = [
    { id: '11101', nombre: 'Coyhaique', aliases: ['coyhaique', 'la capital'] },
    { id: '11102', nombre: 'Lago Verde', aliases: ['lago verde'] },
    { id: '11201', nombre: 'Aysén', aliases: ['aysen', 'puerto aysen', 'comuna de aysen'] },
    { id: '11202', nombre: 'Cisnes', aliases: ['cisnes', 'puerto cisnes'] },
    { id: '11203', nombre: 'Guaitecas', aliases: ['guaitecas', 'melinka'] },
    { id: '11401', nombre: 'Chile Chico', aliases: ['chile chico'] },
    { id: '11402', nombre: 'Río Ibáñez', aliases: ['rio ibanez', 'puerto ingeniero ibanez', 'puerto ibanez'] },
    { id: '11301', nombre: 'Cochrane', aliases: ['cochrane'] },
    { id: '11302', nombre: "O'Higgins", aliases: ['ohiggins', 'o higgins', 'villa ohiggins', 'villa o higgins'] },
    { id: '11303', nombre: 'Tortel', aliases: ['tortel', 'caleta tortel'] }
  ];

  function extractExcludedComunas(normQuery) {
    const q = String(normQuery || '');
    const excludedComunas = [];
    const excludedEntityIds = [];
    const seen = new Set();

    const addComuna = (entry) => {
      if (!entry || seen.has(entry.id)) return;
      seen.add(entry.id);
      excludedComunas.push(entry.nombre);
      excludedEntityIds.push(entry.id);
    };

    if (/\bsin\s+la\s+capital\b/.test(q)) {
      addComuna(AYSEN_COMUNAS_CANON[0]);
    }

    const exclRe = /\b(?:sin\s+contar(?:\s+a)?|sin\s+incluir(?:\s+a)?|sin\s+considerar(?:\s+a)?|excluyendo(?:\s+a)?|excluir(?:\s+a)?|excepto(?:\s+a)?|salvo(?:\s+a)?|saca(?:r|ndo)?(?:\s+a)?|quita(?:r|ndo)?(?:\s+a)?|menos\s+a|sin)\s+([^?.!;]+)/g;
    let m;
    while ((m = exclRe.exec(q)) !== null) {
      const span = m[1] || '';
      AYSEN_COMUNAS_CANON.forEach(entry => {
        if (entry.aliases.some(alias => new RegExp(`(^|\\s)${alias}(\\s|$)`).test(span))) {
          addComuna(entry);
        }
      });
    }

    return { excludedComunas, excludedEntityIds };
  }

  function filterComunasForChart(comunasList, chartSpec = {}) {
    const list = Array.isArray(comunasList) ? comunasList : [];
    const exclNames = new Set(
      (Array.isArray(chartSpec?.excludedComunas) ? chartSpec.excludedComunas : [])
        .map(n => normalizeText(n))
        .filter(Boolean)
    );
    const exclIds = new Set(
      (Array.isArray(chartSpec?.excludedEntityIds) ? chartSpec.excludedEntityIds : [])
        .map(String)
    );
    if (chartSpec?.excludeCoyhaique || chartSpec?.excludeOutlierCoyhaique) {
      exclIds.add('11101');
      exclNames.add('coyhaique');
    }
    if (exclIds.size === 0 && exclNames.size === 0) return list.slice();
    return list.filter(c => {
      const ine = String(c?.comuna_ine || c?.codigo_comuna || c?.id || '');
      const nm = normalizeText(c?.nombre || c?.nombre_comuna || '');
      if (exclIds.has(ine) || exclIds.has(String(c?.id || ''))) return false;
      if (nm && exclNames.has(nm)) return false;
      return true;
    });
  }

  // --------------------------------------------------------------------------
  // 3. MOTOR PRINCIPAL NL2ChartEngine
  // --------------------------------------------------------------------------
  const NL2ChartEngine = {
    OptionalLLMResolver: OptionalLLMResolver,
    llm: _llmResolver,
    BAROMETRO_VAR_IDS,
    buildBarometroReliabilitySubtitle,
    extractExcludedComunas,
    filterComunasForChart,

    setLexicon(data) {
      if (data && typeof data === 'object' && Array.isArray(data.variables)) {
        _lexicon = data;
        _buildIndex();
        return true;
      }
      return false;
    },

    getLexicon() {
      return _lexicon;
    },

    async init(pathOrUrl = 'data/nl_lexicon_aysen.json') {
      if (_lexicon && Array.isArray(_lexicon.variables)) {
        return _lexicon;
      }
      if (typeof fetch === 'function') {
        try {
          const resp = await fetch(pathOrUrl);
          if (resp.ok) {
            _lexicon = await resp.json();
            _buildIndex();
            if (typeof window !== 'undefined') {
              window.NL_LEXICON_AYSEN = _lexicon;
            }
            return _lexicon;
          }
        } catch (e) {
          console.warn('[NL2ChartEngine] No se pudo cargar lexico desde URL:', e);
        }
      }
      return _lexicon;
    },

    getVariableById(id) {
      if (!_lexicon || !Array.isArray(_lexicon.variables)) return null;
      return _lexicon.variables.find(v => v.id === id || v.canonicalId === id) || null;
    },

    searchVariables(term, limit = 5) {
      if (!_lexicon || !Array.isArray(_lexicon.variables) || !term) return [];
      const nTerm = normalizeText(term);
      const matches = [];

      for (const v of _lexicon.variables) {
        let score = 0;
        if (normalizeText(v.id) === nTerm || normalizeText(v.name) === nTerm) {
          score = 1.0;
        } else if (normalizeText(v.name).includes(nTerm)) {
          score = 0.8;
        } else {
          for (const syn of v.synonyms || []) {
            const nSyn = normalizeText(syn);
            if (nSyn === nTerm) {
              score = Math.max(score, 0.95);
            } else if (nSyn.includes(nTerm) || nTerm.includes(nSyn)) {
              score = Math.max(score, 0.7);
            }
          }
        }
        if (score > 0) {
          matches.push({ variable: v, score });
        }
      }

      matches.sort((a, b) => b.score - a.score);
      return matches.slice(0, limit).map(m => m.variable);
    },

    /**
     * Función principal: parseQuery(queryText)
     * Interpreta la consulta en lenguaje natural y genera la configuración del gráfico.
     * Latencia: sub-milisegundo (0ms). Costo: $0. Cero APIs externas requeridas.
     */
    parseQuery(queryText) {
      if (!queryText || typeof queryText !== 'string' || !queryText.trim()) {
        return {
          success: false,
          confidence: 0.0,
          query: queryText || '',
          chartType: 'bar',
          varX: null,
          varY: null,
          varZ: null,
          excludeOutlierCoyhaique: false,
          explanation: 'Consulta vacia o invalida.',
          matchedTokens: []
        };
      }

      const lex = _lexicon;
      if (!lex || !Array.isArray(lex.variables) || !_tokenIndex) {
        return {
          success: false,
          confidence: 0.0,
          query: queryText,
          chartType: 'bar',
          varX: null,
          varY: null,
          varZ: null,
          excludeOutlierCoyhaique: false,
          explanation: 'Lexico semantico no inicializado.',
          matchedTokens: []
        };
      }

      const rawQuery = queryText;
      const normQuery = normalizeText(rawQuery);
      const queryWords = normQuery.split(' ').filter(Boolean);

      // A) Detección de intenciones globales
      const intentKeys = lex.intentKeywords || {};
      const temporalKeywords = intentKeys.temporal || [
        'tiempo', 'historia', 'evolucion', 'anos', 'ano', 'meses', '2015', '2026', 'historico', 'mensual', 'tendencia'
      ];
      const holdingKeywords = intentKeys.holding || [
        'holding', 'holdings', 'duenos', 'dueños', 'aquachile', 'aqua chile', 'mowi', 'multix', 'holding salmonero', 'empresas salmoneras'
      ];
      const outlierKeywords = intentKeys.exclude_coyhaique || [
        'sin coyhaique', 'excluir coyhaique', 'sacar coyhaique', 'quitar coyhaique', 'sin la capital'
      ];
      const scatterKeywords = intentKeys.scatter || [
        'dispersion', 'scatter', 'correlacion', 'cruce', 'relacion', 'frente a', 'vs', 'versus'
      ];
      const barKeywords = intentKeys.bar || [
        'ranking', 'barras', 'bar', 'comparar', 'comparativa', 'distribucion'
      ];

      const isTemporalIntent = temporalKeywords.some(k => normQuery.includes(normalizeText(k)));
      const isHoldingIntent = holdingKeywords.some(k => normQuery.includes(normalizeText(k)));
      const explicitExcl = extractExcludedComunas(normQuery);
      const explicitExcludeCoyhaique = explicitExcl.excludedComunas.includes('Coyhaique') ||
        outlierKeywords.some(k => normQuery.includes(normalizeText(k)));
      const wantsScatter = scatterKeywords.some(k => normQuery.includes(normalizeText(k)));
      const wantsBar = barKeywords.some(k => normQuery.includes(normalizeText(k)));

      // B) Búsqueda acelerada de candidatos mediante el índice inverso de tokens
      const candidateSet = new Set();
      for (const w of queryWords) {
        const list = _tokenIndex.get(w);
        if (list) {
          for (let i = 0; i < list.length; i++) {
            candidateSet.add(list[i]);
          }
        }
      }

      const NON_PLOTTABLE_IDS = new Set([
        'id', 'comuna_ine', 'codigo_comuna', 'nombre', 'nombre_comuna',
        'provincia', 'cabecera', 'cuenca_bna', 'alcalde', 'partido_alcalde',
        'salud_principal', 'aerodromo', 'sistema_electrico', 'estado_foa',
        'zoit_nombre', 'dependencia_barcaza', 'unidades_snaspe',
        'holdings_operadores_salmon', 'fdt_ultima_milla_aprobado'
      ]);

      // Comprobar coincidencia exacta con límites de palabra en la consulta normalizada
      const hasWikiAdrContext = /\b(arquitectura|datos|38 fuentes|fuentes oficiales|decision|wiki|omniroute|reconciliacion|colinealidad|cero costo|obsidian)\b/.test(normQuery) &&
        !/\b(hotel|hoteles|tarifa|alojamiento|emat|revpar|noche|turista)\b/.test(normQuery);
      const hasCtciFondoContext = /\b(fiut|fondequip|fondecyt|fondef|anid|nca|uaysen|ciencia|ctci|aqualog)\b/.test(normQuery) &&
        !/\b(fcm|fondo comun|municipal|sinim)\b/.test(normQuery);
      const hasSiiCompanyContext = /\b(ventas|sii|uf|facturacion|tributario)\b/.test(normQuery);
      const hasMiningContext = /\b(faenas?|mineras?|mineria|yacimiento|exploracion|explotacion|cerro bayo|el toqui)\b/.test(normQuery);

      const synonymMatches = [];
      for (const cand of candidateSet) {
        if (NON_PLOTTABLE_IDS.has(cand.variable.id)) continue;
        if (hasWikiAdrContext && /^tarifa_adr_/.test(cand.variable.id)) continue;
        if (hasCtciFondoContext && cand.variable.id === 'dependencia_fcm_pct') continue;
        if (hasSiiCompanyContext && /^holding_/.test(cand.variable.id)) continue;
        if (hasMiningContext && cand.variable.id === 'amenaza_volcanica_sismica_idx') continue;
        let searchFrom = 0;
        while (searchFrom < normQuery.length) {
          const idx = normQuery.indexOf(cand.nSyn, searchFrom);
          if (idx === -1) break;

          const beforeOk = (idx === 0) || (normQuery[idx - 1] === ' ');
          const afterIdx = idx + cand.nSyn.length;
          const afterOk = (afterIdx === normQuery.length) || (normQuery[afterIdx] === ' ');

          if (beforeOk && afterOk) {
            synonymMatches.push({
              variable: cand.variable,
              matchedToken: cand.syn,
              nSyn: cand.nSyn,
              startIdx: idx,
              endIdx: afterIdx,
              wordCount: cand.wordCount,
              weight: cand.weight
            });
          }
          searchFrom = idx + 1;
        }
      }

      // C) Desambiguación y Selección de Spans No Superpuestos
      // Ordenar por longitud de palabras (descendente) y peso
      synonymMatches.sort((a, b) => (b.wordCount - a.wordCount) || (b.weight - a.weight) || (a.startIdx - b.startIdx));

      const selectedSpans = [];
      const usedVarIds = new Set();

      for (const m of synonymMatches) {
        if (usedVarIds.has(m.variable.id)) continue;

        // Comprobar solapamiento espacial de tokens
        const overlaps = selectedSpans.some(s => (m.startIdx < s.endIdx && m.endIdx > s.startIdx));
        if (!overlaps) {
          selectedSpans.push(m);
          usedVarIds.add(m.variable.id);
        }
      }

      // Ordenar según aparición en el texto
      selectedSpans.sort((a, b) => a.startIdx - b.startIdx);

      // Desambiguación de frase nominal intra-Hub (ej: "biomasa de salmon vs pobreza" no debe consumir "salmon" como varY)
      const resolvedSpans = [];
      for (let i = 0; i < selectedSpans.length; i++) {
        const curr = selectedSpans[i];
        const prev = resolvedSpans.length > 0 ? resolvedSpans[resolvedSpans.length - 1] : null;
        if (prev && prev.variable.hub && prev.variable.hub === curr.variable.hub) {
          const between = normQuery.slice(prev.endIdx, curr.startIdx).trim();
          const isSameNounPhrase = ['','de','del','en','por','a'].includes(between);
          const hasAnotherAfter = (i + 1 < selectedSpans.length) || /\b(vs|versus|contra|frente a|con|y)\b/.test(normQuery.slice(curr.endIdx));
          if (isSameNounPhrase && hasAnotherAfter) {
            if (curr.wordCount > prev.wordCount || (curr.wordCount === prev.wordCount && curr.weight > prev.weight)) {
              resolvedSpans[resolvedSpans.length - 1] = curr;
            }
            continue;
          }
        }
        resolvedSpans.push(curr);
      }

      // D) Asignación de varX, varY y varZ
      let varXObj = null;
      let varYObj = null;
      let varZObj = null;
      const matchedTokens = [];

      if (resolvedSpans.length > 0) {
        const first = resolvedSpans[0];
        varXObj = {
          id: first.variable.id,
          name: first.variable.name,
          unit: first.variable.unit,
          hub: first.variable.hub,
          hubTitle: first.variable.hubTitle,
          dim: first.variable.dim,
          outlierBiased: Boolean(first.variable.outlierBiased),
          nodeId: first.variable.nodeId,
          canonicalId: first.variable.canonicalId
        };
        matchedTokens.push(first.matchedToken);
      }

      if (resolvedSpans.length > 1) {
        const second = resolvedSpans[1];
        varYObj = {
          id: second.variable.id,
          name: second.variable.name,
          unit: second.variable.unit,
          hub: second.variable.hub,
          hubTitle: second.variable.hubTitle,
          dim: second.variable.dim,
          outlierBiased: Boolean(second.variable.outlierBiased),
          nodeId: second.variable.nodeId,
          canonicalId: second.variable.canonicalId
        };
        matchedTokens.push(second.matchedToken);
      }

      if (resolvedSpans.length > 2) {
        const third = resolvedSpans[2];
        varZObj = {
          id: third.variable.id,
          name: third.variable.name,
          unit: third.variable.unit
        };
        matchedTokens.push(third.matchedToken);
      }

      // E) Determinación del tipo de gráfico (chartType)
      let chartType = 'bar';
      let confidence = 0.0;

      if (isTemporalIntent) {
        chartType = 'temporal';
        confidence = varXObj ? Math.min(0.95, resolvedSpans[0].weight + 0.02) : 0.80;
      } else if (isHoldingIntent) {
        chartType = 'holding';
        confidence = varXObj ? Math.min(0.95, resolvedSpans[0].weight + 0.02) : 0.85;
      } else if (varXObj && varYObj) {
        // Cruce bivariado detectado
        if (wantsBar) {
          chartType = 'bar';
        } else if (wantsScatter) {
          chartType = 'scatter';
        } else {
          // Por defecto en laboratorio, dos variables continuas comunales se visualizan en dispersión
          chartType = 'scatter';
        }
        confidence = Math.min(0.98, ((resolvedSpans[0].weight + resolvedSpans[1].weight) / 2));
      } else if (varXObj) {
        // Variable única
        chartType = 'bar';
        confidence = Math.min(0.92, resolvedSpans[0].weight);
      } else {
        // No se identificaron variables
        confidence = 0.15;
      }

      // F) Detección de sesgo y exclusiones arbitrarias de comunas
      const excludedComunas = explicitExcl.excludedComunas.length > 0
        ? explicitExcl.excludedComunas.slice()
        : (explicitExcludeCoyhaique ? ['Coyhaique'] : []);
      const excludedEntityIds = explicitExcl.excludedEntityIds.length > 0
        ? explicitExcl.excludedEntityIds.slice()
        : (explicitExcludeCoyhaique ? ['11101'] : []);
      let excludeOutlierCoyhaique = false;
      if (excludedComunas.length > 0) {
        excludeOutlierCoyhaique = excludedComunas.includes('Coyhaique');
      } else if (varXObj && varXObj.outlierBiased) {
        excludeOutlierCoyhaique = true;
      } else if (varYObj && varYObj.outlierBiased) {
        excludeOutlierCoyhaique = true;
      }

      // G) Generación de explicación editorial
      let explanation = '';
      if (!varXObj) {
        explanation = 'No se reconocieron variables especificas en la consulta. Intente nombrar variables como salmones, patentes, lena, o cortes de luz.';
      } else if (chartType === 'temporal') {
        explanation = `Modo temporal sugerido: Evolucion historica de ${varXObj.name}`;
      } else if (chartType === 'holding') {
        explanation = `Modo holdings sugerido: Concentracion y participacion corporativa de ${varXObj.name}`;
      } else if (varXObj && varYObj) {
        explanation = `Cruce detectado: ${varXObj.name} vs. ${varYObj.name}`;
        if (excludedComunas.length > 0) {
          explanation += ` (excluyendo ${excludedComunas.join(', ')})`;
        } else if (excludeOutlierCoyhaique) {
          explanation += ' (se sugiere excluir Coyhaique para evitar distorsion de escala regional)';
        }
      } else {
        explanation = `Distribucion comunal: ${varXObj.name} en las 10 comunas de Aysen`;
        if (excludedComunas.length > 0) {
          explanation += ` (excluyendo ${excludedComunas.join(', ')})`;
        } else if (excludeOutlierCoyhaique) {
          explanation += ' (con recomendacion de filtrar Coyhaique por sesgo capitalino)';
        }
      }

      const success = Boolean(varXObj && confidence >= 0.35);
      const sampleReliabilityWarning = buildBarometroReliabilitySubtitle(
        [varXObj?.id, varYObj?.id, varZObj?.id].filter(Boolean)
      );

      return {
        success,
        confidence: Number(confidence.toFixed(2)),
        query: rawQuery,
        chartType,
        varX: varXObj,
        varY: varYObj,
        varZ: varZObj,
        excludeOutlierCoyhaique,
        excludedComunas,
        excludedEntityIds,
        subtitle: sampleReliabilityWarning || undefined,
        sampleReliabilityWarning: sampleReliabilityWarning || undefined,
        explanation,
        matchedTokens
      };
    },

    scoreColumns(queryText) {
      const parsed = this.parseQuery(queryText);
      const out = [];
      if (parsed.varX) out.push({ col: parsed.varX.canonicalId || parsed.varX.id, score: Math.round((parsed.confidence || 0.8) * 18) });
      if (parsed.varY) out.push({ col: parsed.varY.canonicalId || parsed.varY.id, score: Math.round((parsed.confidence || 0.7) * 14) });
      return out;
    },

    // ------------------------------------------------------------------------
    // 5. CONTROL ESTADISTICO Y SEMAFORO DE ROBUSTEZ MUESTRAL (BAROMETRO)
    // ------------------------------------------------------------------------
    calculateSampleRobustness: function (n, N = 465, popUniverse = 76000) {
      const activeN = Math.max(0, parseInt(n, 10) || 0);
      const totalN = Math.max(activeN, parseInt(N, 10) || 465);

      if (activeN <= 0) {
        return {
          n: 0,
          N: totalN,
          me_95: 0.0,
          semaforo: 'rojo',
          label: 'Sin muestra',
          isRobust: false,
          isReferential: false,
          isCritical: true,
          badgeText: 'n = 0 · Sin datos'
        };
      }

      // Calculo ME al 95%: 1.96 * 0.5 / sqrt(n) * 100
      let me = (1.96 * 0.5 / Math.sqrt(activeN)) * 100.0;
      if (popUniverse && popUniverse > activeN) {
        me *= Math.sqrt((popUniverse - activeN) / (popUniverse - 1));
      }
      const roundedMe = Number(me.toFixed(1));

      let semaforo = 'rojo';
      let label = 'Submuestra crítica';
      let isRobust = false;
      let isReferential = false;
      let isCritical = true;

      if (activeN >= 50) {
        semaforo = 'verde';
        label = 'Muestra robusta';
        isRobust = true;
        isCritical = false;
      } else if (activeN >= 30) {
        semaforo = 'amarillo';
        label = 'Muestra referencial';
        isReferential = true;
        isCritical = false;
      }

      const badgeText = `n = ${activeN} / N = ${totalN} | ME ±${roundedMe}% (${label})`;

      return {
        n: activeN,
        N: totalN,
        me_95: roundedMe,
        semaforo,
        label,
        isRobust,
        isReferential,
        isCritical,
        badgeText
      };
    },

    formatSampleHeader: function (n, N, me_95) {
      const meStr = (typeof me_95 === 'number') ? me_95.toFixed(1) : String(me_95);
      return `n = ${n} / N = ${N} | ME ±${meStr}%`;
    },

    filterMicrocube: function (questionObj, filterDimensions = {}) {
      if (!questionObj || !questionObj.micro_cubos) {
        return null;
      }

      const cubes = questionObj.micro_cubos;
      // Prioridad de filtrado dimensional
      if (filterDimensions.nivel_educativo && filterDimensions.nivel_educativo !== 'todos') {
        const seg = cubes.por_nivel_educativo?.[filterDimensions.nivel_educativo];
        if (seg) return { ...seg, dimension: 'nivel_educativo', categoria: filterDimensions.nivel_educativo };
      }
      if (filterDimensions.nse && filterDimensions.nse !== 'todos') {
        const seg = cubes.por_nse?.[filterDimensions.nse];
        if (seg) return { ...seg, dimension: 'nse', categoria: filterDimensions.nse };
      }
      if (filterDimensions.macrozona && filterDimensions.macrozona !== 'todas') {
        const seg = cubes.por_macrozona?.[filterDimensions.macrozona];
        if (seg) return { ...seg, dimension: 'macrozona', categoria: filterDimensions.macrozona };
      }
      if (filterDimensions.tramo_edad && filterDimensions.tramo_edad !== 'todos') {
        const seg = cubes.por_tramo_edad?.[filterDimensions.tramo_edad];
        if (seg) return { ...seg, dimension: 'tramo_edad', categoria: filterDimensions.tramo_edad };
      }
      if (filterDimensions.sexo && filterDimensions.sexo !== 'todos') {
        const seg = cubes.por_sexo?.[filterDimensions.sexo];
        if (seg) return { ...seg, dimension: 'sexo', categoria: filterDimensions.sexo };
      }

      // Por defecto retorna global
      return {
        n_muestral: questionObj.n_muestral_valido,
        N_estrato: questionObj.N_total,
        me_95: questionObj.me_95_total,
        semaforo: questionObj.semaforo_global,
        tasa_positiva_pct: questionObj.tasa_positiva_pct,
        promedio_valor: questionObj.promedio_valor,
        dimension: 'global',
        categoria: 'total_regional'
      };
    }
  };

  return NL2ChartEngine;
}));
