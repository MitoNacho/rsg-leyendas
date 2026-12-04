"""Construye el dataset público a partir de las cachés del colector.

Entrada:
  data/raw/bdfutbol/squads.json           temporadas y jugadores por plantilla
  data/raw/bdfutbol/players_extracted.json totales por club extraídos

Salida:
  data/players.json     dataset que consume la web
  data/coverage.json    informe de cobertura y jugadores descartados
  docs/COVERAGE.md      informe legible

Uso:
  python scripts/build_dataset.py
"""
from __future__ import annotations

import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw" / "bdfutbol"
SQUADS_PATH = RAW / "squads.json"
EXTRACTED_PATH = RAW / "players_extracted.json"
PLAYERS_PATH = ROOT / "data" / "players.json"
COVERAGE_JSON_PATH = ROOT / "data" / "coverage.json"
COVERAGE_MD_PATH = ROOT / "docs" / "COVERAGE.md"

SOURCE_NAME = "BDFutbol"
SOURCE_URL = "https://www.bdfutbol.com/es/e/e34.html"
PLAYER_URL_TEMPLATE = "https://www.bdfutbol.com/es/j/j{id}.html?p=stats"


def load_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def write_text(path: Path, text: str) -> None:
    """Escribe mediante archivo temporal para no dejar JSON a medias."""
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(text, encoding="utf-8")
    tmp.replace(path)


def clean_text(value: Any) -> str:
    if value is None:
        return ""
    text = re.sub(r"[\u2b24\u25cf]", " ", str(value))
    return re.sub(r"\s+", " ", text).strip()


def clean_name(value: Any) -> str:
    text = clean_text(value)
    text = re.sub(r"^Estad[ií]sticas\s*-\s*", "", text, flags=re.IGNORECASE)
    text = re.sub(r"\s*\|\s*BDFutbol\s*$", "", text, flags=re.IGNORECASE)
    text = re.sub(r"\s*-\s*(Futbolista|Entrenador|[ÁA]rbitro).*$", "", text, flags=re.IGNORECASE)
    return text.strip(" ,-")


def valid_int(value: Any) -> int | None:
    return value if isinstance(value, int) and not isinstance(value, bool) and value >= 0 else None


def season_sort_key(season: str) -> int:
    try:
        return int(str(season)[:4])
    except (TypeError, ValueError):
        return 0


def merge_seasons(squads: dict[str, list[dict[str, Any]]]) -> dict[str, dict[str, Any]]:
    """Agrupa las temporadas de cada jugador a partir de las plantillas."""
    usage: dict[str, dict[str, Any]] = {}
    for season, players in squads.items():
        for player in players:
            player_id = str(player.get("id", "")).strip()
            if not player_id:
                continue
            entry = usage.setdefault(
                player_id,
                {"seasons": set(), "raw_names": set(), "club_goals": 0, "club_matches": 0},
            )
            entry["seasons"].add(season)
            raw_name = clean_text(player.get("raw_name"))
            if raw_name:
                entry["raw_names"].add(raw_name)
            if isinstance(player.get("league_matches"), int):
                entry["club_matches"] += player["league_matches"]
            if isinstance(player.get("league_goals"), int):
                entry["club_goals"] += player["league_goals"]
    return usage


def build_players(
    squads: dict[str, list[dict[str, Any]]],
    extracted: dict[str, dict[str, Any]],
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    usage = merge_seasons(squads)
    players: list[dict[str, Any]] = []
    excluded_no_data: list[dict[str, str]] = []
    excluded_no_matches: list[dict[str, Any]] = []
    partial: list[dict[str, Any]] = []

    for player_id in sorted(usage, key=lambda value: int(value) if value.isdigit() else value):
        record = extracted.get(player_id) or {}
        matches = valid_int(record.get("matches"))
        goals = valid_int(record.get("goals"))
        seasons_count = valid_int(record.get("seasons_count"))

        seasons = sorted(usage[player_id]["seasons"], key=season_sort_key)
        raw_names = sorted(usage[player_id]["raw_names"], key=len, reverse=True)
        raw_name = raw_names[0] if raw_names else ""

        if matches is None and goals is None:
            excluded_no_data.append(
                {
                    "id": player_id,
                    "rawName": raw_name,
                    "reason": record.get("error") or "sin datos por club en BDFutbol",
                }
            )
            continue

        if matches is None or matches == 0:
            excluded_no_matches.append(
                {
                    "id": player_id,
                    "rawName": raw_name,
                    "matches": matches,
                    "goals": goals,
                    "reason": "sin partidos oficiales registrados con el primer equipo",
                }
            )
            continue

        name = clean_name(record.get("name"))
        nickname = clean_name(record.get("nickname"))
        if not name:
            name = clean_name(raw_name)
        if nickname.lower() == name.lower():
            nickname = ""
        display_name = nickname or name or raw_name or f"Jugador {player_id}"

        if seasons_count is None:
            seasons_count = len(seasons) or None

        verification = "verified" if goals is not None and seasons_count is not None else "partial"
        if verification == "partial":
            partial.append(
                {
                    "id": player_id,
                    "displayName": display_name,
                    "matches": matches,
                    "goals": goals,
                    "seasons": seasons_count,
                }
            )

        players.append(
            {
                "id": player_id,
                "name": name or display_name,
                "nickname": nickname or None,
                "displayName": display_name,
                "matches": matches,
                "goals": goals,
                "seasons": seasons_count,
                "firstSeason": seasons[0] if seasons else None,
                "lastSeason": seasons[-1] if seasons else None,
                "verification": verification,
                "sportingCode": clean_text(record.get("club_code")) or None,
                "sourceUrl": PLAYER_URL_TEMPLATE.format(id=player_id),
            }
        )

    players.sort(
        key=lambda p: (
            -(p["goals"] if p["goals"] is not None else -1),
            -(p["matches"] if p["matches"] is not None else -1),
            p["displayName"].lower(),
        )
    )

    stats = {
        "squadSeasons": len(squads),
        "uniquePlayersDetected": len(usage),
        "extractedRecords": len(extracted),
        "included": len(players),
        "verified": sum(1 for p in players if p["verification"] == "verified"),
        "partial": len(partial),
        "excludedNoData": len(excluded_no_data),
        "excludedNoMatches": len(excluded_no_matches),
        "partialPlayers": partial,
        "excludedNoDataPlayers": excluded_no_data,
        "excludedNoMatchesPlayers": excluded_no_matches,
        "missingGoals": [p["id"] for p in players if p["goals"] is None],
        "missingSeasons": [p["id"] for p in players if p["seasons"] is None],
        "totalGoals": sum(p["goals"] for p in players if p["goals"] is not None),
        "totalMatches": sum(p["matches"] for p in players if p["matches"] is not None),
    }
    return players, stats


def build_payload(players: list[dict[str, Any]], stats: dict[str, Any], generated_at: str) -> dict[str, Any]:
    return {
        "schemaVersion": 1,
        "generatedAt": generated_at,
        "scope": {
            "club": "Real Sporting de Gijón",
            "unit": "Totales oficiales por jugador con el primer equipo",
            "description": (
                "Partidos y goles oficiales disputados con el primer equipo del Real Sporting "
                "de Gijón, agregando todas las competiciones oficiales incluidas por BDFutbol "
                "(liga, copa y competiciones europeas)."
            ),
            "includedMetrics": ["goals", "matches", "seasons"],
            "tieRule": "Empate técnico: no suma ni resta y mantiene la racha.",
        },
        "source": {
            "name": SOURCE_NAME,
            "url": SOURCE_URL,
            "playerUrlTemplate": PLAYER_URL_TEMPLATE,
            "method": (
                "Página de estadísticas de cada jugador (?p=stats), tabla 'por club' y columna "
                "del primer equipo (escudo 34.png). Se descartan los datos del filial (102.png)."
            ),
            "retrievedAt": generated_at,
            "note": (
                "Datos factuales agregados con fines informativos y educativos. BDFutbol no "
                "patrocina ni avala este proyecto. Las cifras pueden diferir de otras fuentes "
                "por criterios de contabilización de competiciones."
            ),
        },
        "totals": {
            "players": stats["included"],
            "verified": stats["verified"],
            "partial": stats["partial"],
            "seasonsCovered": stats["squadSeasons"],
        },
        "players": players,
    }


def coverage_markdown(stats: dict[str, Any], generated_at: str) -> str:
    partial_rows = "\n".join(
        f"| {p['id']} | {p['displayName']} | {p['matches']} | "
        f"{p['goals'] if p['goals'] is not None else '—'} | "
        f"{p['seasons'] if p['seasons'] is not None else '—'} |"
        for p in stats["partialPlayers"][:80]
    ) or "| — | — | — | — | — |"

    excluded_rows = "\n".join(
        f"| {p['id']} | {p['rawName'] or '—'} | {p['reason']} |"
        for p in stats["excludedNoDataPlayers"][:60]
    ) or "| — | — | — |"

    no_matches_rows = "\n".join(
        f"| {p['id']} | {p['rawName'] or '—'} | 0 |"
        for p in stats["excludedNoMatchesPlayers"][:120]
    ) or "| — | — | — |"

    return f"""# Cobertura de datos

Generado automáticamente por `scripts/build_dataset.py` el {generated_at}.

## Resumen

| Métrica | Valor |
|---|---:|
| Temporadas con plantilla | {stats['squadSeasons']} |
| Jugadores únicos detectados | {stats['uniquePlayersDetected']} |
| Registros extraídos de BDFutbol | {stats['extractedRecords']} |
| Jugadores incluidos en el juego | {stats['included']} |
| Verificación completa | {stats['verified']} |
| Verificación parcial | {stats['partial']} |
| Descartados sin datos por club | {stats['excludedNoData']} |
| Descartados sin partidos | {stats['excludedNoMatches']} |
| Goles totales agregados | {stats['totalGoals']} |
| Partidos totales agregados | {stats['totalMatches']} |

## Criterio de inclusión

Un jugador entra en `data/players.json` si BDFutbol registra al menos un partido
oficial con el primer equipo del Real Sporting. Los valores ausentes se guardan
como `null`; **nunca se rellenan con cero**. Cada métrica del juego filtra a los
jugadores que tienen un valor válido para esa métrica.

- `verified`: partidos, goles y temporadas presentes.
- `partial`: al menos partidos presente, pero falta goles o temporadas.

## Jugadores con verificación parcial

| ID | Nombre | Partidos | Goles | Temporadas |
|---|---|---:|---:|---:|
{partial_rows}

## Jugadores descartados sin datos por club

| ID | Nombre | Motivo |
|---|---|---|
{excluded_rows}

## Jugadores descartados sin partidos oficiales

| ID | Nombre | Partidos |
|---|---|---:|
{no_matches_rows}

> Los jugadores sin partidos oficiales (por ejemplo, convocados que no llegaron a
> debutar) no se incluyen porque no aportan una cifra jugable. Se listan aquí
> para que la exclusión sea auditable; no se rellenan con datos inventados.
"""


def main() -> int:
    if not SQUADS_PATH.exists():
        print(f"ERROR: falta {SQUADS_PATH}. Ejecuta antes scripts/collectors/bdfutbol.py", file=sys.stderr)
        return 1
    if not EXTRACTED_PATH.exists():
        print(f"ERROR: falta {EXTRACTED_PATH}. Ejecuta antes scripts/collectors/bdfutbol.py", file=sys.stderr)
        return 1

    squads = load_json(SQUADS_PATH, {})
    extracted = load_json(EXTRACTED_PATH, {})
    generated_at = datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")

    players, stats = build_players(squads, extracted)
    if len(players) < 100:
        print(
            f"ERROR: solo se han construido {len(players)} jugadores; revisa la recolección.",
            file=sys.stderr,
        )
        return 1

    payload = build_payload(players, stats, generated_at)
    write_text(PLAYERS_PATH, json.dumps(payload, ensure_ascii=False, indent=2))

    coverage = {
        "schemaVersion": 1,
        "generatedAt": generated_at,
        "source": SOURCE_NAME,
        **stats,
    }
    write_text(COVERAGE_JSON_PATH, json.dumps(coverage, ensure_ascii=False, indent=2))
    write_text(COVERAGE_MD_PATH, coverage_markdown(stats, generated_at))

    print(f"Jugadores incluidos: {stats['included']}")
    print(f"  verificados: {stats['verified']} · parciales: {stats['partial']}")
    print(f"  descartados sin datos: {stats['excludedNoData']} · sin partidos: {stats['excludedNoMatches']}")
    print(f"Escrito {PLAYERS_PATH.relative_to(ROOT)}")
    print(f"Escrito {COVERAGE_JSON_PATH.relative_to(ROOT)}")
    print(f"Escrito {COVERAGE_MD_PATH.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
