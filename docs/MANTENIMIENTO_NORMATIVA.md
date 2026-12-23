# Mantenimiento de la Capa Normativa, Actores y Evidencia (Aysén Sistémico)

Este documento describe la política realista de mantenimiento en **3 capas** para los 10 Hubs temáticos (`data/normativa/`, `docs/rag/normativa/` y la pestaña `Actores` de `index.html`), evitando automatizaciones frágiles y sin falsas promesas de refresco automático.

## Capa 1 — Leyes vigentes en BCN (automático trimestral)

- **Alcance:** 105 registros legales / **102 `bcn_id_norma` únicos** en `data/normativa/normativa_hub_01.json` a `normativa_hub_10.json`.
- **Automatización:**
  - Script: [`scripts/check_bcn_updates.py`](../scripts/check_bcn_updates.py)
  - Workflow GitHub Actions: [`.github/workflows/bcn_quarterly_check.yml`](../.github/workflows/bcn_quarterly_check.yml)
  - Frecuencia: `0 8 1 1,4,7,10 *` (día 1 de enero, abril, julio y octubre a las 08:00 UTC) + ejecución manual (`workflow_dispatch`).
- **Fuente oficial estable:** endpoint XML público de la Biblioteca del Congreso Nacional (`https://www.leychile.cl/Consulta/obtxml?opt=7&idNorma={id}`).
- **Política editorial estricta:** el workflow **nunca sobrescribe resúmenes ni archivos JSON automáticamente**. Si detecta cambios en `fecha_ultima_modificacion`, abre (o comenta) un GitHub Issue titulado `[Revisión Normativa] Reformas detectadas en BCN` listando solo las leyes modificadas y los Hubs impactados.
- **Procedimiento tras recibir un Issue:**
  1. Revisar el texto modificado en el enlace oficial `https://www.bcn.cl/leychile/navegar?idNorma={id}`.
  2. Actualizar manualmente `resumen_operativo`, `especificidad_aysen` y `ultima_modificacion_anio` en los `normativa_hub_*.json` afectados, y reflejarlo en `docs/rag/normativa/hub_*.md` y `data/normativa/mapa_actores_ui.json`.
  3. Regenerar el bundle compilado ejecutando `node scripts/build_normativa_rag_bundle.cjs`.
  4. Validar con `python tests/test_normativa_ui.py` y `python tests/test_omniroute_consultor.py`.
  5. Actualizar `data/normativa/bcn_baseline_dates.json` (si se usa línea base por fecha exacta) y cerrar el Issue.

```bash
# Prueba local sin consultar la red (solo valida lectura de 102 normas y URLs BCN)
python scripts/check_bcn_updates.py --dry-run

# Chequeo real generando reporte Markdown y JSON
python scripts/check_bcn_updates.py --output-md bcn_reformas_report.md --json-out bcn_reformas_result.json
```

## Capa 2 — Proyectos de ley en trámite (chequeo asistido semestral)

- **No se construyen *scrapers* al Congreso** debido a la inestabilidad de vistas web parlamentarias y cambios de tramitación.
- **Frecuencia:** revisión humana asistida **dos veces al año (marzo y septiembre)** para actualizar `evolucion_normativa.proyectos_en_tramite` e `evolucion_normativa.hitos_historicos` en `data/normativa/normativa_hub_*.json`.
- **Seguimiento actual (17 registros / boletines e hitos regulatorios):**

| Hub | Boletín / Referencia | Materia |
| :--- | :--- | :--- |
| I | `18491-03` | Modifica la Ley N° 20.423 (institucionalidad turística) |
| II | Agenda legislativa 2025-2026 | Reforma Ley Lafkenche (Ley 20.249 / ECMPO) y nueva Ley General de Acuicultura |
| III | Agenda MinEnergía 2025-2026 | Reforma legal de Sistemas Medianos (Arts. 173-174 LGSE) y transición energética |
| IV | `13.815-05` | Proyecto Regiones Más Fuertes (descentralización fiscal) |
| IV | Agenda constitucional/legal | Reforma o eliminación de la Delegación Presidencial Regional (DPR) |
| V | SEIA 2.0 / Reforma SMA | Modificaciones a Ley 19.300 y Ley 20.417 |
| V | Reglamentos Ley 21.770 | Implementación reglamentaria (incl. ajustes Ley 20.551) |
| VI | Reglamentos Ley 21.730 | Sistema de Seguridad Pública y coordinación con GORE |
| VI | Ajustes Ley 20.998 | Implementación operativa SSR/APR y financiamiento rural |
| VII | Proyecto Ley de Glaciares | Protección de glaciares y ambiente periglaciar |
| VII | Reglamentos Leyes 21.660 y 21.600 | Manejo sustentable de turberas e instalación regional SBAP |
| VIII | `17.003-11` | Ley Integral de Salud Mental |
| VIII | `13.863-11` | Reforma a FONASA y Plan de Salud Universal |
| IX | `12.712-24` | Nueva Ley de Patrimonio Cultural |
| IX | `16.293-24` | Sitios de Memoria en Ley N° 17.288 (CMN) |
| X | `16.821-19` (refundido con `15.869-19`) | Proyecto de Ley de Inteligencia Artificial |
| X | `17.169-04` | Financiamiento Público para la Educación Superior (FES) |

- Si un proyecto se promulga como ley en el Diario Oficial, incorporarlo a `normas_vigentes` con su `bcn_id_norma` oficial, retirarlo de `proyectos_en_tramite` y recompilar con `node scripts/build_normativa_rag_bundle.cjs`.

## Capa 3 — Estudios académicos, tercer sector y documentos internos (actualización por hito)

- **Alcance:** 69 referencias verificadas (`paper_academico`: 29, `reporte_ong_fundacion`: 17, `think_tank`: 13, `organismo_internacional`: 10) más documentos internos sin fuente pública monitoreable.
- **Tratamiento:** **acumulativo con fecha visible** (`anio` y fecha de verificación en la interfaz y en `docs/rag/normativa/`).
- **Actualización:** exclusivamente manual por hito (publicación de informes regionales relevantes, nuevos estudios revisados por pares o actualización de indicadores del Data Lake). Nunca se promete refresco automático sobre fuentes académicas ni documentos internos.
