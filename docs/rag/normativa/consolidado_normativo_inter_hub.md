---
id: consolidado_normativo_inter_hub
title: "Aysén Sistémico — Consolidado Maestro Inter-Hub: Marco Normativo, Gobernanza y Grafo de Actores"
type: consolidado_normativo_maestro
region: Aysén
fecha_consolidacion: "2026-12-20"
corrida: 11
version_esquema: "1.0.0"
tags:
  - aysen-sistemico
  - consolidado-maestro
  - marco-normativo
  - grafo-actores
  - gobernanza
---

# Aysén Sistémico — Consolidado Maestro Inter-Hub (Hubs I–X)

## 1. Auditoría de Integridad de los 10 Hubs

- **Hubs auditados:** 10/10 (`normativa_hub_01.json` a `normativa_hub_10.json` y `hub_01_normativa.md` a `hub_10_normativa.md`).
- **Errores de esquema, valores nulos, URLs inválidas o referencias huérfanas:** **0**.
- **Normas verificadas en BCN:** 105 registros (102 `idNorma` BCN únicos verificados).
- **Mapa de actores y relaciones:** 109 entradas de actores, 93 interacciones dirigidas y 60 instrumentos críticos.
- **Brechas y métricas:** 50 brechas *de jure* vs. *de facto* (`vacios_normativos`: 15, `centralismo`: 13, `capacidad_fiscalizadora`: 13, `superposicion_competencias`: 9) y 50 cruces explícitos con métricas locales de Aysén Sistémico.
- **Evidencia independiente verificada:** 69 referencias (`paper_academico`: 29, `reporte_ong_fundacion`: 17, `think_tank`: 13, `organismo_internacional`: 10).

## 2. Resumen Cuantitativo por Hub

| Hub | Temática | Normas BCN | Actores | Interacciones | Instrumentos | Brechas | Evidencia |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Hub I | Turismo, SNASPE, ZOIT y Conservacion | 12 | 11 | 9 | 6 | 5 | 6 |
| Hub II | Pesca, Acuicultura y Borde Costero | 11 | 12 | 10 | 6 | 5 | 7 |
| Hub III | Energia, Calefaccion (PDA) y Conectividad Digital | 10 | 9 | 8 | 6 | 5 | 7 |
| Hub IV | Gobernanza Regional, Presupuesto y Descentralizacion | 10 | 11 | 9 | 6 | 5 | 7 |
| Hub V | Economia, Inversion, Mineria y Estructura Productiva | 10 | 11 | 9 | 6 | 5 | 7 |
| Hub VI | Desarrollo Social, Vivienda, Educacion, Agua Rural y Seguridad | 11 | 11 | 9 | 6 | 5 | 7 |
| Hub VII | Biodiversidad, Aguas, Glaciares, Cambio Climatico y Riesgos | 10 | 11 | 9 | 6 | 5 | 7 |
| Hub VIII | Salud, Red Asistencial y Determinantes Territoriales | 11 | 11 | 10 | 6 | 5 | 7 |
| Hub IX | Cultura, Patrimonio, Pueblos Originarios y Medios | 10 | 11 | 10 | 6 | 5 | 7 |
| Hub X | Ciencia, Tecnología, Conocimiento e Innovación (CTCi) y Educación Superior | 10 | 11 | 10 | 6 | 5 | 7 |

## 3. Grafo Transversal de Actores Multi-Hub

| Actor Canónico | Escala | Hubs Presentes | Centralidad | Roles Consolidados |
| --- | --- | --- | --- | --- |
| [GORE Aysén](https://www.goreaysen.cl/) — Gobierno Regional de Aysén y Consejo Regional (GORE / CORE) | `regional_aysen` | I, II, III, IV, V, VII, VIII, IX, X | 9 Hubs | actor_territorial_social, ejecutor_inversion, permisologia_habilitante, rector_politica |
| [Municipios Aysén](https://www.goreaysen.cl/) — 10 Municipalidades de la Región de Aysén (AREMU) | `provincial_comunal` | I, III, IV, VI, VII, IX | 6 Hubs | actor_territorial_social, ejecutor_inversion, permisologia_habilitante |
| [CIEP](https://ciep.cl/inicio/) — Centro de Investigación en Ecosistemas de la Patagonia | `academia_tercer_sector` | I, III, VII, IX, X | 5 Hubs | conocimiento_incidencia, ejecutor_inversion |
| [SMA Aysén](https://portal.sma.gob.cl/) — Superintendencia del Medio Ambiente (Oficina Regional Aysén) | `regional_aysen` | I, II, III, V, VII | 5 Hubs | ejecutor_inversion, fiscalizador_sancionador, permisologia_habilitante, rector_politica |
| [Terram / FIMA / WWF](https://www.terram.cl/) — ONGs Ambientales y de Derechos (Fundación Terram, FIMA, WWF, CODESA) | `academia_tercer_sector` | I, II, V, VII | 4 Hubs | actor_territorial_social, conocimiento_incidencia |
| [UAysén](https://www.uaysen.cl/) — Universidad de Aysén | `academia_tercer_sector` | III, VIII, IX, X | 4 Hubs | actor_territorial_social, conocimiento_incidencia, ejecutor_inversion |
| [CGR Aysén](https://www.contraloria.cl/) — Contraloría General de la República (Contraloría Regional Aysén) | `regional_aysen` | II, IV, VIII | 3 Hubs | contralor_judicial, fiscalizador_sancionador |
| [MMA / SBAP](https://mma.gob.cl/) — Ministerio del Medio Ambiente y Servicio de Biodiversidad y Áreas Protegidas | `regional_aysen` | I, III, VII | 3 Hubs | ejecutor_inversion, fiscalizador_sancionador, permisologia_habilitante, rector_politica |
| [SEA / COEVA Aysén](https://www.sea.gob.cl/) — Servicio de Evaluación Ambiental y COEVA Aysén | `regional_aysen` | I, II, V | 3 Hubs | fiscalizador_sancionador, permisologia_habilitante, rector_politica |
| [3° Tribunal Ambiental](https://3ta.cl/) — Tercer Tribunal Ambiental (Sede Valdivia, Jurisdicción Aysén) | `nacional` | II, VII | 2 Hubs | contralor_judicial |
| [CONADI Aysén](https://siic.conadi.cl/) — Corporación Nacional de Desarrollo Indígena (Oficina Coyhaique) | `regional_aysen` | II, IX | 2 Hubs | ejecutor_inversion, permisologia_habilitante |
| [CONAF Aysén](https://www.conaf.cl/) — Corporación Nacional Forestal (CONAF Aysén) | `regional_aysen` | I, VII | 2 Hubs | ejecutor_inversion, fiscalizador_sancionador, permisologia_habilitante |
| [CORFO / CDPR](https://www.corfo.cl/) — Corporación de Fomento de la Producción / CDPR Aysén | `regional_aysen` | V, X | 2 Hubs | ejecutor_inversion, rector_politica |
| [IFOP](https://www.ifop.cl/) — Instituto de Fomento Pesquero (Sede Puerto Aysén) | `regional_aysen` | II, X | 2 Hubs | conocimiento_incidencia, ejecutor_inversion, rector_politica |
| [MINVU / SERVIU](https://www.minvu.gob.cl/) — Ministerio de Vivienda y Urbanismo / SERVIU Aysén | `regional_aysen` | IV, VI | 2 Hubs | ejecutor_inversion, permisologia_habilitante, rector_politica |
| [SEREMI Salud Aysén](https://www.gob.cl/ministerios/ministerio-de-salud/) — SEREMI de Salud de Aysén | `regional_aysen` | III, VIII | 2 Hubs | ejecutor_inversion, fiscalizador_sancionador, permisologia_habilitante, rector_politica |
| [SERNAGEOMIN](https://www.sernageomin.cl/) — Servicio Nacional de Geología y Minería (Oficina Coyhaique / RNVV) | `regional_aysen` | V, VII | 2 Hubs | conocimiento_incidencia, fiscalizador_sancionador, permisologia_habilitante |
| [DPR / DPP Aysén](https://dplaysen.dpp.gob.cl/) — Delegación Presidencial Regional y Delegaciones Provinciales de Aysén | `regional_aysen` | IV | 1 Hubs | fiscalizador_sancionador, rector_politica |

### Principales Aristas Inter-Hub Verificadas

- **`CAN_TERRAM_ONG` -> `CAN_SMA`** (Hubs II, V · `conflicto_o_tension, evidencia_e_incidencia`): [Hub II] Aporta evidencia cientifica sobre impactos en fiordos y areas protegidas y fiscaliza publicamente sobreproduccion y procesos de caducidad; [Hub V] Denuncia elusion y prospecciones mineras irregulares (Cerro Bayo) y exige reformas a la SMA y garantias de no regresion frente a la Ley 21.770
- **`CAN_3TA` -> `CAN_SMA`** (Hubs VII · `apela_o_revisa`): [Hub VII] Revisa desde Valdivia la legalidad de sanciones de la SMA, resoluciones del SEA/MMA (humedales urbanos) y resuelve demandas por dano ambiental en Aysen
- **`CAN_CGR` -> `CAN_GORE_AYSEN`** (Hubs IV · `fiscaliza`): [Hub IV] Ejerce toma de razon de resoluciones y convenios de transferencia FNDR, audita ejecucion presupuestaria y fiscaliza instrumentos normativos (como el PRICA oct. 2026)
- **`CAN_CIEP` -> `CAN_GORE_AYSEN`** (Hubs I · `evidencia_e_incidencia`): [Hub I] Produce evidencia cientifica sobre capacidad de carga, transicion rural, turismo cientifico y gobernanza de areas protegidas que alimenta decisiones regionales
- **`CAN_CIEP` -> `CAN_MMA_SBAP`** (Hubs III · `evidencia_e_incidencia`): [Hub III] Evalua el impacto epidemiologico del recambio de calefactores en MP2,5 y urgencias respiratorias en Coyhaique
- **`CAN_CIEP` -> `CAN_SEREMI_SALUD`** (Hubs III · `evidencia_e_incidencia`): [Hub III] Evalua el impacto epidemiologico del recambio de calefactores en MP2,5 y urgencias respiratorias en Coyhaique
- **`CAN_CIEP` -> `CAN_SMA`** (Hubs III · `evidencia_e_incidencia`): [Hub III] Evalua el impacto epidemiologico del recambio de calefactores en MP2,5 y urgencias respiratorias en Coyhaique
- **`CAN_CONADI` -> `CAN_GORE_AYSEN`** (Hubs II · `consulta_vinculante`): [Hub II] Emite el informe de acreditacion de uso consuetudinario que habilita la votacion de solicitudes ECMPO ante la CRUBC Aysen
- **`CAN_CORFO` -> `CAN_UAYSEN`** (Hubs X · `financia`): [Hub X] Cofinanciamiento GORE Aysén por $3.747M a 3 años para el FIUT Etapa 2, cartera FIC-R ($800M UAysén 2023) y Basal GORE CIEP (>$1.599M en 2026)
- **`CAN_GORE_AYSEN` -> `CAN_DPR`** (Hubs IV · `conflicto_o_tension`): [Hub IV] Tension estructural de competencias entre el Gobernador Regional electo (FNDR y planificacion) y la DPR designada (coordinacion de SEREMIs que ejecutan $395.000 M$ sectoriales)
- **`CAN_GORE_AYSEN` -> `CAN_MUNICIPIOS`** (Hubs IV · `financia`): [Hub IV] Aprueba en el CORE y transfiere recursos FNDR, FRIL y cartera PNZE para infraestructura comunal una vez obtenida la RS o elegibilidad tecnica
- **`CAN_GORE_AYSEN` -> `CAN_UAYSEN`** (Hubs X · `financia`): [Hub X] Cofinanciamiento GORE Aysén por $3.747M a 3 años para el FIUT Etapa 2, cartera FIC-R ($800M UAysén 2023) y Basal GORE CIEP (>$1.599M en 2026)
- **`CAN_MMA_SBAP` -> `CAN_CONAF`** (Hubs I · `coordina_o_comite`): [Hub I] Traspaso institucional progresivo de las 19 unidades SNASPE, planes de manejo y dotacion de guardaparques desde CONAF al SBAP hacia marzo de 2027
- **`CAN_MMA_SBAP` -> `CAN_GORE_AYSEN`** (Hubs VII · `coordina_o_comite`): [Hub VII] Articula el CORECC Aysen para elaborar el PARCC y apoya a los 10 municipios en sus Planes de Accion Comunal de Cambio Climatico (PACCC) y humedales urbanos
- **`CAN_MMA_SBAP` -> `CAN_MUNICIPIOS`** (Hubs VII · `coordina_o_comite`): [Hub VII] Articula el CORECC Aysen para elaborar el PARCC y apoya a los 10 municipios en sus Planes de Accion Comunal de Cambio Climatico (PACCC) y humedales urbanos
- **`CAN_MUNICIPIOS` -> `CAN_CONAF`** (Hubs I · `conflicto_o_tension`): [Hub I] Tension entre restricciones de conservacion (reclasificacion de reservas a parques, regulacion de uso publico) y expectativas locales de acceso, ganaderia y desarrollo economico
- **`CAN_SMA` -> `CAN_GORE_AYSEN`** (Hubs VII · `fiscaliza`): [Hub VII] Fiscaliza medidas de planes de descontaminacion (97 episodios GEC Coyhaique en 2026) y cumplimiento de normas ambientales con brecha de estaciones en 8 comunas
- **`CAN_SMA` -> `CAN_MUNICIPIOS`** (Hubs VII · `fiscaliza`): [Hub VII] Fiscaliza medidas de planes de descontaminacion (97 episodios GEC Coyhaique en 2026) y cumplimiento de normas ambientales con brecha de estaciones en 8 comunas
- **`CAN_TERRAM_ONG` -> `CAN_CONAF`** (Hubs VII · `evidencia_e_incidencia`): [Hub VII] Co-disena la Hoja de Ruta de Turberas (base de la Ley 21.660) y la Estrategia Macrozonal de Control de Vison (WCS/SAG/Island Conservation ago. 2026)
- **`CAN_TERRAM_ONG` -> `CAN_SEA`** (Hubs II · `evidencia_e_incidencia`): [Hub II] Aporta evidencia cientifica sobre impactos en fiordos y areas protegidas y fiscaliza publicamente sobreproduccion y procesos de caducidad

## 4. Normas BCN Transversales (Multi-Hub)

- **[21.600 — Ley SBAP (Biodiversidad y Areas Protegidas)](https://www.bcn.cl/leychile/navegar?idNorma=1195666)** (`idNorma=1195666`, estado `en_transicion`): presente en Hubs I, II, VII.
- **[19.300 — Ley de Bases del Medio Ambiente (SEIA)](https://www.bcn.cl/leychile/navegar?idNorma=30667)** (`idNorma=30667`, estado `vigente`): presente en Hubs I, V.

## 5. Cinco Patrones Estructurales de Gobernanza en Aysén

### PAT_01 — Centralismo normativo y de permisos frente a escala demográfica extrema (Hubs I, II, III, IV, V, VIII, IX, X)
Decisiones críticas sobre concesiones marítimas (SSFFAA), monumentos (CMN), energía (CNE/tarificación Sistemas Medianos), acreditación y presupuesto (DIPRES) se resuelven en Santiago bajo estándares homogéneos que castigan la dispersión de 100.745 habitantes en 108.494 km2.

### PAT_02 — Asimetría entre expansión de mandatos legales y capacidad fiscalizadora en terreno (Hubs I, II, III, V, VI, VII, VIII)
Leyes recientes (SBAP 21.600, Cambio Climático 21.455, Reforma Código de Aguas 21.435, Seguridad Pública 21.730, Cierre de Faenas 20.551) amplían exigencias de fiscalización sobre SMA, DGA, SERNAPESCA, SERNAGEOMIN y SEREMI Salud con dotaciones locales mínimas frente a fiordos, canales y 51% del territorio bajo SNASPE.

### PAT_03 — Dependencia financiera estructural del GORE Aysén como compensador multisectorial (Hubs I, II, III, IV, V, VII, VIII, IX, X)
El GORE Aysén aparece en 9 de los 10 Hubs: cofinancia infraestructura hospitalaria ($195.000M), ciencia estructural (FIUT $3.747M y Basal CIEP), innovación productiva (CDPR CORFO y Plan Aysén Azul), cultura (FNDR 8% $5.681M) y subsidios de zonas extremas (PNZE DS 43/2023), supliendo vacíos de mercado y de inversión sectorial.

### PAT_04 — Superposición de competencias en borde costero, aguas, áreas protegidas y emergencias (Hubs I, II, IV, VI, VII, VIII, IX)
En el litoral y cuencas convergen sin ventanilla única SUBPESCA, SSFFAA, DIRECTEMAR, CONADI (ECMPO), SBAP/CONAF, DGA y CRUBC, mientras en salud insular Melinka depende operativamente de SAMU Reloncaví (Los Lagos) y en riesgo volcánico/glaciar las alertas se articulan desde el OVDAS en Temuco.

### PAT_05 — Brecha de implementación de derechos exigibles (salud mental, agua rural, consulta indígena y pluralismo) (Hubs II, VI, VIII, IX, X)
Existen marcos garantistas de jure (GES, Ley 21.331 Salud Mental, Ley 20.998 SSR, Convenio 169 OIT, Ley 19.733 Prensa) que chocan de facto con el suicidio #1 de Chile (19,9/100k), falta de plantas de tratamiento rurales, ausencia de Dirección Regional CONADI plena, desiertos informativos y solo 17 estudiantes de postgrado en la región.

