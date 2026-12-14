#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
firecrawl_bridge.py - Puente opcional zero-dependency hacia Firecrawl API v2 (/v2/scrape).

Diseno estricto (ADR-001 + Circuit Breaker):
  - Solo biblioteca estandar de Python (urllib.request, json, os, re). Cero pip.
  - Se ejecuta unicamente en tiempo de ingesta mensual / build-time, nunca en el frontend.
  - Si FIRECRAWL_API_KEY no esta definida, is_firecrawl_configured() devuelve False
    y los conectores mantienen exactamente su comportamiento curated_fallback.
  - Toda respuesta estructurada pasa validadores estrictos de esquema JSON y rangos
    fisicos/territoriales de la Region de Aysen (comunas 11101 a 11402 y AYSEN_BBOX).
"""

from __future__ import annotations

import json
import os
import re
import time
import unicodedata
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List, Optional

FIRECRAWL_API_V2_SCRAPE_URL = "https://api.firecrawl.dev/v2/scrape"
REQUEST_TIMEOUT = 12
USER_AGENT = "AysenSistemico-FirecrawlBridge/1.0 (datos abiertos; ingesta mensual HITL)"

TRANSPORT_DIRECT = "direct_http"
TRANSPORT_FIRECRAWL = "firecrawl_v2_json"

SINCA_REGION_XI_URL = "https://sinca.mma.gob.cl/index.php/region/index/id/XI"
CNE_PORTAL_URLS: Dict[str, str] = {
    "cne_combustibles": "https://energiaabierta.cl/visualizaciones/precios-de-combustibles/",
    "cne_energia": "https://energiaabierta.cl/visualizaciones/capacidad-instalada/",
}

AYSEN_BBOX = {"minlat": -49.5, "maxlat": -43.5, "minlon": -76.0, "maxlon": -71.0}
COMUNAS_AYSEN = {
    "11101": "Coyhaique",
    "11102": "Lago Verde",
    "11201": "Aysen",
    "11202": "Cisnes",
    "11203": "Guaitecas",
    "11301": "Cochrane",
    "11302": "O'Higgins",
    "11303": "Tortel",
    "11401": "Chile Chico",
    "11402": "Rio Ibanez",
}


@dataclass
class LiveHttpResponse:
    url: str
    status: int
    body: bytes = b""
    elapsed_s: float = 0.0
    error: str = ""


@dataclass
class FirecrawlRescueResult:
    ok: bool = False
    data: Any = None
    records: List[Dict[str, Any]] = field(default_factory=list)
    response: Optional[LiveHttpResponse] = None
    error: str = ""
    transport: str = TRANSPORT_FIRECRAWL


FIRECRAWL_SCHEMAS_AYSEN: Dict[str, Dict[str, Any]] = {
    "sinca_aysen_stations": {
        "type": "object",
        "required": ["fecha_corte", "estaciones"],
        "properties": {
            "fecha_corte": {"type": "string"},
            "estaciones": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["estacion", "comuna_ine", "mp25_ug_m3"],
                    "properties": {
                        "estacion": {"type": "string"},
                        "comuna_ine": {"type": "string"},
                        "mp25_ug_m3": {"type": "number"},
                        "pm10_ug_m3": {"type": "number"},
                        "episodios_alerta": {"type": "integer"},
                        "episodios_preemergencia": {"type": "integer"},
                        "episodios_emergencia": {"type": "integer"},
                        "latitud": {"type": "number"},
                        "longitud": {"type": "number"},
                    },
                },
            },
        },
    },
    "cne_combustibles_aysen": {
        "type": "object",
        "required": ["fecha_corte", "registros"],
        "properties": {
            "fecha_corte": {"type": "string"},
            "registros": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["comuna_ine", "comuna", "gasolina_93_clp"],
                    "properties": {
                        "comuna_ine": {"type": "string"},
                        "comuna": {"type": "string"},
                        "gasolina_93_clp": {"type": "number"},
                        "diesel_clp": {"type": "number"},
                        "kerosene_clp": {"type": "number"},
                        "tarifa_bt1_clp_kwh": {"type": "number"},
                    },
                },
            },
        },
    },
    "cne_energia_aysen": {
        "type": "object",
        "required": ["fecha_corte", "registros"],
        "properties": {
            "fecha_corte": {"type": "string"},
            "registros": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["comuna_ine", "comuna", "potencia_mw"],
                    "properties": {
                        "comuna_ine": {"type": "string"},
                        "comuna": {"type": "string"},
                        "central": {"type": "string"},
                        "potencia_mw": {"type": "number"},
                    },
                },
            },
        },
    },
    "rmc_museos_aysen": {
        "type": "object",
        "required": ["fecha_corte", "total_regional", "por_comuna"],
        "properties": {
            "fecha_corte": {"type": "string"},
            "total_regional": {"type": "integer"},
            "por_comuna": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["comuna_ine", "comuna", "museos_activos"],
                    "properties": {
                        "comuna_ine": {"type": "string"},
                        "comuna": {"type": "string"},
                        "museos_activos": {"type": "integer"},
                        "monumentos_mh": {"type": "integer"},
                        "monumentos_zt": {"type": "integer"},
                        "monumentos_sn": {"type": "integer"},
                    },
                },
            },
        },
    },
    "sigte_listas_espera_ssa": {
        "type": "object",
        "required": [
            "servicio_salud",
            "periodo_corte",
            "cne_no_ges",
            "iq_no_ges",
            "mediana_cne_dias",
            "mediana_iq_dias",
        ],
        "properties": {
            "servicio_salud": {"type": "string"},
            "periodo_corte": {"type": "string"},
            "cne_no_ges": {"type": "integer"},
            "mediana_cne_dias": {"type": "number"},
            "iq_no_ges": {"type": "integer"},
            "mediana_iq_dias": {"type": "number"},
            "odontologica_no_ges": {"type": "integer"},
            "ges_retrasadas": {"type": "integer"},
        },
    },
}


def _norm(text: Any) -> str:
    s = unicodedata.normalize("NFKD", str(text)).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"\s+", " ", s).strip().lower()


def _to_float(value: Any) -> Optional[float]:
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        txt = value.strip().replace(" ", "")
        if re.fullmatch(r"-?\d+(\.\d+)?", txt):
            return float(txt)
        if re.fullmatch(r"-?\d+,\d+", txt):
            return float(txt.replace(",", "."))
    return None


def _in_aysen_bbox(lat: Optional[float], lon: Optional[float]) -> bool:
    if lat is None or lon is None:
        return False
    return (
        AYSEN_BBOX["minlat"] <= lat <= AYSEN_BBOX["maxlat"]
        and AYSEN_BBOX["minlon"] <= lon <= AYSEN_BBOX["maxlon"]
    )


def _normalize_comuna_ine(raw_ine: Any, raw_name: Any = "") -> Optional[str]:
    code = str(raw_ine or "").strip().split(".")[0]
    if code in COMUNAS_AYSEN:
        return code
    name_norm = _norm(raw_name)
    for ine, cname in COMUNAS_AYSEN.items():
        if _norm(cname) == name_norm:
            return ine
    return None


def is_firecrawl_configured() -> bool:
    """Devuelve True solo si FIRECRAWL_API_KEY esta presente y no vacia."""
    return bool(os.environ.get("FIRECRAWL_API_KEY", "").strip())


def _api_key() -> str:
    return os.environ.get("FIRECRAWL_API_KEY", "").strip()


def http_post(
    url: str,
    payload: Dict[str, Any],
    headers: Optional[Dict[str, str]] = None,
    timeout: float = REQUEST_TIMEOUT,
) -> LiveHttpResponse:
    """POST JSON con timeout estricto usando urllib.request. Nunca lanza excepciones."""
    hdrs = {
        "User-Agent": USER_AGENT,
        "Content-Type": "application/json",
        "Accept": "application/json",
    }
    if headers:
        hdrs.update(headers)
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers=hdrs, method="POST")
    started = time.monotonic()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            body = resp.read()
            return LiveHttpResponse(url, int(resp.status), body, time.monotonic() - started)
    except urllib.error.HTTPError as he:
        try:
            err_body = he.read()
        except Exception:
            err_body = b""
        return LiveHttpResponse(url, int(he.code), err_body, time.monotonic() - started, f"HTTP {he.code} {he.reason}")
    except Exception as exc:
        return LiveHttpResponse(url, 0, b"", time.monotonic() - started, f"{type(exc).__name__}: {exc}")


def _validate_against_schema(data: Any, schema: Dict[str, Any], path: str = "$") -> None:
    expected_type = schema.get("type")
    if expected_type == "object":
        if not isinstance(data, dict):
            raise ValueError(f"{path}: se esperaba objeto JSON")
        for req_key in schema.get("required", []):
            if req_key not in data or data[req_key] is None:
                raise ValueError(f"{path}: falta llave requerida '{req_key}'")
        props = schema.get("properties", {})
        for key, prop_schema in props.items():
            if key in data and data[key] is not None:
                _validate_against_schema(data[key], prop_schema, f"{path}.{key}")
    elif expected_type == "array":
        if not isinstance(data, list):
            raise ValueError(f"{path}: se esperaba arreglo JSON")
        item_schema = schema.get("items")
        if isinstance(item_schema, dict):
            for idx, item in enumerate(data):
                _validate_against_schema(item, item_schema, f"{path}[{idx}]")
    elif expected_type == "string":
        if not isinstance(data, str) or not data.strip():
            raise ValueError(f"{path}: se esperaba texto no vacio")
    elif expected_type == "integer":
        if isinstance(data, bool) or not isinstance(data, int):
            raise ValueError(f"{path}: se esperaba entero")
    elif expected_type == "number":
        if isinstance(data, bool) or not isinstance(data, (int, float)):
            raise ValueError(f"{path}: se esperaba numero")


def scrape_structured_json(
    url: str,
    json_schema: Dict[str, Any],
    prompt: str = "",
    timeout: int = REQUEST_TIMEOUT,
    http_post_fn: Optional[Callable[..., LiveHttpResponse]] = None,
) -> LiveHttpResponse:
    """
    Consulta POST https://api.firecrawl.dev/v2/scrape con formato json y esquema estricto.
    Devuelve un objeto LiveHttpResponse compatible con live_api_connectors.HttpResponse.
    """
    api_key = _api_key()
    if not api_key:
        return LiveHttpResponse(url=url, status=0, body=b"", elapsed_s=0.0, error="FIRECRAWL_API_KEY no configurada")

    timeout_ms = max(1000, min(int(float(timeout) * 1000), 10000))
    req_payload: Dict[str, Any] = {
        "url": url,
        "formats": [
            {
                "type": "json",
                "schema": json_schema,
                "prompt": prompt,
            }
        ],
        "onlyMainContent": True,
        "timeout": timeout_ms,
    }
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "Accept": "application/json",
        "User-Agent": USER_AGENT,
    }
    poster = http_post_fn or http_post
    resp = poster(FIRECRAWL_API_V2_SCRAPE_URL, req_payload, headers, timeout)
    if resp.status != 200:
        return LiveHttpResponse(
            url=url,
            status=resp.status,
            body=b"",
            elapsed_s=resp.elapsed_s,
            error=resp.error or f"Firecrawl respondio HTTP {resp.status}",
        )

    try:
        envelope = json.loads(resp.body.decode("utf-8-sig"))
    except (UnicodeDecodeError, ValueError) as exc:
        return LiveHttpResponse(url=url, status=0, body=b"", elapsed_s=resp.elapsed_s, error=f"JSON invalido de Firecrawl: {exc}")

    if not isinstance(envelope, dict) or envelope.get("success") is False:
        err = envelope.get("error") if isinstance(envelope, dict) else "respuesta no es objeto"
        return LiveHttpResponse(url=url, status=0, body=b"", elapsed_s=resp.elapsed_s, error=f"Firecrawl sin success: {err}")

    data_block = envelope.get("data")
    if not isinstance(data_block, dict):
        return LiveHttpResponse(url=url, status=0, body=b"", elapsed_s=resp.elapsed_s, error="Firecrawl sin bloque data")

    extracted = data_block.get("json")
    if extracted is None:
        extracted = data_block.get("extract")
    if not isinstance(extracted, dict):
        return LiveHttpResponse(url=url, status=0, body=b"", elapsed_s=resp.elapsed_s, error="Firecrawl no devolvio objeto json/extract")

    try:
        _validate_against_schema(extracted, json_schema)
    except ValueError as exc:
        return LiveHttpResponse(url=url, status=0, body=b"", elapsed_s=resp.elapsed_s, error=f"Esquema Firecrawl invalido: {exc}")

    encoded = json.dumps(extracted, ensure_ascii=False).encode("utf-8")
    return LiveHttpResponse(url=url, status=200, body=encoded, elapsed_s=resp.elapsed_s)


# ---------------------------------------------------------------------------
# Validadores de Rango Territorial y Fisico para Aysen
# ---------------------------------------------------------------------------

def validate_sinca_aysen_payload(data: Any) -> Dict[str, Any]:
    """Valida estaciones EMRP SINCA de Aysen (Coyhaique y Puerto Aysen) con 5.0 <= mp25 <= 250.0."""
    if not isinstance(data, dict) or not isinstance(data.get("estaciones"), list) or not data["estaciones"]:
        raise ValueError("SINCA Firecrawl sin lista de estaciones")

    grouped: Dict[str, List[Dict[str, Any]]] = {}
    validated_records: List[Dict[str, Any]] = []

    for item in data["estaciones"]:
        if not isinstance(item, dict):
            raise ValueError("Estacion SINCA no es objeto")
        name = str(item.get("estacion") or "").strip()
        name_norm = _norm(name)
        ine = str(item.get("comuna_ine") or "").strip().split(".")[0]
        if ine not in COMUNAS_AYSEN:
            raise ValueError(f"Comuna INE fuera de Aysen: {ine!r}")

        lat = _to_float(item.get("latitud"))
        lon = _to_float(item.get("longitud"))
        if (lat is not None or lon is not None) and not _in_aysen_bbox(lat, lon):
            raise ValueError(f"Coordenadas SINCA fuera de Aysen: ({lat}, {lon})")

        mp25 = _to_float(item.get("mp25_ug_m3"))
        if mp25 is None or not (5.0 <= mp25 <= 250.0):
            raise ValueError(f"MP2.5 fuera de rango fisico [5.0, 250.0]: {mp25!r}")

        pm10 = _to_float(item.get("pm10_ug_m3"))
        if pm10 is not None and not (0.0 < pm10 <= 500.0):
            raise ValueError(f"PM10 fuera de rango fisico (0, 500.0]: {pm10!r}")

        if "coyhaique" in name_norm and ine == "11101":
            canonical_label = "Coyhaique"
        elif ("puerto aysen" in name_norm or name_norm == "aysen") and ine == "11201":
            canonical_label = "Puerto Aysen"
        else:
            raise ValueError(f"Estacion SINCA no corresponde a red EMRP de Aysen: {name!r} ({ine})")

        rec: Dict[str, Any] = {
            "estacion": name,
            "comuna_ine": ine,
            "mp25_ug_m3": round(mp25, 2),
        }
        if pm10 is not None:
            rec["pm10_ug_m3"] = round(pm10, 2)
        for ep_key in ("episodios_alerta", "episodios_preemergencia", "episodios_emergencia"):
            if ep_key in item and item[ep_key] is not None:
                ep_val = _to_float(item[ep_key])
                if ep_val is None or ep_val < 0:
                    raise ValueError(f"Conteo de episodios negativo en {ep_key}: {item[ep_key]!r}")
                rec[ep_key] = int(ep_val)

        validated_records.append(rec)
        grouped.setdefault(canonical_label, []).append(rec)

    if not grouped:
        raise ValueError("Sin estaciones EMRP validas para Coyhaique o Puerto Aysen")

    summary_readings: Dict[str, Dict[str, float]] = {}
    for label, recs in grouped.items():
        mp25_vals = [r["mp25_ug_m3"] for r in recs]
        entry: Dict[str, float] = {"mp25": round(sum(mp25_vals) / len(mp25_vals), 2)}
        pm10_vals = [r["pm10_ug_m3"] for r in recs if "pm10_ug_m3" in r]
        if pm10_vals:
            entry["pm10"] = round(sum(pm10_vals) / len(pm10_vals), 2)
        summary_readings[label] = entry

    return {"estaciones": summary_readings, "records": validated_records}


def validate_cne_combustibles_payload(data: Any) -> List[Dict[str, Any]]:
    """Valida precios CNE en CLP/L [800, 3500] y comunas oficiales 11101..11402."""
    if not isinstance(data, dict) or not isinstance(data.get("registros"), list) or not data["registros"]:
        raise ValueError("CNE combustibles sin registros")
    validated: List[Dict[str, Any]] = []
    for row in data["registros"]:
        if not isinstance(row, dict):
            raise ValueError("Registro CNE no es objeto")
        ine = str(row.get("comuna_ine") or "").strip().split(".")[0]
        if ine not in COMUNAS_AYSEN:
            raise ValueError(f"Comuna INE fuera de Aysen: {ine!r}")
        gas93 = _to_float(row.get("gasolina_93_clp"))
        if gas93 is None or not (800.0 <= gas93 <= 3500.0):
            raise ValueError(f"Precio gasolina_93_clp fuera de rango [800, 3500]: {gas93!r}")
        clean_row: Dict[str, Any] = {
            "region": "11",
            "comuna_ine": ine,
            "comuna": COMUNAS_AYSEN[ine],
            "gasolina_93_clp": round(gas93, 2),
        }
        for fuel_key in ("diesel_clp", "kerosene_clp"):
            if row.get(fuel_key) is not None:
                val = _to_float(row.get(fuel_key))
                if val is None or not (800.0 <= val <= 3500.0):
                    raise ValueError(f"Precio {fuel_key} fuera de rango [800, 3500]: {val!r}")
                clean_row[fuel_key] = round(val, 2)
        if row.get("tarifa_bt1_clp_kwh") is not None:
            bt1 = _to_float(row.get("tarifa_bt1_clp_kwh"))
            if bt1 is None or not (50.0 <= bt1 <= 1000.0):
                raise ValueError(f"Tarifa BT1 fuera de rango [50, 1000]: {bt1!r}")
            clean_row["tarifa_bt1_clp_kwh"] = round(bt1, 2)
        validated.append(clean_row)
    return validated


def validate_cne_energia_payload(data: Any) -> List[Dict[str, Any]]:
    """Valida registros de potencia electrica (MW > 0) en comunas de Aysen."""
    if not isinstance(data, dict) or not isinstance(data.get("registros"), list) or not data["registros"]:
        raise ValueError("CNE energia sin registros")
    validated: List[Dict[str, Any]] = []
    for row in data["registros"]:
        if not isinstance(row, dict):
            raise ValueError("Registro CNE energia no es objeto")
        ine = str(row.get("comuna_ine") or "").strip().split(".")[0]
        if ine not in COMUNAS_AYSEN:
            raise ValueError(f"Comuna INE fuera de Aysen: {ine!r}")
        mw = _to_float(row.get("potencia_mw"))
        if mw is None or not (0.0 < mw <= 500.0):
            raise ValueError(f"Potencia MW fuera de rango (0, 500]: {mw!r}")
        validated.append({
            "region": "11",
            "comuna_ine": ine,
            "comuna": COMUNAS_AYSEN[ine],
            "central": str(row.get("central") or "").strip(),
            "potencia_mw": round(mw, 3),
        })
    return validated


def validate_rmc_museos_payload(data: Any) -> Dict[str, Any]:
    """Valida conteo comunal y regional >= 16 museos activos RMC en Aysen."""
    if not isinstance(data, dict) or not isinstance(data.get("por_comuna"), list) or not data["por_comuna"]:
        raise ValueError("RMC museos sin detalle comunal")
    total_reg = _to_float(data.get("total_regional"))
    if total_reg is None or total_reg < 16 or total_reg != int(total_reg):
        raise ValueError(f"total_regional RMC debe ser >= 16: {total_reg!r}")
    suma = 0
    for row in data["por_comuna"]:
        if not isinstance(row, dict):
            raise ValueError("Fila RMC no es objeto")
        ine = str(row.get("comuna_ine") or "").strip().split(".")[0]
        if ine not in COMUNAS_AYSEN:
            raise ValueError(f"Comuna INE fuera de Aysen en RMC: {ine!r}")
        cnt = _to_float(row.get("museos_activos"))
        if cnt is None or cnt < 0 or cnt != int(cnt):
            raise ValueError(f"Conteo museos_activos invalido: {cnt!r}")
        suma += int(cnt)
    if suma < 16:
        raise ValueError(f"Suma comunal RMC inferior al piso regional (16): {suma}")
    return data


def validate_sigte_ssa_payload(data: Any) -> Dict[str, Any]:
    """Valida indicadores trimestrales Glosa 06 / SIGTE para Servicio de Salud Aysen."""
    if not isinstance(data, dict):
        raise ValueError("SIGTE no es objeto")
    cne = _to_float(data.get("cne_no_ges"))
    iq = _to_float(data.get("iq_no_ges"))
    med_cne = _to_float(data.get("mediana_cne_dias"))
    med_iq = _to_float(data.get("mediana_iq_dias"))
    if cne is None or cne <= 0 or iq is None or iq <= 0:
        raise ValueError("Stock CNE/IQ SIGTE debe ser > 0")
    if med_cne is None or not (0 < med_cne <= 2000) or med_iq is None or not (0 < med_iq <= 2000):
        raise ValueError("Medianas de espera SIGTE fuera de rango (0, 2000]")
    return data


# ---------------------------------------------------------------------------
# Helpers de Rescate para live_api_connectors.py
# ---------------------------------------------------------------------------

def fetch_sinca_via_firecrawl(
    url: str = SINCA_REGION_XI_URL,
    *,
    timeout: int = REQUEST_TIMEOUT,
    http_post_fn: Optional[Callable[..., LiveHttpResponse]] = None,
) -> FirecrawlRescueResult:
    """Rescata estaciones EMRP SINCA de Aysen (Coyhaique y Puerto Aysen) via Firecrawl v2 JSON."""
    target_url = SINCA_REGION_XI_URL if "listadomapa2k19" in url else url
    prompt = (
        "Extrae las estaciones de monitoreo continuo EMRP de calidad del aire de la Region de Aysen "
        "(Coyhaique I, Coyhaique II en comuna_ine 11101 y Puerto Aysen en comuna_ine 11201) con su "
        "concentracion de MP2,5 (mp25_ug_m3), PM10 (pm10_ug_m3) y episodios GEC."
    )
    resp = scrape_structured_json(
        target_url,
        FIRECRAWL_SCHEMAS_AYSEN["sinca_aysen_stations"],
        prompt=prompt,
        timeout=timeout,
        http_post_fn=http_post_fn,
    )
    if resp.status != 200:
        return FirecrawlRescueResult(ok=False, response=resp, error=resp.error or f"HTTP {resp.status}")
    try:
        parsed = json.loads(resp.body.decode("utf-8"))
        validated = validate_sinca_aysen_payload(parsed)
    except Exception as exc:
        return FirecrawlRescueResult(ok=False, response=resp, error=f"Validacion SINCA Firecrawl rechazada: {exc}")

    return FirecrawlRescueResult(
        ok=True,
        data=validated["estaciones"],
        records=validated["records"],
        response=resp,
        transport=TRANSPORT_FIRECRAWL,
    )


def fetch_cne_via_firecrawl(
    topic_key: str,
    url: Optional[str] = None,
    *,
    timeout: int = REQUEST_TIMEOUT,
    http_post_fn: Optional[Callable[..., LiveHttpResponse]] = None,
) -> FirecrawlRescueResult:
    """Rescata registros de CNE (combustibles o energia electrica) para Aysen via Firecrawl v2 JSON."""
    target_url = url or CNE_PORTAL_URLS.get(topic_key)
    if not target_url:
        return FirecrawlRescueResult(ok=False, error=f"Tema CNE no soportado para Firecrawl: {topic_key}")

    if topic_key == "cne_combustibles":
        schema = FIRECRAWL_SCHEMAS_AYSEN["cne_combustibles_aysen"]
        prompt = (
            "Extrae precios promedio minoristas de combustibles (gasolina_93_clp, diesel_clp, kerosene_clp) "
            "para las comunas de la Region de Aysen (codigos INE 11101 a 11402)."
        )
        validator = validate_cne_combustibles_payload
    elif topic_key == "cne_energia":
        schema = FIRECRAWL_SCHEMAS_AYSEN["cne_energia_aysen"]
        prompt = (
            "Extrae centrales de generacion electrica operativas y potencia instalada (potencia_mw) "
            "en las comunas de la Region de Aysen (codigos INE 11101 a 11402)."
        )
        validator = validate_cne_energia_payload
    else:
        return FirecrawlRescueResult(ok=False, error=f"Tema CNE desconocido: {topic_key}")

    resp = scrape_structured_json(
        target_url,
        schema,
        prompt=prompt,
        timeout=timeout,
        http_post_fn=http_post_fn,
    )
    if resp.status != 200:
        return FirecrawlRescueResult(ok=False, response=resp, error=resp.error or f"HTTP {resp.status}")

    try:
        parsed = json.loads(resp.body.decode("utf-8"))
        records = validator(parsed)
    except Exception as exc:
        return FirecrawlRescueResult(ok=False, response=resp, error=f"Validacion CNE Firecrawl rechazada: {exc}")

    return FirecrawlRescueResult(
        ok=True,
        data=parsed,
        records=records,
        response=resp,
        transport=TRANSPORT_FIRECRAWL,
    )
