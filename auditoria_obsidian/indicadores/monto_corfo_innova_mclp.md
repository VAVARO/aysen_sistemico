---
id: respaldo_indicador_monto_corfo_innova_mclp
title: "Respaldo de Indicador — Financiamiento CORFO Innovación (monto_corfo_innova_mclp)"
type: respaldo_indicador
variable_clave: "monto_corfo_innova_mclp"
tipo_dato: "numeric"
nivel_umbral: "operativo"
umbral_outlier_pct: 20
hub: "ctci"
hub_titulo: "X. CTCi e Innovación"
nodo_id: 37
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

# Respaldo de Indicador: `monto_corfo_innova_mclp`

- **Nombre**: Financiamiento CORFO Innovación
- **Hub / Nodo**: X. CTCi e Innovación · Nodo #37
- **Umbral de outlier**: operativo (>= 20%)
- **Unidad**: M$ CLP
- **Fuente oficial**: CORFO DataInnovación / FIA / MinCiencia (https://datainnovacion.corfo.cl/)
- **Frecuencia / Modo**: Anual · `curated_fallback`
- **Última auditoría**: [[corridas/corrida_2026-12-15_head_aprobado_vs_head|Corrida 2026-12-15]] · [[index_auditoria|Índice de Auditoría]]

## Alertas Activas en esta Corrida

- [ ] **[ALTA · VARIABLE_ELIMINADA]** La variable "monto_corfo_innova_mclp" existía en el baseline y desapareció en la corrida actual. Verificar si fue renombrada o eliminada por error.

## Comparación Comunal (HEAD_APROBADO vs HEAD)

| INE | Comuna | Anterior | Actual | Delta | Delta % | Outlier |
|---|---|---|---|---|---|---|
| `11101` | Coyhaique | 4.120 | N/D | -4.120 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11102` | Lago Verde | 30 | N/D | -30 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11201` | Aysén | 2.150 | N/D | -2.150 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11202` | Cisnes | 680 | N/D | -680 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11203` | Guaitecas | 140 | N/D | -140 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11301` | Cochrane | 410 | N/D | -410 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11302` | O'Higgins | 50 | N/D | -50 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11303` | Tortel | 180 | N/D | -180 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11401` | Chile Chico | 580 | N/D | -580 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11402` | Río Ibáñez | 110 | N/D | -110 | -100,0% | SI (Variable eliminada del Data Lake) |

## Historial de Corridas

- **2026-12-15** ([[corridas/corrida_2026-12-15_head_aprobado_vs_head|corrida_2026-12-15_head_aprobado_vs_head]]): estado `eliminada` · 10 comuna(s) con cambio/registro · alertas: 1.

## Revisión Humana (Notas Preservadas)

<!-- Escribe aquí tus observaciones de auditoría; este bloque se conserva automáticamente en futuras corridas. -->
- [ ] Verificado contra fuente oficial.
