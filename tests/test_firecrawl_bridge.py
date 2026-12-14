#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Pruebas unitarias offline para la integracion quirurgica de Firecrawl:
  - WP-FC.1: .mcp.json y docs/dev/FIRECRAWL_MCP_PLAYBOOK.md (cero emojis, cero secretos literales).
  - WP-FC.2: scripts/ingesta/firecrawl_bridge.py (solo stdlib, API v2 JSON, validadores territoriales)
             y rescate opcional ante 403/SPA en live_api_connectors.py.
  - WP-FC.3: Trazabilidad de transporte en run_monthly_update.py y secreto opcional en workflow.
  - ADR-001: Cero referencias a Firecrawl en el frontend estatico.
"""

import json
import os
import re
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
sys.path.insert(0, str(ROOT / "scripts" / "ingesta"))

import firecrawl_bridge as fc  # noqa: E402
import live_api_connectors as live  # noqa: E402
import run_monthly_update as monthly  # noqa: E402

EMOJI_RE = re.compile(r"[\U00010000-\U0010FFFF\u2600-\u27FF\u2300-\u23FF\u2B50-\u2B55\u200D\uFE0F]")


def _firecrawl_ok_response(url, json_obj):
    envelope = {"success": True, "data": {"json": json_obj}}
    return fc.LiveHttpResponse(url=url, status=200, body=json.dumps(envelope).encode("utf-8"), elapsed_s=0.25)


class TestFirecrawlBridge(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="aysen_fc_"))
        self.addCleanup(shutil.rmtree, self.tmp, True)

        self._orig_http_get = live.http_get
        self._orig_http_post = fc.http_post
        self._orig_api_key = os.environ.get("FIRECRAWL_API_KEY")
        self.addCleanup(setattr, live, "http_get", self._orig_http_get)
        self.addCleanup(setattr, fc, "http_post", self._orig_http_post)
        self.addCleanup(self._restore_env)

        (self.tmp / "data" / "raw" / "biodiversidad_mma_conaf").mkdir(parents=True, exist_ok=True)
        (self.tmp / "data" / "raw" / "energia_telecom").mkdir(parents=True, exist_ok=True)
        sysdir = self.tmp / "data" / "systemic"
        sysdir.mkdir(parents=True, exist_ok=True)
        (sysdir / "source_watch_manifest.json").write_text(json.dumps({
            "generated_at": "2026-01-01T00:00:00+00:00",
            "total_sources": 2,
            "sources": {
                "30": {"sha256": "x", "sourceUrl": "https://sinca.mma.gob.cl/"},
                "13": {"sha256": "x", "sourceUrl": "https://energiaabierta.cl/"},
            },
        }), encoding="utf-8")
        (sysdir / "provenance_catalog.json").write_text(json.dumps({"nodes": [
            {"id": 30, "provenance": {"sourceUrl": "https://sinca.mma.gob.cl/"}},
            {"id": 13, "provenance": {"sourceUrl": "https://energiaabierta.cl/"}},
        ]}), encoding="utf-8")

        self.sinca_path = self.tmp / live.SINCA_RAW_RELPATH
        self.lkg_sinca = json.dumps({
            "endpoint": "curated",
            "estaciones": {"Coyhaique": {"mp25": 41.2}},
        }).encode("utf-8")
        self.sinca_path.write_bytes(self.lkg_sinca)

    def _restore_env(self):
        if self._orig_api_key is None:
            os.environ.pop("FIRECRAWL_API_KEY", None)
        else:
            os.environ["FIRECRAWL_API_KEY"] = self._orig_api_key

    def test_01_disabled_without_api_key_preserves_curated_fallback(self):
        os.environ.pop("FIRECRAWL_API_KEY", None)
        self.assertFalse(fc.is_firecrawl_configured())

        post_calls = []

        def fail_if_called(*args, **kwargs):
            post_calls.append((args, kwargs))
            raise AssertionError("No debe llamarse a Firecrawl sin FIRECRAWL_API_KEY")

        fc.http_post = fail_if_called
        live.http_get = lambda url, timeout=12, headers=None: live.HttpResponse(
            url, 403, b"", 0.1, "HTTP 403 Forbidden"
        )

        res = live.fetch_sinca_air_quality_aysen(self.tmp)
        self.assertFalse(res.ok)
        self.assertEqual(res.mode, live.MODE_FALLBACK)
        self.assertEqual(res.http_status, 403)
        self.assertEqual(post_calls, [])
        self.assertEqual(self.sinca_path.read_bytes(), self.lkg_sinca)

    def test_02_sinca_403_rescued_by_firecrawl_structured_json(self):
        os.environ["FIRECRAWL_API_KEY"] = "fc-test-offline-key"
        self.assertTrue(fc.is_firecrawl_configured())

        live.http_get = lambda url, timeout=12, headers=None: live.HttpResponse(
            url, 403, b"", 0.1, "HTTP 403 Forbidden"
        )

        captured_posts = []

        def fake_post(url, payload, headers, timeout=12):
            captured_posts.append((url, payload, headers, timeout))
            return _firecrawl_ok_response(url, {
                "fecha_corte": "2026-11-29",
                "estaciones": [
                    {
                        "estacion": "Coyhaique I",
                        "comuna_ine": "11101",
                        "mp25_ug_m3": 39.4,
                        "pm10_ug_m3": 48.2,
                        "episodios_alerta": 28,
                        "episodios_preemergencia": 21,
                        "episodios_emergencia": 11,
                    },
                    {
                        "estacion": "Coyhaique II",
                        "comuna_ine": "11101",
                        "mp25_ug_m3": 43.8,
                        "pm10_ug_m3": 51.0,
                    },
                    {
                        "estacion": "Puerto Aysen",
                        "comuna_ine": "11201",
                        "mp25_ug_m3": 19.6,
                        "pm10_ug_m3": 25.4,
                    },
                ],
            })

        fc.http_post = fake_post

        res = live.fetch_sinca_air_quality_aysen(self.tmp)
        self.assertTrue(res.ok, res.error)
        self.assertEqual(res.mode, live.MODE_LIVE)
        self.assertEqual(res.http_status, 200)
        self.assertEqual(res.metrics["transport"], "firecrawl_v2_json")
        self.assertEqual(res.metrics["fallback_from_http"], 403)
        self.assertEqual(res.metrics["stations"], ["Coyhaique", "Puerto Aysen"])
        self.assertEqual(len(captured_posts), 1)
        self.assertEqual(captured_posts[0][0], fc.FIRECRAWL_API_V2_SCRAPE_URL)
        self.assertEqual(captured_posts[0][1]["url"], fc.SINCA_REGION_XI_URL)
        self.assertEqual(captured_posts[0][1]["formats"][0]["type"], "json")

        written = json.loads(self.sinca_path.read_text(encoding="utf-8"))
        self.assertEqual(written["transport"], "firecrawl_v2_json")
        self.assertAlmostEqual(written["estaciones"]["Coyhaique"]["mp25"], 41.6)
        self.assertAlmostEqual(written["estaciones"]["Puerto Aysen"]["mp25"], 19.6)
        self.assertEqual(len(written["detalle_estaciones"]), 3)

    def test_03_firecrawl_invalid_or_out_of_range_payload_rejected_by_circuit_breaker(self):
        os.environ["FIRECRAWL_API_KEY"] = "fc-test-offline-key"
        live.http_get = lambda url, timeout=12, headers=None: live.HttpResponse(
            url, 403, b"", 0.1, "HTTP 403 Forbidden"
        )

        bad_cases = {
            "mp25_negative": _firecrawl_ok_response(fc.FIRECRAWL_API_V2_SCRAPE_URL, {
                "fecha_corte": "2026-11-29",
                "estaciones": [{"estacion": "Coyhaique I", "comuna_ine": "11101", "mp25_ug_m3": -5.0}],
            }),
            "mp25_extreme": _firecrawl_ok_response(fc.FIRECRAWL_API_V2_SCRAPE_URL, {
                "fecha_corte": "2026-11-29",
                "estaciones": [{"estacion": "Coyhaique I", "comuna_ine": "11101", "mp25_ug_m3": 9999.0}],
            }),
            "comuna_fuera_aysen": _firecrawl_ok_response(fc.FIRECRAWL_API_V2_SCRAPE_URL, {
                "fecha_corte": "2026-11-29",
                "estaciones": [{"estacion": "Coyhaique I", "comuna_ine": "13101", "mp25_ug_m3": 32.0}],
            }),
            "coords_fuera_bbox": _firecrawl_ok_response(fc.FIRECRAWL_API_V2_SCRAPE_URL, {
                "fecha_corte": "2026-11-29",
                "estaciones": [{
                    "estacion": "Coyhaique I",
                    "comuna_ine": "11101",
                    "mp25_ug_m3": 32.0,
                    "latitud": -33.45,
                    "longitud": -70.66,
                }],
            }),
            "schema_incomplete": _firecrawl_ok_response(fc.FIRECRAWL_API_V2_SCRAPE_URL, {
                "fecha_corte": "2026-11-29",
            }),
            "firecrawl_http_500": fc.LiveHttpResponse(
                fc.FIRECRAWL_API_V2_SCRAPE_URL, 500, b"", 0.2, "HTTP 500 Internal Server Error"
            ),
        }

        for name, fake_resp in bad_cases.items():
            with self.subTest(name):
                fc.http_post = lambda url, payload, headers, timeout=12, r=fake_resp: r
                res = live.fetch_sinca_air_quality_aysen(self.tmp)
                self.assertFalse(res.ok, name)
                self.assertEqual(res.mode, live.MODE_FALLBACK, name)
                self.assertEqual(self.sinca_path.read_bytes(), self.lkg_sinca, f"{name}: modifico LKG")

    def test_04_mcp_config_and_playbook_exist_and_zero_emojis(self):
        mcp_path = ROOT / ".mcp.json"
        self.assertTrue(mcp_path.is_file(), "Falta .mcp.json en la raiz")
        mcp_raw = mcp_path.read_text(encoding="utf-8")
        self.assertIsNone(EMOJI_RE.search(mcp_raw))
        mcp_data = json.loads(mcp_raw)
        fc_srv = mcp_data["mcpServers"]["firecrawl-mcp"]
        self.assertEqual(fc_srv["command"], "npx")
        self.assertEqual(fc_srv["args"], ["-y", "firecrawl-mcp"])
        self.assertEqual(fc_srv["env"]["FIRECRAWL_API_KEY"], "${FIRECRAWL_API_KEY}")

        playbook_path = ROOT / "docs" / "dev" / "FIRECRAWL_MCP_PLAYBOOK.md"
        self.assertTrue(playbook_path.is_file(), "Falta docs/dev/FIRECRAWL_MCP_PLAYBOOK.md")
        pb_text = playbook_path.read_text(encoding="utf-8")
        self.assertIsNone(EMOJI_RE.search(pb_text))
        for required_source in ("SINCA", "Bencina en Línea", "SIGTE", "registromuseoschile.cl", "INAPI", "portaltransparencia.cl"):
            self.assertIn(required_source, pb_text)

        bridge_text = (ROOT / "scripts" / "ingesta" / "firecrawl_bridge.py").read_text(encoding="utf-8")
        self.assertIsNone(EMOJI_RE.search(bridge_text))
        self.assertNotIn("from firecrawl", bridge_text)
        self.assertNotIn("import firecrawl\n", bridge_text)

        # ADR-001: cero referencias a Firecrawl en el frontend estatico
        for rel in (
            "portal.html",
            "index.html",
            "sistemas_complejos.html",
            "laboratorio.html",
            "consultor.html",
            "js/omniroute_client.js",
            "js/nl2chart_engine.js",
        ):
            content = (ROOT / rel).read_text(encoding="utf-8").lower()
            self.assertNotIn("firecrawl", content, f"{rel} no debe referenciar Firecrawl (ADR-001)")

    def test_05_cne_rescue_and_monthly_updater_transport_telemetry(self):
        os.environ["FIRECRAWL_API_KEY"] = "fc-test-offline-key"
        live.http_get = lambda url, timeout=12, headers=None: live.HttpResponse(
            url, 0, b"", 0.1, "URLError: DNS timeout"
        )

        def fake_post(url, payload, headers, timeout=12):
            target = payload.get("url", "")
            if "sinca.mma.gob.cl" in target:
                return _firecrawl_ok_response(url, {
                    "fecha_corte": "2026-11-29",
                    "estaciones": [{"estacion": "Coyhaique I", "comuna_ine": "11101", "mp25_ug_m3": 36.5}],
                })
            if "combustibles" in target:
                return _firecrawl_ok_response(url, {
                    "fecha_corte": "2026-11-29",
                    "registros": [
                        {"comuna_ine": "11101", "comuna": "Coyhaique", "gasolina_93_clp": 1696, "diesel_clp": 1663},
                        {"comuna_ine": "11201", "comuna": "Aysen", "gasolina_93_clp": 1710, "diesel_clp": 1675},
                    ],
                })
            return fc.LiveHttpResponse(url, 404, b"", 0.1, "HTTP 404")

        fc.http_post = fake_post

        up = monthly.MonthlyUpdater(self.tmp, run_live=True, run_wp=False, run_gate=False)
        self.assertEqual(up.run(), 0)

        status = json.loads((self.tmp / monthly.STATUS_RELPATH).read_text(encoding="utf-8"))
        self.assertTrue(status["firecrawlBridge"]["enabled"])
        self.assertEqual(status["firecrawlBridge"]["status"], "enabled")
        self.assertGreaterEqual(status["summary"]["transport_firecrawl_v2_json"], 2)
        self.assertIn("sinca/sinca", status["firecrawlBridge"]["rescuedConnectors"])
        self.assertIn("ckan_cne/cne_combustibles", status["firecrawlBridge"]["rescuedConnectors"])

        report = (self.tmp / monthly.REPORT_RELPATH).read_text(encoding="utf-8")
        self.assertIn("Puente Firecrawl: habilitado", report)
        self.assertIn("sinca/sinca | live_api | 200 | firecrawl_v2_json", report)


if __name__ == "__main__":
    unittest.main(verbosity=2)
