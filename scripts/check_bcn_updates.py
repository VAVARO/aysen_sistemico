#!/usr/bin/env python3
"""
scripts/check_bcn_updates.py
============================
Monitoreo trimestral automatizado de leyes vigentes en BCN (Ley Chile).

Lee los 102 `bcn_id_norma` unicos desde `data/normativa/normativa_hub_*.json`,
consulta el endpoint XML oficial publico de BCN:
    https://www.leychile.cl/Consulta/obtxml?opt=7&idNorma={id}
extrae `fecha_ultima_modificacion` y la compara contra:
    - `data/normativa/bcn_baseline_dates.json` (si existe), o
    - el `ultima_modificacion_anio` registrado en `normativa_hub_*.json`.

Principio editorial estricto:
    NUNCA sobrescribe resumenes ni archivos `normativa_hub_*.json` de forma
    automatica. Si detecta reformas, produce un reporte Markdown/JSON para
    abrir un GitHub Issue de revision editorial humana.
"""

import argparse
import datetime as dt
import glob
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
NORM_DIR = os.path.join(ROOT_DIR, "data", "normativa")
BASELINE_FILE = os.path.join(NORM_DIR, "bcn_baseline_dates.json")
BCN_XML_URL = "https://www.leychile.cl/Consulta/obtxml?opt=7&idNorma={id_norma}"
USER_AGENT = "AysenSistemico-BCN-Check/1.0 (+https://github.com/VAVARO/aysen_sistemico)"


def load_unique_normas(norm_dir=NORM_DIR):
    """Carga y deduplica todas las normas BCN desde normativa_hub_01..10.json."""
    pattern = os.path.join(norm_dir, "normativa_hub_*.json")
    files = sorted(glob.glob(pattern))
    if not files:
        raise FileNotFoundError(f"No se encontraron archivos {pattern}")

    by_id = {}
    for fp in files:
        with open(fp, "r", encoding="utf-8") as f:
            data = json.load(f)
        hub_num = str(data.get("hub_numero") or "").strip()
        for norma in data.get("normas_vigentes", []):
            id_norma = str(norma.get("bcn_id_norma") or "").strip()
            if not id_norma:
                continue
            url_bcn = str(norma.get("url_bcn") or "")
            if not url_bcn.startswith("https://www.bcn.cl/leychile/"):
                raise ValueError(f"URL BCN invalida en {os.path.basename(fp)}: {url_bcn}")

            if id_norma not in by_id:
                by_id[id_norma] = {
                    "bcn_id_norma": id_norma,
                    "numero": str(norma.get("numero") or ""),
                    "jerarquia": str(norma.get("jerarquia") or ""),
                    "nombre_corto": str(norma.get("nombre_corto") or norma.get("nombre_oficial") or ""),
                    "url_bcn": url_bcn,
                    "ultima_modificacion_anio": int(norma.get("ultima_modificacion_anio") or norma.get("anio_promulgacion") or 0),
                    "hubs": [hub_num] if hub_num else [],
                }
            elif hub_num and hub_num not in by_id[id_norma]["hubs"]:
                by_id[id_norma]["hubs"].append(hub_num)

    return by_id


def load_baseline(baseline_path=BASELINE_FILE):
    if not os.path.exists(baseline_path):
        return {}
    with open(baseline_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    return data.get("fechas", data) if isinstance(data, dict) else {}


def extract_fecha_modificacion_from_xml(xml_bytes):
    """Extrae fecha_ultima_modificacion (YYYY-MM-DD) desde el XML oficial de BCN."""
    root = ET.fromstring(xml_bytes)

    # 1. Atributos en nodo raiz o descendientes directos (ej. <Norma fecha_ultima_modificacion="...">)
    attr_candidates = ("fecha_ultima_modificacion", "fechaModificacion", "fechaVersion")
    for elem in [root] + list(root.iter()):
        for attr in attr_candidates:
            val = elem.attrib.get(attr)
            if val:
                m = re.search(r"(\d{4}-\d{2}-\d{2})", val)
                if m:
                    return m.group(1)

    # 2. Subnodos textuales comunes
    tag_candidates = ("FechaModificacion", "FechaUltimaModificacion", "FechaVersion")
    for elem in root.iter():
        local_tag = elem.tag.split("}")[-1]
        if local_tag in tag_candidates and elem.text:
            m = re.search(r"(\d{4}-\d{2}-\d{2})", elem.text)
            if m:
                return m.group(1)

    return None


def fetch_bcn_fecha_modificacion(id_norma, timeout=20, retries=2):
    url = BCN_XML_URL.format(id_norma=id_norma)
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/xml,text/xml"})
    last_err = None
    for attempt in range(retries + 1):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                xml_bytes = resp.read()
            return extract_fecha_modificacion_from_xml(xml_bytes), None
        except (urllib.error.URLError, urllib.error.HTTPError, ET.ParseError, TimeoutError) as exc:
            last_err = str(exc)
            if attempt < retries:
                time.sleep(1.5 * (attempt + 1))
    return None, last_err


def build_markdown_report(checked_at, total, modified, errors, using_baseline):
    lines = [
        f"## Revision Normativa Trimestral BCN ({checked_at})",
        "",
        f"- **Leyes unicas monitoreadas:** {total}",
        f"- **Leyes con reforma detectada:** {len(modified)}",
        f"- **Errores de consulta XML:** {len(errors)}",
        f"- **Referencia de comparacion:** `{'bcn_baseline_dates.json' if using_baseline else 'ultima_modificacion_anio en normativa_hub_*.json'}`",
        "",
        "> Nota editorial: este flujo automatico **nunca sobrescribe resumenes ni JSON**. "
        "Revisa manualmente cada norma modificada en BCN y actualiza los archivos correspondientes en `data/normativa/` y `docs/rag/normativa/`.",
        "",
    ]

    if modified:
        lines.extend([
            "### Leyes modificadas detectadas",
            "",
            "| idNorma | Norma | Hubs impactados | Fecha previa | Fecha BCN | Enlace oficial |",
            "| :--- | :--- | :--- | :--- | :--- | :--- |",
        ])
        for item in modified:
            hubs_str = ", ".join(item["hubs"])
            label = f"{item['numero']} — {item['nombre_corto']}" if item["numero"] else item["nombre_corto"]
            lines.append(
                f"| `{item['bcn_id_norma']}` | {label} | {hubs_str} | `{item['fecha_previa']}` | `{item['fecha_bcn']}` | [Ver en BCN]({item['url_bcn']}) |"
            )
        lines.append("")
    else:
        lines.append("Sin reformas detectadas en las normas consultadas.")
        lines.append("")

    if errors:
        lines.extend([
            "### Normas con error temporal de consulta",
            "",
            "| idNorma | Norma | Hubs | Error |",
            "| :--- | :--- | :--- | :--- |",
        ])
        for err in errors:
            lines.append(
                f"| `{err['bcn_id_norma']}` | {err['nombre_corto']} | {', '.join(err['hubs'])} | {err['error']} |"
            )
        lines.append("")

    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description="Verifica reformas en leyes vigentes de BCN (Ley Chile).")
    parser.add_argument("--dry-run", action="store_true", help="Valida lectura de normas sin consultar la red.")
    parser.add_argument("--limit", type=int, default=0, help="Limita el numero de consultas (0 = todas).")
    parser.add_argument("--delay", type=float, default=0.25, help="Pausa en segundos entre consultas a BCN.")
    parser.add_argument("--output-md", default="", help="Ruta para escribir el reporte Markdown.")
    parser.add_argument("--json-out", default="", help="Ruta para escribir el resultado JSON.")
    parser.add_argument("--init-baseline", action="store_true", help="Solo guarda bcn_baseline_dates.json con fechas actuales (no modifica normativa_hub_*.json).")
    args = parser.parse_args()

    normas = load_unique_normas()
    baseline = load_baseline()
    using_baseline = bool(baseline)
    checked_at = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")

    ids = sorted(normas.keys(), key=lambda x: int(x) if x.isdigit() else x)
    if args.limit and args.limit > 0:
        ids = ids[:args.limit]

    if args.dry_run:
        summary = {
            "checked_at": checked_at,
            "dry_run": True,
            "total_unique_normas": len(normas),
            "selected_count": len(ids),
            "changes_detected": False,
            "modified": [],
            "errors": [],
        }
        print(f"DRY_RUN_OK: {len(normas)} bcn_id_norma unicos validados (todos con URL https://www.bcn.cl/leychile/).")
        if args.json_out:
            with open(args.json_out, "w", encoding="utf-8", newline="\n") as f:
                json.dump(summary, f, ensure_ascii=False, indent=2)
                f.write("\n")
        return 0

    modified = []
    errors = []
    fetched_dates = {}

    for idx, id_norma in enumerate(ids, start=1):
        meta = normas[id_norma]
        fecha_bcn, err = fetch_bcn_fecha_modificacion(id_norma)
        if err or not fecha_bcn:
            errors.append({
                "bcn_id_norma": id_norma,
                "nombre_corto": meta["nombre_corto"],
                "hubs": meta["hubs"],
                "error": err or "fecha_ultima_modificacion no encontrada en XML",
            })
        else:
            fetched_dates[id_norma] = fecha_bcn
            if using_baseline and id_norma in baseline:
                prev_fecha = str(baseline[id_norma])
                if fecha_bcn > prev_fecha:
                    modified.append({
                        **meta,
                        "fecha_previa": prev_fecha,
                        "fecha_bcn": fecha_bcn,
                    })
            else:
                prev_year = meta["ultima_modificacion_anio"]
                bcn_year = int(fecha_bcn[:4])
                if prev_year and bcn_year > prev_year:
                    modified.append({
                        **meta,
                        "fecha_previa": str(prev_year),
                        "fecha_bcn": fecha_bcn,
                    })

        if idx < len(ids) and args.delay > 0:
            time.sleep(args.delay)

    if args.init_baseline and fetched_dates:
        merged = dict(baseline)
        merged.update(fetched_dates)
        with open(BASELINE_FILE, "w", encoding="utf-8", newline="\n") as f:
            json.dump({"actualizado": checked_at, "fechas": dict(sorted(merged.items()))}, f, ensure_ascii=False, indent=2)
            f.write("\n")
        print(f"Baseline inicializado en {BASELINE_FILE} ({len(merged)} leyes).")

    report_md = build_markdown_report(checked_at, len(ids), modified, errors, using_baseline)
    result = {
        "checked_at": checked_at,
        "dry_run": False,
        "total_unique_normas": len(normas),
        "checked_count": len(ids),
        "changes_detected": bool(modified),
        "modified": modified,
        "errors": errors,
    }

    if args.output_md:
        with open(args.output_md, "w", encoding="utf-8", newline="\n") as f:
            f.write(report_md + "\n")
    if args.json_out:
        with open(args.json_out, "w", encoding="utf-8", newline="\n") as f:
            json.dump(result, f, ensure_ascii=False, indent=2)
            f.write("\n")

    print(report_md)
    return 0


if __name__ == "__main__":
    sys.exit(main())
