---
id: auditoria_corrida_2027-01-01_head_aprobado_vs_head
title: "Auditoría de Corrida — 2027-01-01 (HEAD_APROBADO vs HEAD)"
type: auditoria_corrida
fecha: "2027-01-01"
baseline: "HEAD_APROBADO"
actual: "HEAD"
semaforo: "ROJO"
total_indicadores: 250
modificados: 0
agregados: 5
eliminados: 5
sin_cambios: 245
alertas_alta: 5
alertas_media: 1
conectores_live_api: 5
conectores_fallback: 7
etapas_restauradas: 0
umbral_outlier_operativo_pct: 20
umbral_outlier_estructural_pct: 5
estado_revision_humana: "pendiente"
tags:
  - aysen-sistemico
  - auditoria-indicadores
  - semaforo-rojo
---

# Auditoría de Corrida de Indicadores — 2027-01-01

Comparación determinista: `HEAD_APROBADO` -> `HEAD` · Semáforo de revisión: **ROJO**.
Índice maestro: [[index_auditoria|Índice de Auditoría de Indicadores]].

## 1. Revisión Rápida (5 Minutos)

| Dimensión de Control | Resultado | Señal |
|---|---|---|
| Indicadores comunales evaluados | 250 actuales (250 en baseline) | 0 modificados · 5 agregados · 5 eliminados · 245 sin cambios |
| Umbrales de salto brusco | Estructural >= 5% · Operativo >= 20% | + transiciones 0/nulo y cambios de signo |
| Alertas para revisión humana | 6 (5 ALTA · 1 MEDIA) | Requiere cierre humano antes de merge a `main` si semáforo != VERDE |
| Salud de conectores automáticos | 5 live_api · 7 curated_fallback | 0 etapa(s) restaurada(s) · Última corrida API: `2027-01-01T17:12:33+00:00` |

### Checklist de Cierre Humano
- [ ] Revisar logs de GitHub Actions (`actualizacion_mensual.yml` / `verificacion.yml`) sin errores bloqueantes.
- [ ] Confirmar cobertura esperada de indicadores y conectores en `curated_fallback`.
- [ ] Validar cada outlier o variable nueva listada en la Sección 2 antes de aprobar el PR.
- [ ] Ejecutar `node scripts/obsidian_indicator_audit.cjs --approve-latest --sync-to-vault` para aprobar y fijar el nuevo baseline.

## 2. Qué Requiere Verificación Humana

- [ ] **[ALTA · VARIABLE_ELIMINADA]** [[indicadores/cajavecina_puntos_n|cajavecina_puntos_n]] (V. Economía, Inversión y Suelo): La variable "cajavecina_puntos_n" existía en el baseline y desapareció en la corrida actual. Verificar si fue renombrada o eliminada por error.
- [ ] **[ALTA · VARIABLE_ELIMINADA]** [[indicadores/investigadores_residentes_est|investigadores_residentes_est]] (X. CTCi e Innovación): La variable "investigadores_residentes_est" existía en el baseline y desapareció en la corrida actual. Verificar si fue renombrada o eliminada por error.
- [ ] **[ALTA · VARIABLE_ELIMINADA]** [[indicadores/monto_anid_acumulado_mclp|monto_anid_acumulado_mclp]] (X. CTCi e Innovación): La variable "monto_anid_acumulado_mclp" existía en el baseline y desapareció en la corrida actual. Verificar si fue renombrada o eliminada por error.
- [ ] **[ALTA · VARIABLE_ELIMINADA]** [[indicadores/monto_corfo_innova_mclp|monto_corfo_innova_mclp]] (X. CTCi e Innovación): La variable "monto_corfo_innova_mclp" existía en el baseline y desapareció en la corrida actual. Verificar si fue renombrada o eliminada por error.
- [ ] **[ALTA · VARIABLE_ELIMINADA]** [[indicadores/total_proyectos_ctci|total_proyectos_ctci]] (X. CTCi e Innovación): La variable "total_proyectos_ctci" existía en el baseline y desapareció en la corrida actual. Verificar si fue renombrada o eliminada por error.
- [ ] **[MEDIA · CONECTOR_FALLBACK]** `pipeline_ingesta` (Infraestructura / Ingesta): 7 conector(es) operaron en curated_fallback: cne_combustibles, cne_energia, subpesca, bbnn, conaf, sinca, dga_hidrologia. Los datos previos se conservaron, pero conviene verificar si hubo actualización oficial pendiente.

## 3. Qué Cambió en esta Corrida (Indicadores Comunales)

### 3.2 Indicadores Agregados (5)

| Indicador | Tipo | Hub | Comunas con valor != 0 | En léxico oficial | Respaldo |
|---|---|---|---|---|---|
| `innovacion_corfo_mclp` | numeric | X. CTCi e Innovación | 10 / 10 | SI | [[indicadores/innovacion_corfo_mclp|Ficha]] |
| `investigadores_residentes` | numeric | X. CTCi e Innovación | 10 / 10 | SI | [[indicadores/investigadores_residentes|Ficha]] |
| `monto_anid_mclp` | numeric | X. CTCi e Innovación | 10 / 10 | SI | [[indicadores/monto_anid_mclp|Ficha]] |
| `proyectos_ctci_total` | numeric | X. CTCi e Innovación | 10 / 10 | SI | [[indicadores/proyectos_ctci_total|Ficha]] |
| `puntos_cajavecina_bancoestado` | numeric | V. Economía, Inversión y Suelo | 10 / 10 | SI | [[indicadores/puntos_cajavecina_bancoestado|Ficha]] |

### 3.3 Indicadores Eliminados (5)

| Indicador | Tipo | Hub | Acción requerida | Respaldo |
|---|---|---|---|---|
| `cajavecina_puntos_n` | numeric | V. Economía, Inversión y Suelo | Confirmar si fue renombrado o eliminado por error | [[indicadores/cajavecina_puntos_n|Ficha]] |
| `investigadores_residentes_est` | numeric | X. CTCi e Innovación | Confirmar si fue renombrado o eliminado por error | [[indicadores/investigadores_residentes_est|Ficha]] |
| `monto_anid_acumulado_mclp` | numeric | X. CTCi e Innovación | Confirmar si fue renombrado o eliminado por error | [[indicadores/monto_anid_acumulado_mclp|Ficha]] |
| `monto_corfo_innova_mclp` | numeric | X. CTCi e Innovación | Confirmar si fue renombrado o eliminado por error | [[indicadores/monto_corfo_innova_mclp|Ficha]] |
| `total_proyectos_ctci` | numeric | X. CTCi e Innovación | Confirmar si fue renombrado o eliminado por error | [[indicadores/total_proyectos_ctci|Ficha]] |

## 4. Qué Quedó Igual (Resumen por 10 Hubs Canónicos)

**245 indicadores comunales** mantuvieron valores idénticos en las 10 comunas de Aysén. No se generan fichas individuales vacías para evitar ruido en el grafo de Obsidian.

| Hub Canónico | Indicadores sin cambios |
|---|---|
| I. Turismo y Áreas Silvestres | 31 |
| II. Pesca, Acuicultura y Mar | 23 |
| III. Energía y Telecomunicaciones | 28 |
| IV. Gobernanza y Finanzas | 45 |
| IX. Cultura y Patrimonio | 16 |
| V. Economía, Inversión y Suelo | 20 |
| VI. Demografía, Educación y Sociedad | 36 |
| VII. Biodiversidad, Clima y Riesgos | 16 |
| VIII. Salud | 20 |
| X. CTCi e Innovación | 10 |

## 5. Cobertura Extendida (Barrios ACS, Holdings, Padrón SUBPESCA y Series Anuales)

| Ámbito Estructural | Series/Métricas Actuales | Modificadas | Agregadas | Eliminadas | Sin cambios |
|---|---|---|---|---|---|
| Barrios ACS (N=18) | 8 | 0 | 0 | 0 | 8 |
| Unidades SNASPE (N=19) | 6 | 0 | 0 | 0 | 6 |
| Holdings Salmoneros (N=13) | 7 | 0 | 0 | 0 | 7 |
| Invariantes Padrón SUBPESCA | 5 | 0 | 0 | 0 | 5 |
| Series Anuales (Último Corte) | 67 | 0 | 0 | 0 | 67 |
| Centrales Eléctricas CNE (MW) | 1 | 0 | 0 | 0 | 1 |

## 6. Detalle de Conectores en `curated_fallback`

| Conector | Modo | HTTP | Nodos | Motivo registrado |
|---|---|---|---|---|
| `cne_combustibles` | `curated_fallback` | N/A | #13 | CKAN package_search no respondio 200 (URLError: <urlopen error [Errno -2] Name or service not known>) |
| `cne_energia` | `curated_fallback` | N/A | #11 | CKAN package_search no respondio 200 (URLError: <urlopen error [Errno -2] Name or service not known>) |
| `subpesca` | `curated_fallback` | N/A | #6 | 2 candidato(s) fallaron: sin respuesta / sin respuesta |
| `bbnn` | `curated_fallback` | N/A | #22 | 2 candidato(s) fallaron: 404 / sin respuesta |
| `conaf` | `curated_fallback` | N/A | #27 | 2 candidato(s) fallaron: 404 / sin respuesta |
| `sinca` | `curated_fallback` | 403 | #30 | SINCA no respondio 200 (HTTP 403 Forbidden) |
| `dga_hidrologia` | `curated_fallback` | 404 | #30 | DGA Hidro no respondio 200 (HTTP 404 Not Found) |

