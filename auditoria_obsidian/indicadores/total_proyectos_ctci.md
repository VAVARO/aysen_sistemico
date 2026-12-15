---
id: respaldo_indicador_total_proyectos_ctci
title: "Respaldo de Indicador — Total de Proyectos de Ciencia e Innovación (total_proyectos_ctci)"
type: respaldo_indicador
variable_clave: "total_proyectos_ctci"
tipo_dato: "numeric"
nivel_umbral: "operativo"
umbral_outlier_pct: 20
hub: "ctci"
hub_titulo: "X. CTCi e Innovación"
nodo_id: 35
unidad: "proyectos"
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

# Respaldo de Indicador: `total_proyectos_ctci`

- **Nombre**: Total de Proyectos de Ciencia e Innovación
- **Hub / Nodo**: X. CTCi e Innovación · Nodo #35
- **Umbral de outlier**: operativo (>= 20%)
- **Unidad**: proyectos
- **Fuente oficial**: Base de Datos Histórica ANID / MinCiencia OBSERVA (https://anid.cl/)
- **Frecuencia / Modo**: Anual · `curated_fallback`
- **Última auditoría**: [[corridas/corrida_2026-12-15_head_aprobado_vs_head|Corrida 2026-12-15]] · [[index_auditoria|Índice de Auditoría]]

## Alertas Activas en esta Corrida

- [ ] **[ALTA · VARIABLE_ELIMINADA]** La variable "total_proyectos_ctci" existía en el baseline y desapareció en la corrida actual. Verificar si fue renombrada o eliminada por error.

## Comparación Comunal (HEAD_APROBADO vs HEAD)

| INE | Comuna | Anterior | Actual | Delta | Delta % | Outlier |
|---|---|---|---|---|---|---|
| `11101` | Coyhaique | 102 | N/D | -102 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11102` | Lago Verde | 2 | N/D | -2 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11201` | Aysén | 31 | N/D | -31 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11202` | Cisnes | 11 | N/D | -11 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11203` | Guaitecas | 4 | N/D | -4 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11301` | Cochrane | 7 | N/D | -7 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11302` | O'Higgins | 3 | N/D | -3 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11303` | Tortel | 6 | N/D | -6 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11401` | Chile Chico | 8 | N/D | -8 | -100,0% | SI (Variable eliminada del Data Lake) |
| `11402` | Río Ibáñez | 5 | N/D | -5 | -100,0% | SI (Variable eliminada del Data Lake) |

## Historial de Corridas

- **2026-12-15** ([[corridas/corrida_2026-12-15_head_aprobado_vs_head|corrida_2026-12-15_head_aprobado_vs_head]]): estado `eliminada` · 10 comuna(s) con cambio/registro · alertas: 1.

## Revisión Humana (Notas Preservadas)

<!-- Escribe aquí tus observaciones de auditoría; este bloque se conserva automáticamente en futuras corridas. -->
- [ ] Verificado contra fuente oficial.
