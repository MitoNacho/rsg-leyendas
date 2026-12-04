"""Colector de datos históricos del Real Sporting de Gijón desde BDFutbol.

Uso responsable:
- Respeta robots.txt (las páginas de club/jugador no están prohibidas).
- Cachea todo en disco para no repetir peticiones.
- Aplica un retardo entre peticiones y reintentos con backoff.
- No se ejecuta durante las partidas: es un proceso offline.

El HTML de BDFutbol es pesado; por eso se cachean las páginas de temporada y
solo se guarda el resultado extraído de cada jugador.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import requests
from bs4 import BeautifulSoup

BASE = "https://www.bdfutbol.com"
TEAM_ID = "34"
TEAM_URL = f"{BASE}/es/e/e{TEAM_ID}.html"
USER_AGENT = "SportingHigherOrLower/1.0 (proyecto educativo sin ánimo de lucro; contacto: repositorio local)"
ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data" / "raw" / "bdfutbol"
SQUADS_CACHE = RAW / "squads.json"
PLAYERS_CACHE = RAW / "players_extracted.json"
SEASONS_CACHE = RAW / "seasons.json"

SPORTING_ALIASES = {
    "gijón",
    "gijon",
    "sporting de gijón",
    "sporting de gijon",
    "sporting gijón",
    "sporting gijon",
    "real sporting de gijón",
    "real sporting de gijon",
    "gijón (1940-1970)",
}

SEASON_RE = re.compile(r"/t/t(\d{4})-(\d{2})" + TEAM_ID + r"\.html$")
INT_RE = re.compile(r"^\s*(-?\d+)")


def normalize_season(value: str) -> str:
    """'1968-69' -> '1968-1969'. Mantiene el formato YYYY-YYYY del esquema."""
    m = re.fullmatch(r"(\d{4})-(\d{2})", value.strip())
    if not m:
        return value.strip()
    start, end2 = m.group(1), m.group(2)
    century = start[:2]
    end = century + end2
    # Si el año final queda antes del inicial, es un cambio de siglo.
    if int(end) < int(start):
        end = str(int(century) + 1).zfill(2) + end2
    return f"{start}-{end}"


def clean_text(value: str) -> str:
    return re.sub(r"\s+", " ", value.replace("⬤", " ")).strip()


def parse_int(value: str | None) -> int | None:
    if value is None:
        return None
    m = INT_RE.match(value.strip())
    if not m:
        return None
    n = int(m.group(1))
    return n if n >= 0 else None


@dataclass
class Client:
    delay: float = 0.6
    timeout: int = 60
    retries: int = 3
    force: bool = False
    session: requests.Session = field(default_factory=requests.Session)
    last_request_at: float = 0.0
    requests_made: int = 0

    def __post_init__(self) -> None:
        self.session.headers.update(
            {
                "User-Agent": USER_AGENT,
                "Accept-Language": "es-ES,es;q=0.9",
                "Accept": "text/html,application/xhtml+xml",
            }
        )

    def _throttle(self) -> None:
        elapsed = time.monotonic() - self.last_request_at
        if elapsed < self.delay:
            time.sleep(self.delay - elapsed)
        self.last_request_at = time.monotonic()

    def get_text(self, url: str, cache: Path | None = None) -> str:
        if cache is not None and cache.exists() and not self.force:
            return cache.read_text(encoding="utf-8")
        last_error: Exception | None = None
        for attempt in range(1, self.retries + 1):
            try:
                self._throttle()
                response = self.session.get(url, timeout=self.timeout)
                self.requests_made += 1
                if response.status_code == 404:
                    raise FileNotFoundError(f"404: {url}")
                response.raise_for_status()
                response.encoding = "utf-8"
                text = response.text
                if cache is not None:
                    cache.parent.mkdir(parents=True, exist_ok=True)
                    cache.write_text(text, encoding="utf-8")
                return text
            except FileNotFoundError:
                raise
            except Exception as exc:  # noqa: BLE001 - se reintenta y se reporta
                last_error = exc
                wait = min(30, 2 ** attempt)
                print(f"  aviso: fallo {attempt}/{self.retries} en {url}: {exc}. Reintento en {wait}s", flush=True)
                time.sleep(wait)
        raise RuntimeError(f"No se pudo descargar {url}: {last_error}")


def load_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return default


def save_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(path)


def get_seasons(client: Client) -> list[str]:
    cached = load_json(SEASONS_CACHE, None)
    if cached and not client.force:
        return cached
    html = client.get_text(TEAM_URL, cache=RAW / "team.html")
    soup = BeautifulSoup(html, "lxml")
    seasons = set()
    for anchor in soup.find_all("a", href=True):
        m = SEASON_RE.search(anchor["href"])
        if m:
            seasons.add(normalize_season(f"{m.group(1)}-{m.group(2)}"))
    result = sorted(seasons, key=lambda s: int(s[:4]))
    save_json(SEASONS_CACHE, result)
    return result


def squad_url(season: str) -> str:
    start, end = season.split("-")
    short = end[-2:]
    return f"{BASE}/es/t/t{start}-{short}{TEAM_ID}.html"


def parse_squad(html: str, season: str) -> list[dict[str, Any]]:
    soup = BeautifulSoup(html, "lxml")
    for table in soup.find_all("table"):
        rows = table.find_all("tr")
        if len(rows) < 2:
            continue
        header = [clean_text(c.get_text(" ", strip=True)) for c in rows[0].find_all(["td", "th"])]
        joined = " ".join(header).lower()
        if "apodo" not in joined and "jugador" not in joined:
            continue
        # La tabla de plantilla tiene una columna con apodo+nombre y enlaces /j/jNNN.html
        name_idx = next((i for i, h in enumerate(header) if "apodo" in h.lower() or "jugador" in h.lower()), 3)
        pj_idx = next((i for i, h in enumerate(header) if h.strip().upper() == "PJ"), None)
        g_idx = next((i for i, h in enumerate(header) if h.strip().upper() == "G"), None)
        players: list[dict[str, Any]] = []
        for row in rows[1:]:
            cells = row.find_all(["td", "th"])
            if len(cells) <= name_idx:
                continue
            link = cells[name_idx].find("a", href=re.compile(r"/j/j\d+\.html$"))
            if not link:
                continue
            m = re.search(r"/j/j(\d+)\.html$", link["href"])
            if not m:
                continue
            player_id = m.group(1)
            raw_name = clean_text(cells[name_idx].get_text(" ", strip=True))
            if not raw_name:
                raw_name = clean_text(link.get_text(" ", strip=True))
            players.append(
                {
                    "id": player_id,
                    "raw_name": raw_name,
                    "season": season,
                    "league_matches": parse_int(cells[pj_idx].get_text(strip=True)) if pj_idx is not None and pj_idx < len(cells) else None,
                    "league_goals": parse_int(cells[g_idx].get_text(strip=True)) if g_idx is not None and g_idx < len(cells) else None,
                }
            )
        if players:
            return players
    return []


def player_url(player_id: str) -> str:
    return f"{BASE}/es/j/j{player_id}.html?p=stats"


def parse_player_page(html: str, player_id: str) -> dict[str, Any]:
    soup = BeautifulSoup(html, "lxml")
    title = clean_text(soup.title.get_text(" ", strip=True)) if soup.title else ""
    title = re.sub(r"\s*\|\s*BDFutbol\s*$", "", title)
    title = re.sub(r"^Estadísticas\s*-\s*", "", title)
    title = re.sub(r"\s*-\s*(Futbolista|Entrenador|Árbitro).*$", "", title)
    nickname = None
    full_name = title
    if "," in title:
        nickname, full_name = [part.strip() for part in title.split(",", 1)]
    record: dict[str, Any] = {
        "id": player_id,
        "name": full_name or title,
        "nickname": nickname,
        "matches": None,
        "goals": None,
        "seasons_count": None,
        "club_code": None,
        "source_url": player_url(player_id),
    }

    for table in soup.find_all("table"):
        rows = table.find_all("tr")
        if len(rows) < 3:
            continue
        header_cells = rows[0].find_all(["td", "th"])
        header = [clean_text(c.get_text(" ", strip=True)) for c in header_cells]
        if not header or header[0].lower() != "tipo":
            continue
        # El código del primer equipo cambia con la época (GIJ, SPR…). El escudo
        # enlaza a /i/eg/34.png; el filial usa /i/eg/102.png. Se usa la imagen
        # para no confundir Sporting de Gijón con Sporting de Gijón B.
        sporting_idx: int | None = None
        for i, cell in enumerate(header_cells):
            if i == 0:
                continue
            img = cell.find("img")
            src = img.get("src", "") if img else ""
            title_attr = (cell.get("title") or "").strip().lower()
            if src.replace("\\", "/").endswith("/34.png") or title_attr in {"sporting de gijón", "gijón", "real sporting de gijón"}:
                sporting_idx = i
                break
        if sporting_idx is None:
            continue
        values: dict[str, str] = {}
        for row in rows[1:]:
            cells = row.find_all(["td", "th"])
            if len(cells) <= sporting_idx:
                continue
            key = clean_text(cells[0].get_text(" ", strip=True))
            values[key] = clean_text(cells[sporting_idx].get_text(" ", strip=True))
        if "Partidos Jugados" in values or "Goles" in values:
            record["club_code"] = header[sporting_idx]
            record["matches"] = parse_int(values.get("Partidos Jugados"))
            record["goals"] = parse_int(values.get("Goles"))
            record["seasons_count"] = parse_int(values.get("Temporadas"))
            return record
    return record


def collect(
    seasons_limit: int | None = None,
    players_limit: int | None = None,
    delay: float = 0.6,
    force: bool = False,
    season_from: str | None = None,
    season_to: str | None = None,
) -> None:
    client = Client(delay=delay, force=force)
    seasons = get_seasons(client)
    print(f"Temporadas detectadas: {len(seasons)} ({seasons[0]} … {seasons[-1]})", flush=True)
    if season_from:
        seasons = [s for s in seasons if s >= season_from]
    if season_to:
        seasons = [s for s in seasons if s <= season_to]
    if seasons_limit:
        seasons = seasons[:seasons_limit]

    squads = load_json(SQUADS_CACHE, {})
    extracted = load_json(PLAYERS_CACHE, {})
    season_cache_dir = RAW / "seasons"
    season_cache_dir.mkdir(parents=True, exist_ok=True)

    for index, season in enumerate(seasons, 1):
        if season in squads:
            print(f"[{index}/{len(seasons)}] {season}: cacheado ({len(squads[season])} jugadores)", flush=True)
            continue
        url = squad_url(season)
        cache = season_cache_dir / f"{season}.html"
        try:
            html = client.get_text(url, cache=cache)
            players = parse_squad(html, season)
        except FileNotFoundError:
            players = []
            print(f"[{index}/{len(seasons)}] {season}: sin página de plantilla", flush=True)
        except Exception as exc:  # noqa: BLE001
            print(f"[{index}/{len(seasons)}] {season}: ERROR {exc}", flush=True)
            continue
        squads[season] = players
        save_json(SQUADS_CACHE, squads)
        print(f"[{index}/{len(seasons)}] {season}: {len(players)} jugadores", flush=True)

    # Universo de jugadores y temporadas en las que pertenecieron al primer equipo.
    universe: dict[str, dict[str, Any]] = {}
    for season, players in squads.items():
        for p in players:
            entry = universe.setdefault(
                p["id"],
                {"id": p["id"], "raw_name": p["raw_name"], "seasons": set(), "league_matches": 0, "league_goals": 0},
            )
            entry["seasons"].add(season)
            if p.get("league_matches"):
                entry["league_matches"] += p["league_matches"]
            if p.get("league_goals"):
                entry["league_goals"] += p["league_goals"]
            if len(p["raw_name"]) > len(entry["raw_name"]):
                entry["raw_name"] = p["raw_name"]

    print(f"Jugadores únicos: {len(universe)}", flush=True)
    pending = [pid for pid in sorted(universe, key=lambda x: int(x)) if pid not in extracted]
    if players_limit:
        pending = pending[:players_limit]
    print(f"Pendientes de estadísticas: {len(pending)}", flush=True)

    for index, pid in enumerate(pending, 1):
        try:
            html = client.get_text(player_url(pid))
            record = parse_player_page(html, pid)
        except FileNotFoundError:
            record = {"id": pid, "name": universe[pid]["raw_name"], "nickname": None, "matches": None, "goals": None, "seasons_count": None, "club_code": None, "source_url": player_url(pid), "error": "404"}
        except Exception as exc:  # noqa: BLE001
            print(f"  [{index}/{len(pending)}] j{pid}: ERROR {exc}", flush=True)
            continue
        extracted[pid] = record
        if index % 10 == 0 or index == len(pending):
            save_json(PLAYERS_CACHE, extracted)
        print(
            f"[{index}/{len(pending)}] j{pid} {record.get('nickname') or record.get('name')}: "
            f"{record.get('matches')} PJ / {record.get('goals')} G",
            flush=True,
        )

    save_json(PLAYERS_CACHE, extracted)
    print(f"Extraídos: {len(extracted)}. Peticiones realizadas: {client.requests_made}", flush=True)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Recolector BDFutbol para Sporting Higher or Lower")
    parser.add_argument("--seasons-limit", type=int, default=None, help="Limitar número de temporadas (pruebas)")
    parser.add_argument("--season-from", type=str, default=None, help="Primera temporada, p. ej. 2023-2024")
    parser.add_argument("--season-to", type=str, default=None, help="Última temporada, p. ej. 2023-2024")
    parser.add_argument("--players-limit", type=int, default=None, help="Limitar número de jugadores a consultar")
    parser.add_argument("--delay", type=float, default=0.6, help="Segundos entre peticiones")
    parser.add_argument("--force", action="store_true", help="Ignorar caché de temporadas/equipo")
    args = parser.parse_args(argv)
    collect(
        seasons_limit=args.seasons_limit,
        players_limit=args.players_limit,
        delay=args.delay,
        force=args.force,
        season_from=args.season_from,
        season_to=args.season_to,
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
