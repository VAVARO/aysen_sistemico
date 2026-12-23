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
        consultor_html = read_f("consultor.html")
        actores_js = read_f("js", "actores_mapa.js")
        actores_css = read_f("css", "actores_mapa.css")
        glosario_js = read_f("js", "glosario_tooltip.js")
        glosario_css = read_f("css", "glosario_tooltip.css")

        # Selector superior Indicadores (default) / Actores en index.html
        self.assertIn('id="mode-tab-indicadores"', index_html)
        self.assertIn('id="mode-tab-actores"', index_html)
        self.assertIn('aria-selected="true"', index_html)
        self.assertIn('id="view-actores"', index_html)
        self.assertIn("Decisión en Santiago", index_html)
        self.assertIn("Actualizado: dic 2026", index_html)
        self.assertIn("btn-open-glosario", index_html)
        self.assertIn("btn-open-glosario", consultor_html)
        self.assertIn("js/glosario_tooltip.js", index_html)
        self.assertIn("js/glosario_tooltip.js", consultor_html)
        self.assertIn("js/actores_mapa.js", index_html)

        # Panel lateral de 4 bloques siempre abiertos (sin acordeon <details>)
        for block_id in ("actores-block-que-hace", "actores-block-indicadores", "actores-block-brechas", "actores-block-fuentes"):
            self.assertIn(block_id, actores_js)
        self.assertNotIn("<details", actores_js.lower())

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
