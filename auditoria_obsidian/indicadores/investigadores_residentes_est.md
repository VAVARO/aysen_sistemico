---
id: respaldo_indicador_investigadores_residentes_est
title: "Respaldo de Indicador — Investigadores Residentes en Aysén (investigadores_residentes_est)"
type: respaldo_indicador
variable_clave: "investigadores_residentes_est"
tipo_dato: "numeric"
nivel_umbral: "operativo"
umbral_outlier_pct: 20
hub: "ctci"
hub_titulo: "X. CTCi e Innovación"
nodo_id: 36
unidad: "investigadores"
en_lexico_oficial: true
ultimo_estado: "eliminada"
requiere_verificacion: true
ultima_corrida: "2026-12-15"
tags:
  - aysen-sistemico
  - respaldo-indicador
  - estado-eliminada
  - requiere-verificacion
---

# Respaldo de Indicador: `investigadores_residentes_est`

- **Nombre**: Investigadores Residentes en Aysén
- **Hub / Nodo**: X. CTCi e Innovación · Nodo #36
- **Umbral de outlier**: operativo (>= 20%)
- **Unidad**: investigadores
- **Fuente oficial**: Ministerio de Ciencia / OBSERVA / ANID (https://observa.minciencia.gob.cl/)
- **Frecuencia / Modo**: Continuo · `curated_fallback`
- **Última auditoría**: [[corridas/corrida_2026-12-15_head_aprobado_vs_head|Corrida 2026-12-15]] · [[index_auditoria|Índice de Auditoría]]

## Alertas Activas en esta Corrida

- [ ] **[ALTA · VARIABLE_ELIMINADA]** La variable "investigadores_residentes_est" existía en el baseline y desapareció en la corrida actual. Verificar si fue renombrada o eliminada por error.

## Comparación Comunal (HEAD_APROBADO vs HEAD)

| INE | Comuna | Anterior | Actual | Delta | Delta % | Outlier |
|---|---|---|---|---|---|---|
| `11101` | Coyhaique | 91 | N/D | -91 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11102` | Lago Verde | 1 | N/D | -1 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11201` | Aysén | 14 | N/D | -14 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11202` | Cisnes | 4 | N/D | -4 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11203` | Guaitecas | 2 | N/D | -2 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11301` | Cochrane | 3 | N/D | -3 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11302` | O'Higgins | 1 | N/D | -1 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11303` | Tortel | 3 | N/D | -3 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11401` | Chile Chico | 3 | N/D | -3 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11402` | Río Ibáñez | 2 | N/D | -2 | -100,0% | SI (Variable eliminada del Data Lake) |

## Historial de Corridas

- **2026-12-15** ([[corridas/corrida_2026-12-15_head_aprobado_vs_head|corrida_2026-12-15_head_aprobado_vs_head]]): estado `eliminada` · 10 comuna(s) con cambio/registro · alertas: 1.

## Revisión Humana (Notas Preservadas)

<!-- Escribe aquí tus observaciones de auditoría; este bloque se conserva automáticamente en futuras corridas. -->
- [ ] Verificado contra fuente oficial.
