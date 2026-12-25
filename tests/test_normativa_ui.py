#!/usr/bin/env python3
"""
tests/test_normativa_ui.py
==========================
Suite de verificacion para la capa normativa, mapa de actores, glosario global
y monitoreo trimestral BCN de Aysen Sistemico.
"""

import glob
import json
import os
import re
import subprocess
import unittest

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
NORM_DIR = os.path.join(ROOT_DIR, "data", "normativa")
RAG_DIR = os.path.join(ROOT_DIR, "docs", "rag", "normativa")
EMOJI_PATTERN = re.compile(r"[\U00010000-\U0010ffff]", flags=re.UNICODE)


def find_nulls(obj, path=""):
    nulls = []
    if obj is None:
        nulls.append(path)
    elif isinstance(obj, dict):
        for k, v in obj.items():
            nulls.extend(find_nulls(v, f"{path}.{k}"))
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            nulls.extend(find_nulls(v, f"{path}[{i}]"))
    return nulls


class TestNormativaUI(unittest.TestCase):
    def setUp(self):
        with open(os.path.join(NORM_DIR, "glosario_siglas_aysen.json"), encoding="utf-8") as f:
            self.glosario = json.load(f)
        with open(os.path.join(NORM_DIR, "mapa_actores_ui.json"), encoding="utf-8") as f:
            self.mapa = json.load(f)
        with open(os.path.join(NORM_DIR, "normativa_consolidado_maestro_aysen.json"), encoding="utf-8") as f:
            self.consolidado = json.load(f)
        self.hub_files = sorted(glob.glob(os.path.join(NORM_DIR, "normativa_hub_*.json")))
        self.hubs = []
        for fp in self.hub_files:
            with open(fp, encoding="utf-8") as f:
                self.hubs.append(json.load(f))

    def test_01_paquete_archivos_completos_y_conteos(self):
        self.assertEqual(len(self.hub_files), 10, "Deben existir 10 normativa_hub_*.json")
        md_files = sorted(glob.glob(os.path.join(RAG_DIR, "*.md")))
        self.assertEqual(len(md_files), 11, "Deben existir 11 documentos Markdown en docs/rag/normativa/")
        self.assertEqual(len(self.glosario.get("entradas", [])), 101, "Glosario debe tener 101 siglas")
        self.assertEqual(len(self.mapa.get("hubs", [])), 10, "mapa_actores_ui debe tener 10 hubs")

        total_laws = sum(len(h.get("normas_vigentes", [])) for h in self.hubs)
        unique_ids = {
            str(n["bcn_id_norma"])
            for h in self.hubs
            for n in h.get("normas_vigentes", [])
            if n.get("bcn_id_norma")
        }
        total_actors = sum(len(h.get("nodos", [])) for h in self.mapa.get("hubs", []))
        total_edges = sum(len(h.get("aristas", [])) for h in self.mapa.get("hubs", []))
        total_gaps = sum(len(h.get("ley_vs_practica", [])) for h in self.mapa.get("hubs", []))
        total_studies = sum(len(h.get("fuentes_estudios", [])) for h in self.mapa.get("hubs", []))

        self.assertEqual(total_laws, 105)
        self.assertEqual(len(unique_ids), 102)
        self.assertEqual(total_actors, 109)
        self.assertEqual(total_edges, 93)
        self.assertEqual(total_gaps, 50)
        self.assertEqual(total_studies, 69)

    def test_02_cero_valores_nulos_en_todos_los_json(self):
        all_json_files = sorted(glob.glob(os.path.join(NORM_DIR, "*.json")))
        self.assertGreaterEqual(len(all_json_files), 13)
        for fp in all_json_files:
            with open(fp, encoding="utf-8") as f:
                data = json.load(f)
            nulls = find_nulls(data)
            self.assertEqual(len(nulls), 0, f"Valores null detectados en {os.path.basename(fp)}: {nulls[:5]}")

    def test_03_ningun_nodo_muestra_sigla_pura_ni_truncamiento(self):
        for h in self.mapa.get("hubs", []):
            for n in h.get("nodos", []):
                nc = str(n.get("nombre_corto") or "").strip()
                sigla = str(n.get("sigla") or "").strip()
                self.assertTrue(len(nc) >= 10, f"nombre_corto muy corto en {h['hub_id']}/{n['id']}: {nc!r}")
                if re.fullmatch(r"[A-Z0-9/\s\-]+", sigla):
                    self.assertNotEqual(nc.upper(), sigla.upper(), f"nombre_corto es sigla pura en {h['hub_id']}/{n['id']}: {nc!r}")
                self.assertIsNone(re.fullmatch(r"[A-Z0-9/\s\-]+", nc), f"nombre_corto en MAYUSCULAS puras: {nc!r}")
                self.assertFalse(nc.endswith((" de", " y", " del", ",")), f"nombre_corto truncado en {h['hub_id']}/{n['id']}: {nc!r}")

        for n in self.mapa.get("vista_regional", {}).get("nodos", []):
            nc = str(n.get("nombre_corto") or "").strip()
            self.assertTrue(len(nc) >= 10, f"nombre_corto regional muy corto: {nc!r}")
            self.assertIsNone(re.fullmatch(r"[A-Z0-9/\s\-]+", nc), f"nombre_corto regional es sigla pura: {nc!r}")

    def test_04_todas_las_urls_bcn_son_oficiales(self):
        for fp, h in zip(self.hub_files, self.hubs):
            for n in h.get("normas_vigentes", []):
                url = str(n.get("url_bcn") or "")
                self.assertTrue(
                    url.startswith("https://www.bcn.cl/leychile/"),
                    f"URL BCN invalida en {os.path.basename(fp)}: {url}",
                )
        for h in self.mapa.get("hubs", []):
            for n in h.get("nodos", []):
                for fn in n.get("fuentes_normativas", []):
                    url = str(fn.get("url") or "")
                    if fn.get("tipo") == "ley_bcn":
                        self.assertTrue(
                            url.startswith("https://www.bcn.cl/leychile/"),
                            f"URL BCN invalida en mapa_actores_ui ({h['hub_id']}/{n['id']}): {url}",
                        )

    def test_05_contratos_ui_index_actores_y_glosario(self):
        def read_f(*parts):
            with open(os.path.join(ROOT_DIR, *parts), encoding="utf-8") as f:
                return f.read()

        index_html = read_f("index.html")
        actores_html = read_f("actores.html")
        laboratorio_html = read_f("laboratorio.html")
        consultor_html = read_f("consultor.html")
        actores_js = read_f("js", "actores_mapa.js")
        actores_css = read_f("css", "actores_mapa.css")
        glosario_js = read_f("js", "glosario_tooltip.js")
        glosario_css = read_f("css", "glosario_tooltip.css")

        # Sprint 15: Actores y Normativa vive en pagina editorial dedicada (3 bloques continuos, sin sub-pestanas)
        self.assertIn('href="actores.html"', index_html)
        self.assertIn('id="bloque-mapa-actores"', actores_html)
        self.assertIn('id="bloque-ley-practica"', actores_html)
        self.assertIn('id="bloque-indice-leyes"', actores_html)
        self.assertIn('id="actores-columns-grid"', actores_html)
        self.assertIn('id="btnVerTodasBrechas"', actores_html)
        self.assertIn('id="leyes-table-body"', actores_html)
        self.assertIn("Ver todas", actores_html)
        self.assertIn("Últimas actualizaciones", actores_html)
        self.assertNotIn("actores-scope-bar", actores_html)
        self.assertIn("js/actores_mapa.js", actores_html)

        # Vista regional equilibrada 5/5/5, actores requeridos, vinculos simetricos sin huerfanos y tildes limpias
        vr = self.mapa.get("vista_regional", {})
        cols = vr.get("columnas", [])
        nodos_reg = vr.get("nodos", [])
        aristas_reg = vr.get("aristas", [])
        brechas_reg = vr.get("brechas", [])
        leyes_reg = vr.get("indice_leyes", [])

        self.assertEqual(len(cols), 3, "Deben existir exactamente 3 columnas")
        self.assertEqual(len(nodos_reg), 15, "Deben existir exactamente 15 tarjetas (5/5/5)")
        counts = {}
        node_ids = set()
        for n in nodos_reg:
            counts[n["columna"]] = counts.get(n["columna"], 0) + 1
            node_ids.add(n["id_canonico"])
        self.assertEqual(counts, {
            "estado_servicios": 5,
            "economia_energia_territorio": 5,
            "sociedad_conocimiento": 5,
        })

        names = {n["nombre_corto"] for n in nodos_reg}
        for req_actor in ("Servicio de Salud Aysén", "SLEP Aysén", "Agua Potable Rural (SSR)", "Sector Energía"):
            self.assertIn(req_actor, names, f"Falta actor obligatorio: {req_actor}")

        deg = {nid: 0 for nid in node_ids}
        for e in aristas_reg:
            self.assertIn(e["origen_canonico"], node_ids)
            self.assertIn(e["destino_canonico"], node_ids)
            deg[e["origen_canonico"]] += 1
            deg[e["destino_canonico"]] += 1
        self.assertTrue(all(d >= 1 for d in deg.values()), f"Nodos huerfanos detectados: {deg}")

        self.assertGreaterEqual(len(brechas_reg), 12)
        for g in brechas_reg:
            self.assertTrue(str(g.get("norma_bcn", {}).get("url_bcn", "")).startswith("https://www.bcn.cl/leychile/"))
            self.assertTrue(g.get("estudio_fuente", {}).get("titulo"))
        self.assertEqual(len(leyes_reg), 102)

        # Glosario global cargado en index, actores, laboratorio y consultor
        for page_name, txt in [
            ("index.html", index_html),
            ("actores.html", actores_html),
            ("laboratorio.html", laboratorio_html),
            ("consultor.html", consultor_html),
        ]:
            self.assertIn("js/glosario_tooltip.js", txt, f"Falta glosario_tooltip.js en {page_name}")
            self.assertIn("btn-open-glosario", txt, f"Falta boton glosario en {page_name}")

        # Sin tildes faltantes en valores de texto humano de mapa_actores_ui.json (excluyendo URLs y claves)
        txt_no_urls = re.sub(r'https?://\S+', '', json.dumps(self.mapa, ensure_ascii=False))
        txt_values_only = re.sub(r'"(practica|anio)"\s*:', '":', txt_no_urls)
        for bad_word in ("Aysen", "region", "politica", "publica", "gestion", "fiscalizacion", "inversion", "educacion", "energia", "practica"):
            self.assertIsNone(
                re.search(r'\b' + bad_word + r'\b', txt_values_only),
                f"Palabra sin tilde detectada en mapa_actores_ui.json: {bad_word}"
            )

        # Dialog nativo y tooltip WCAG en GlosarioTooltip
        self.assertIn("glosario-dialog", glosario_js)
        self.assertIn('closedby', glosario_js)
        self.assertIn('popover', glosario_js)
        self.assertIn("overscroll-behavior: contain", glosario_css)

        # Sin transition: all ni emojis en nuevos archivos
        for name, txt in [
            ("css/glosario_tooltip.css", glosario_css),
            ("css/actores_mapa.css", actores_css),
            ("js/glosario_tooltip.js", glosario_js),
            ("js/actores_mapa.js", actores_js),
            ("actores.html", actores_html),
        ]:
            self.assertNotIn("transition: all", txt, f"transition: all prohibido en {name}")
            self.assertEqual(len(EMOJI_PATTERN.findall(txt)), 0, f"Emojis detectados en {name}")

    def test_06_monitoreo_bcn_dry_run_y_workflow(self):
        proc = subprocess.run(
            ["python", "scripts/check_bcn_updates.py", "--dry-run"],
            cwd=ROOT_DIR,
            capture_output=True,
            text=True,
        )
        self.assertEqual(proc.returncode, 0, f"check_bcn_updates.py --dry-run fallo:\n{proc.stderr}\n{proc.stdout}")
        self.assertIn("102 bcn_id_norma unicos validados", proc.stdout)

        wf_path = os.path.join(ROOT_DIR, ".github", "workflows", "bcn_quarterly_check.yml")
        self.assertTrue(os.path.exists(wf_path))
        with open(wf_path, encoding="utf-8") as f:
            wf_txt = f.read()
        self.assertIn("0 8 1 1,4,7,10 *", wf_txt)
        self.assertIn("workflow_dispatch", wf_txt)
        self.assertIn("[Revisión Normativa] Reformas detectadas en BCN", wf_txt)

        doc_path = os.path.join(ROOT_DIR, "docs", "MANTENIMIENTO_NORMATIVA.md")
        self.assertTrue(os.path.exists(doc_path))
        with open(doc_path, encoding="utf-8") as f:
            doc_txt = f.read()
        self.assertIn("18491-03", doc_txt)
        self.assertIn("17.003-11", doc_txt)
        self.assertIn("12.712-24", doc_txt)
        self.assertIn("17.169-04", doc_txt)

    def test_07_bundle_rag_sincronizado_y_consultor_sin_idnorma_invalido(self):
        bundle_path = os.path.join(ROOT_DIR, "data", "aysen_normativa_rag.js")
        self.assertTrue(os.path.exists(bundle_path), "data/aysen_normativa_rag.js debe existir")
        node_script = """
        const fs = require('fs');
        const vm = require('vm');
        const sb = { window: {} };
        vm.runInNewContext(fs.readFileSync('data/aysen_normativa_rag.js', 'utf8'), sb);
        const r = sb.window.AYSEN_NORMATIVA_RAG;
        if (!r || r.stats.uniqueBcnIdNormas !== 102 || r.stats.docsCount !== 11 || r.stats.totalGlosario !== 101) {
          throw new Error('Stats inesperados: ' + JSON.stringify(r && r.stats));
        }
        console.log('RAG_BUNDLE_OK');
        """
        proc = subprocess.run(["node", "-e", node_script], cwd=ROOT_DIR, capture_output=True, text=True)
        self.assertEqual(proc.returncode, 0, proc.stderr + proc.stdout)
        self.assertIn("RAG_BUNDLE_OK", proc.stdout)


if __name__ == "__main__":
    unittest.main()
