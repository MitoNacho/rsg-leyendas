"""Tests de los parsers del colector y del constructor de dataset."""
from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.build_dataset import build_players, clean_name  # noqa: E402
from scripts.collectors.bdfutbol import (  # noqa: E402
    normalize_season,
    parse_int,
    parse_player_page,
    parse_squad,
)

SQUAD_HTML = """
<html><body>
<table>
  <tr>
    <th>#</th><th></th><th></th><th>Apodo y Nombre</th><th>Pos</th>
    <th>Edad</th><th>PJ</th><th>PT</th><th>PC</th><th>PS</th>
    <th>C</th><th>Min</th><th>TA</th><th>TR</th><th>G</th>
  </tr>
  <tr>
    <td>1</td><td></td><td></td>
    <td><a href="/es/j/j123.html">Cote</a> José Ángel Valdés Díaz</td>
    <td>DEF</td><td>34</td><td>39</td><td>33</td><td>28</td><td>6</td>
    <td>2</td><td>2996</td><td>8</td><td>0</td><td>4</td>
  </tr>
  <tr>
    <td>2</td><td></td><td></td>
    <td><a href="/es/j/j456.html">Sin datos</a> Jugador de prueba</td>
    <td>MED</td><td>22</td><td>0</td><td>0</td><td>0</td><td>0</td>
    <td>0</td><td>0</td><td>0</td><td>0</td><td>0</td>
  </tr>
</table>
</body></html>
"""

PLAYER_HTML = """
<html>
<head><title>Estadísticas - Quini, Enrique de Castro González - Futbolista | BDFutbol</title></head>
<body>
<table>
  <tr>
    <th>Tipo</th>
    <th><img src="../../i/eg/34.png"/> GIJ</th>
    <th><img src="../../i/eg/102.png"/> SPO</th>
    <th><img src="../../i/eg/3009i.png"/> ROM</th>
  </tr>
  <tr><td>Temporadas</td><td>15 (#4)</td><td>2</td><td>1</td></tr>
  <tr><td>Partidos Jugados</td><td>521 (#3)</td><td>10</td><td>20</td></tr>
  <tr><td>Goles</td><td>272 (#1)</td><td>1</td><td>3</td></tr>
</table>
</body></html>
"""


class SeasonTests(unittest.TestCase):
    def test_normalize_season(self):
        self.assertEqual(normalize_season("1968-69"), "1968-1969")
        self.assertEqual(normalize_season("1999-00"), "1999-2000")
        self.assertEqual(normalize_season("2000-01"), "2000-2001")
        self.assertEqual(normalize_season("2023-24"), "2023-2024")
        self.assertEqual(normalize_season("texto"), "texto")

    def test_parse_int_accepts_rank_suffix(self):
        self.assertEqual(parse_int("160 (#244)"), 160)
        self.assertEqual(parse_int("0"), 0)
        self.assertIsNone(parse_int("-39"))
        self.assertIsNone(parse_int(""))
        self.assertIsNone(parse_int(None))
        self.assertIsNone(parse_int("sin datos"))


class SquadParserTests(unittest.TestCase):
    def test_parse_squad_extrae_enlaces_y_metricas(self):
        players = parse_squad(SQUAD_HTML, "2023-2024")
        self.assertEqual(len(players), 2)
        first = players[0]
        self.assertEqual(first["id"], "123")
        self.assertEqual(first["season"], "2023-2024")
        self.assertIn("Cote", first["raw_name"])
        self.assertEqual(first["league_matches"], 39)
        self.assertEqual(first["league_goals"], 4)
        self.assertEqual(players[1]["league_matches"], 0)

    def test_parse_squad_sin_tabla_devuelve_vacio(self):
        self.assertEqual(parse_squad("<html><body><p>nada</p></body></html>", "2000-2001"), [])


class PlayerParserTests(unittest.TestCase):
    def test_parse_player_page_usa_columna_del_primer_equipo(self):
        record = parse_player_page(PLAYER_HTML, "3268")
        self.assertEqual(record["nickname"], "Quini")
        self.assertEqual(record["name"], "Enrique de Castro González")
        self.assertEqual(record["matches"], 521)
        self.assertEqual(record["goals"], 272)
        self.assertEqual(record["seasons_count"], 15)
        self.assertEqual(record["club_code"], "GIJ")
        self.assertEqual(record["source_url"], "https://www.bdfutbol.com/es/j/j3268.html?p=stats")

    def test_parse_player_page_sin_columna_sporting(self):
        html = """
        <html><head><title>Otro, Jugador - Futbolista</title></head><body>
        <table><tr><th>Tipo</th><th><img src="../../i/eg/3009i.png"/> ROM</th></tr>
        <tr><td>Partidos Jugados</td><td>10</td></tr>
        <tr><td>Goles</td><td>1</td></tr></table></body></html>
        """
        record = parse_player_page(html, "1")
        self.assertIsNone(record["matches"])
        self.assertIsNone(record["goals"])

    def test_clean_name_quita_prefijos_de_bdfutbol(self):
        self.assertEqual(clean_name("Estadísticas - Cote, José Ángel Valdés Díaz - Futbolista"), "Cote, José Ángel Valdés Díaz")
        self.assertEqual(clean_name("Quini, Enrique de Castro González - Futbolista | BDFutbol"), "Quini, Enrique de Castro González")


class BuildPlayersTests(unittest.TestCase):
    def setUp(self):
        self.squads = {
            "2010-2011": [
                {"id": "1", "raw_name": "Uno Jugador", "league_matches": 30, "league_goals": 5},
                {"id": "2", "raw_name": "Dos Jugador", "league_matches": 10, "league_goals": 0},
            ],
            "2011-2012": [
                {"id": "1", "raw_name": "Uno Jugador", "league_matches": 20, "league_goals": 3},
                {"id": "3", "raw_name": "Tres Jugador", "league_matches": 8, "league_goals": 1},
            ],
            "2012-2013": [
                {"id": "4", "raw_name": "Cero Partidos", "league_matches": 0, "league_goals": 0},
                {"id": "5", "raw_name": "Sin Datos", "league_matches": 0, "league_goals": 0},
            ],
        }
        self.extracted = {
            "1": {"name": "Jugador Uno", "nickname": "Uno", "matches": 100, "goals": 10, "seasons_count": 2},
            "2": {"name": "Jugador Dos", "nickname": None, "matches": 5, "goals": None, "seasons_count": 1},
            "3": {"name": "Jugador Tres", "nickname": None, "matches": 8, "goals": 3, "seasons_count": 1},
            "4": {"name": "Cero", "nickname": None, "matches": 0, "goals": 0, "seasons_count": 1},
            "5": {"name": "Sin Datos", "nickname": None, "matches": None, "goals": None, "seasons_count": None},
        }

    def test_build_players_filtra_y_clasifica(self):
        players, stats = build_players(self.squads, self.extracted)
        by_id = {p["id"]: p for p in players}
        self.assertEqual(set(by_id), {"1", "2", "3"})
        self.assertEqual(stats["included"], 3)
        self.assertEqual(stats["verified"], 2)
        self.assertEqual(stats["partial"], 1)
        self.assertEqual(stats["excludedNoData"], 1)
        self.assertEqual(stats["excludedNoMatches"], 1)
        self.assertEqual(stats["missingGoals"], ["2"])
        self.assertEqual(by_id["1"]["displayName"], "Uno")
        self.assertEqual(by_id["1"]["firstSeason"], "2010-2011")
        self.assertEqual(by_id["1"]["lastSeason"], "2011-2012")
        self.assertEqual(by_id["1"]["seasons"], 2)
        self.assertEqual(by_id["2"]["verification"], "partial")
        self.assertIsNone(by_id["2"]["goals"])

    def test_build_players_ordena_por_goles(self):
        players, _ = build_players(self.squads, self.extracted)
        self.assertEqual([p["id"] for p in players], ["1", "3", "2"])

    def test_build_players_no_rellena_desconocidos_con_cero(self):
        players, _ = build_players(self.squads, self.extracted)
        partial = next(p for p in players if p["id"] == "2")
        self.assertIsNone(partial["goals"])


if __name__ == "__main__":
    unittest.main()
