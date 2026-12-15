---
id: respaldo_indicador_monto_anid_acumulado_mclp
title: "Respaldo de Indicador — Financiamiento ANID Adjudicado (monto_anid_acumulado_mclp)"
type: respaldo_indicador
variable_clave: "monto_anid_acumulado_mclp"
tipo_dato: "numeric"
nivel_umbral: "operativo"
umbral_outlier_pct: 20
hub: "ctci"
hub_titulo: "X. CTCi e Innovación"
nodo_id: 35
unidad: "M$ CLP"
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

# Respaldo de Indicador: `monto_anid_acumulado_mclp`

- **Nombre**: Financiamiento ANID Adjudicado
- **Hub / Nodo**: X. CTCi e Innovación · Nodo #35
- **Umbral de outlier**: operativo (>= 20%)
- **Unidad**: M$ CLP
- **Fuente oficial**: Base de Datos Histórica ANID / MinCiencia OBSERVA (https://anid.cl/)
- **Frecuencia / Modo**: Anual · `curated_fallback`
- **Última auditoría**: [[corridas/corrida_2026-12-15_head_aprobado_vs_head|Corrida 2026-12-15]] · [[index_auditoria|Índice de Auditoría]]

## Alertas Activas en esta Corrida

- [ ] **[ALTA · VARIABLE_ELIMINADA]** La variable "monto_anid_acumulado_mclp" existía en el baseline y desapareció en la corrida actual. Verificar si fue renombrada o eliminada por error.

## Comparación Comunal (HEAD_APROBADO vs HEAD)

| INE | Comuna | Anterior | Actual | Delta | Delta % | Outlier |
|---|---|---|---|---|---|---|
| `11101` | Coyhaique | 11.850,5 | N/D | -11.850,5 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11102` | Lago Verde | 45 | N/D | -45 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11201` | Aysén | 2.450 | N/D | -2.450 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11202` | Cisnes | 680 | N/D | -680 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11203` | Guaitecas | 280 | N/D | -280 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11301` | Cochrane | 460 | N/D | -460 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11302` | O'Higgins | 190 | N/D | -190 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11303` | Tortel | 361,3 | N/D | -361,3 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11401` | Chile Chico | 490 | N/D | -490 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11402` | Río Ibáñez | 520 | N/D | -520 | -100,0% | SI (Variable eliminada del Data Lake) |

## Historial de Corridas

- **2026-12-15** ([[corridas/corrida_2026-12-15_head_aprobado_vs_head|corrida_2026-12-15_head_aprobado_vs_head]]): estado `eliminada` · 10 comuna(s) con cambio/registro · alertas: 1.

## Revisión Humana (Notas Preservadas)

<!-- Escribe aquí tus observaciones de auditoría; este bloque se conserva automáticamente en futuras corridas. -->
- [ ] Verificado contra fuente oficial.
