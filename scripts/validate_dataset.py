"""Valida el dataset público antes de publicarlo.

Comprueba esquema, tipos, unicidad, coherencia básica y algunos anclajes
históricos verificados manualmente. Sale con código 1 si algo falla.

Uso:
  python scripts/validate_dataset.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
PLAYERS_PATH = ROOT / "data" / "players.json"

REQUIRED_PLAYER_FIELDS = {
    "id",
    "name",
    "displayName",
    "matches",
    "goals",
    "seasons",
    "verification",
    "sourceUrl",
}

# Anclajes comprobados contra la tabla por club de BDFutbol (consulta 2026-12-04).
KNOWN_TOTALS = {
    "3268": {"displayName": "Quini", "matches": 521, "goals": 272, "seasons": 15},
}

errors: list[str] = []
warnings: list[str] = []


def fail(message: str) -> None:
    errors.append(message)


def warn(message: str) -> None:
    warnings.append(message)


def is_int(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def validate_player(player: Any, index: int) -> None:
    where = f"players[{index}]"
    if not isinstance(player, dict):
        fail(f"{where}: no es un objeto")
        return
    missing = REQUIRED_PLAYER_FIELDS - player.keys()
    if missing:
        fail(f"{where}: faltan campos {sorted(missing)}")
        return

    if not isinstance(player["id"], str) or not player["id"].strip():
        fail(f"{where}: id inválido")
    if not isinstance(player["name"], str) or not player["name"].strip():
        fail(f"{where}: name vacío")
    if not isinstance(player["displayName"], str) or not player["displayName"].strip():
        fail(f"{where}: displayName vacío")
    if not isinstance(player["sourceUrl"], str) or not player["sourceUrl"].startswith("https://www.bdfutbol.com/"):
        fail(f"{where}: sourceUrl no apunta a BDFutbol")

    for field in ("matches", "goals", "seasons"):
        value = player[field]
        if value is not None and (not is_int(value) or value < 0):
            fail(f"{where}: {field} debe ser entero >= 0 o null, no {value!r}")

    if not is_int(player["matches"]) or player["matches"] < 1:
        fail(f"{where}: todo jugador incluido debe tener al menos 1 partido")
    if player["verification"] not in {"verified", "partial"}:
        fail(f"{where}: verification desconocida {player['verification']!r}")
    if player["verification"] == "verified":
        if player["goals"] is None or player["seasons"] is None:
            fail(f"{where}: marcado verified pero faltan goles/temporadas")
    if player["verification"] == "partial" and player["goals"] is not None and player["seasons"] is not None:
        warn(f"{where}: marcado partial pero tiene todas las métricas")


def main() -> int:
    if not PLAYERS_PATH.exists():
        print(f"ERROR: falta {PLAYERS_PATH}", file=sys.stderr)
        return 1

    payload = json.loads(PLAYERS_PATH.read_text(encoding="utf-8"))
    if not isinstance(payload, dict):
        print("ERROR: el dataset raíz no es un objeto", file=sys.stderr)
        return 1
    if payload.get("schemaVersion") != 1:
        fail(f"schemaVersion inesperada: {payload.get('schemaVersion')!r}")
    if not isinstance(payload.get("generatedAt"), str):
        fail("generatedAt ausente")
    if not isinstance(payload.get("source"), dict):
        fail("source ausente")

    players = payload.get("players")
    if not isinstance(players, list):
        print("ERROR: players no es una lista", file=sys.stderr)
        return 1
    if len(players) < 100:
        fail(f"solo hay {len(players)} jugadores (se esperaban al menos 100)")

    ids: set[str] = set()
    seen_goals = 0
    seen_matches = 0
    for index, player in enumerate(players):
        validate_player(player, index)
        if isinstance(player, dict) and isinstance(player.get("id"), str):
            if player["id"] in ids:
                fail(f"id duplicado: {player['id']}")
            ids.add(player["id"])
            if is_int(player.get("goals")):
                seen_goals += 1
            if is_int(player.get("matches")):
                seen_matches += 1

    if seen_goals < 100:
        fail(f"solo {seen_goals} jugadores con goles válidos")
    if seen_matches < 100:
        fail(f"solo {seen_matches} jugadores con partidos válidos")

    by_id = {p["id"]: p for p in players if isinstance(p, dict) and isinstance(p.get("id"), str)}
    for player_id, expected in KNOWN_TOTALS.items():
        player = by_id.get(player_id)
        if player is None:
            warn(f"anclaje {player_id} ({expected['displayName']}) no está en el dataset")
            continue
        for field in ("matches", "goals", "seasons"):
            if player.get(field) != expected[field]:
                fail(
                    f"anclaje {player_id} ({expected['displayName']}): {field}="
                    f"{player.get(field)!r}, esperado {expected[field]!r}"
                )
        if player.get("displayName") != expected["displayName"]:
            warn(
                f"anclaje {player_id}: displayName={player.get('displayName')!r}, "
                f"esperado {expected['displayName']!r}"
            )

    totals = payload.get("totals") or {}
    if totals.get("players") != len(players):
        warn(f"totals.players={totals.get('players')!r} no coincide con {len(players)}")

    if errors:
        print("VALIDACIÓN FALLIDA:")
        for message in errors:
            print(f"  - {message}")
        if warnings:
            print("Avisos:")
            for message in warnings:
                print(f"  - {message}")
        return 1

    print(f"Dataset válido: {len(players)} jugadores ({seen_goals} con goles, {seen_matches} con partidos).")
    for message in warnings:
        print(f"Aviso: {message}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
