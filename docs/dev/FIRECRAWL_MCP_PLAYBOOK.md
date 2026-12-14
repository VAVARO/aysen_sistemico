# Playbook de Ingesta Estructurada y Curaduría Forense con Firecrawl MCP

## 1. Principio Arquitectónico y Reglas Inviolables (`ADR-001`)

Aysén Sistémico opera bajo una arquitectura estática de costo cero en producción (`ADR-001`). La integración de **Firecrawl** (`firecrawl-mcp-server` + `scripts/ingesta/firecrawl_bridge.py`) vive **exclusivamente en tiempo de desarrollo (`build-time`) y en la corrida mensual HITL** (`scripts/run_monthly_update.py` + `.github/workflows/actualizacion_mensual.yml`):

1. **Cero runtime en frontend**: Ningún archivo cliente (`portal.html`, `sistemas_complejos.html`, `index.html`, `laboratorio.html`, `consultor.html`, `js/omniroute_client.js`, `js/nl2chart_engine.js`) ejecuta llamadas a Firecrawl ni porta API keys. El navegador consume exclusivamente `data/aysen_hubs_data.js` y `data/aysen_wiki_compiled.js`.
2. **Cero dependencias externas en Python**: El adaptador `scripts/ingesta/firecrawl_bridge.py` utiliza únicamente la biblioteca estándar de Python (`urllib.request`, `json`, `os`, `re`) para consumir `POST https://api.firecrawl.dev/v2/scrape`.
3. **Degradación elegante (`Last-Known-Good`)**: Si `FIRECRAWL_API_KEY` no está definida o si el payload extraído viola los rangos territoriales de Aysén (`11101`–`11402`, bounding box `-49.5..-43.5`, `-76.0..-71.0`), el conector rechaza la respuesta, conserva `mode = "curated_fallback"` y preserva intacto el último archivo válido en disco.

---

## 2. Configuración de `firecrawl-mcp-server` en el Entorno Local

El archivo `.mcp.json` en la raíz del proyecto expone el servidor oficial `firecrawl-mcp` leyendo la clave desde la variable de entorno `${FIRECRAWL_API_KEY}` (nunca almacenada en texto plano dentro del repositorio):

```json
{
  "mcpServers": {
    "firecrawl-mcp": {
      "command": "npx",
      "args": ["-y", "firecrawl-mcp"],
      "env": {
        "FIRECRAWL_API_KEY": "${FIRECRAWL_API_KEY}",
        "FIRECRAWL_RETRY_MAX_ATTEMPTS": "3",
        "FIRECRAWL_RETRY_INITIAL_DELAY": "2000"
      }
    }
  }
}
```

### Catálogo de Herramientas MCP Disponibles en Sesiones AGY

| Herramienta MCP | Uso Principal en Aysén Sistémico |
|---|---|
| `firecrawl_scrape` | Extracción puntual de HTML dinámico / SPA o JSON Schema sobre una URL oficial conocida. |
| `firecrawl_extract` | Extracción multi-página con JSON Schema estricto sobre portales con paginación comunal. |
| `firecrawl_parse` | Parsing de documentos PDF institucionales (Glosa 06 SIGTE, resoluciones, decretos tarifarios CNE). |
| `firecrawl_search` | Descubrimiento acotado de nuevos boletines o cortes trimestrales en dominios `.gob.cl`. |
| `firecrawl_map` | Mapeo de rutas activas dentro de portales estatales sin API REST documentada. |

---

## 3. Protocolo y Esquemas JSON para las 6 Familias de Fuentes Oficiales

### 3.1 SINCA MMA — Calidad del Aire EMRP (Hub VII, Nodo #30)

- **URL objetivo**: `https://sinca.mma.gob.cl/index.php/region/index/id/XI`
- **Problema que resuelve**: El endpoint directo `listadomapa2k19/` bloquea clientes `urllib` con `HTTP 403 Forbidden`.
- **Alcance territorial estricto**: Únicamente estaciones EMRP con monitoreo continuo oficial en la Región de Aysén: *Coyhaique I*, *Coyhaique II* (`11101`) y *Puerto Aysén* (`11201`).
- **Validadores físicos**: `5.0 <= mp25_ug_m3 <= 250.0` (y `0 < pm10_ug_m3 <= 500.0` si aplica), episodios GEC (Alerta, Preemergencia, Emergencia) `>= 0`.
- **Schema clave (`sinca_aysen_stations`)**:
  ```json
  {
    "type": "object",
    "required": ["fecha_corte", "estaciones"],
    "properties": {
      "fecha_corte": { "type": "string" },
      "estaciones": {
        "type": "array",
        "items": {
          "type": "object",
          "required": ["estacion", "comuna_ine", "mp25_ug_m3"],
          "properties": {
            "estacion": { "type": "string" },
            "comuna_ine": { "type": "string" },
            "mp25_ug_m3": { "type": "number" },
            "pm10_ug_m3": { "type": "number" },
            "episodios_alerta": { "type": "integer" },
            "episodios_preemergencia": { "type": "integer" },
            "episodios_emergencia": { "type": "integer" }
          }
        }
      }
    }
  }
  ```

### 3.2 CNE Bencina en Línea y Pliegos Tarifarios Edelaysen Decreto 8T (Hub III, Nodos #11 y #13)

- **URLs objetivo**: Portales HTTPS de Energía Abierta / Bencina en Línea (`https://energiaabierta.cl/visualizaciones/precios-de-combustibles/`, `https://www.bencinaenlinea.cl`) y pliegos tarifarios vigentes Edelaysen (Decreto N° 8T).
- **Problema que resuelve**: Caídas intermitentes o timeouts DNS de `http://datos.energiaabierta.cl/api/3/action/package_search` y tablas renderizadas mediante JS.
- **Validadores físicos y territoriales**: Códigos `comuna_ine` en `11101`..`11402`; precios minoristas en CLP/L (`gasolina_93_clp`, `diesel_clp`, `kerosene_clp`) en rango `800 <= clp <= 3500`; tarifa residencial `BT1` en CLP/kWh `> 0`.
- **Schema clave (`cne_combustibles_aysen`)**:
  ```json
  {
    "type": "object",
    "required": ["fecha_corte", "registros"],
    "properties": {
      "fecha_corte": { "type": "string" },
      "registros": {
        "type": "array",
        "items": {
          "type": "object",
          "required": ["comuna_ine", "comuna", "gasolina_93_clp"],
          "properties": {
            "comuna_ine": { "type": "string" },
            "comuna": { "type": "string" },
            "gasolina_93_clp": { "type": "number" },
            "diesel_clp": { "type": "number" },
            "kerosene_clp": { "type": "number" },
            "tarifa_bt1_clp_kwh": { "type": "number" }
          }
        }
      }
    }
  }
  ```

### 3.3 MINSAL Glosa 06 / SIGTE Servicio de Salud Aysén (Hub VIII, Nodo #40)

- **URLs objetivo**: Informes trimestrales PDF de Glosa 06 / Listas de Espera MINSAL y reportes del Servicio de Salud Aysén (SSA).
- **Herramienta recomendada**: `firecrawl_parse` o `firecrawl_scrape` con formato `json` sobre el PDF oficial.
- **Variables extraídas**: Stock de Consultas Nuevas de Especialidad (CNE) No GES, Intervenciones Quirúrgicas (IQ) No GES, lista de espera odontológica, garantías GES retrasadas y medianas de espera en días.
- **Validadores**: `cne_no_ges > 0`, `iq_no_ges > 0`, `0 < mediana_cne_dias <= 2000`, `0 < mediana_iq_dias <= 2000`.
- **Schema clave (`sigte_listas_espera_ssa`)**:
  ```json
  {
    "type": "object",
    "required": ["servicio_salud", "periodo_corte", "cne_no_ges", "iq_no_ges", "mediana_cne_dias", "mediana_iq_dias"],
    "properties": {
      "servicio_salud": { "type": "string" },
      "periodo_corte": { "type": "string" },
      "cne_no_ges": { "type": "integer" },
      "mediana_cne_dias": { "type": "number" },
      "iq_no_ges": { "type": "integer" },
      "mediana_iq_dias": { "type": "number" },
      "odontologica_no_ges": { "type": "integer" },
      "ges_retrasadas": { "type": "integer" }
    }
  }
  ```

### 3.4 SERPAT Registro de Museos de Chile y Nómina CMN (Hub IX, Nodo #32)

- **URLs objetivo**: `https://www.registromuseoschile.cl` (RMC) y `https://www.monumentos.gob.cl` (CMN Ley N° 17.288).
- **Alcance territorial**: Desagregación por comuna (CUT `11101` a `11402`) de museos activos inscritos en RMC y declaratorias de Monumentos Nacionales clasificadas por categoría (`MH`, `ZT`, `SN`).
- **Validadores**: `total_regional >= 16` museos activos en RMC; suma comunal consistente con el total regional; códigos `comuna_ine` pertenecientes exclusivamente a Aysén (`11101`–`11402`).
- **Schema clave (`rmc_museos_aysen`)**:
  ```json
  {
    "type": "object",
    "required": ["fecha_corte", "total_regional", "por_comuna"],
    "properties": {
      "fecha_corte": { "type": "string" },
      "total_regional": { "type": "integer" },
      "por_comuna": {
        "type": "array",
        "items": {
          "type": "object",
          "required": ["comuna_ine", "comuna", "museos_activos"],
          "properties": {
            "comuna_ine": { "type": "string" },
            "comuna": { "type": "string" },
            "museos_activos": { "type": "integer" },
            "monumentos_mh": { "type": "integer" },
            "monumentos_zt": { "type": "integer" },
            "monumentos_sn": { "type": "integer" }
          }
        }
      }
    }
  }
  ```

### 3.5 SIES MINEDUC / CDPR CORFO Aysén / INAPI (Hub X, Nodos #35 a #37)

- **URLs objetivo**: Portales institucionales de SIES MINEDUC (`https://www.mifuturo.cl`), Comité de Desarrollo Productivo Regional CORFO Aysén (`https://www.cdpraysen.cl`) e INAPI (`https://www.inapi.cl`).
- **Variables extraídas**: Matrícula comunal de educación superior (UAysén, INACAP, CFT Estatal de Aysén), presupuesto anual ejecutado por el CDPR CORFO Aysén y solicitudes regionales de registro de marcas INAPI.
- **Validadores**: Matrícula `> 0` concentrada en sedes reales de Aysén (`11101`, `11201`), ejecución presupuestaria CDPR `> 0` CLP y conteo de marcas `>= 0`.

### 3.6 CPLT Portal de Transparencia Activa Municipal (Hub IV, Nodo #17)

- **URL objetivo**: `https://www.portaltransparencia.cl` y resultados de fiscalización CPLT por municipalidad.
- **Variables extraídas**: Porcentaje de cumplimiento anual de transparencia activa (`0.0 <= cumplimiento_pct <= 100.0`) para las 10 municipalidades de la Región de Aysén (`11101` a `11402`).
- **Validadores**: Exactamente hasta 10 comunas válidas de la Región XI, valores en `[0, 100]`.

---

## 4. Flujo HITL Mensual y Auditoría Obsidian

1. En GitHub Actions (`.github/workflows/actualizacion_mensual.yml`), si `secrets.FIRECRAWL_API_KEY` está configurado, `scripts/run_monthly_update.py` inyecta la clave únicamente durante la etapa de extracción.
2. Si un conector oficial falla por `HTTP 403` o SPA/DNS y `firecrawl_bridge.is_firecrawl_configured()` es `True`, el rescate estructurado corre bajo las mismas validaciones de esquema, rango físico y compuerta `LastKnownGood`.
3. Toda corrida actualiza `data/systemic/auto_update_status.json` y `data/systemic/source_watch_report.md` dejando trazabilidad del transporte utilizado (`direct_http` vs `firecrawl_v2_json`).
4. Posteriormente, `scripts/obsidian_indicator_audit.cjs` contrasta los cambios contra `HEAD~1`, aplica los umbrales de outlier (`5%` estructural / `20%` operativo) y abre el Pull Request HITL (`data-ingest/corrida-YYYY-MM`) para revisión humana antes del merge a `main`.
