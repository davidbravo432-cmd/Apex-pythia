#!/usr/bin/env python3
"""
Apex Sports Intelligence — Recruitment Data Scraping Pipeline
=============================================================
Collects public stats, video links, and biographical data for youth and
college athletes across multiple sports. Outputs clean JSON records
ready for the Recruitment Ranking Engine.

Architecture:
  Config → Scraper(s) → Normalizer → Deduplicator → JSON Output
                              ↕
                    Synthetic Data Generator (test mode)

Usage:
  # List available sports/leagues
  python recruitment_scraper.py --list-sources

  # Scrape with synthetic data (test mode)
  python recruitment_scraper.py --sport soccer --league ncaa --mode synthetic -o recruits.json

  # Scrape real web sources (if available)
  python recruitment_scraper.py --sport basketball --league ncaa --mode web -o recruits.json

  # Custom parameters
  python recruitment_scraper.py --sport soccer --league ncaa --team "University" --max 50

Dependencies:
  Python 3.10+ standard library only. No external packages required.
"""

import argparse
import csv
import hashlib
import html.parser
import io
import json
import math
import os
import random
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass, field, asdict
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional, Tuple


# ═══════════════════════════════════════════════════════════════
# Data Schema
# ═══════════════════════════════════════════════════════════════

@dataclass
class AthleteRecord:
    """
    Canonical athlete record. All scrapers normalize to this schema.
    Fields marked [REQUIRED] must be present; others may be null.
    """
    # Identity
    record_id: str = ""                    # [REQUIRED] Unique hash-based ID
    source: str = ""                       # [REQUIRED] Data source name
    source_url: str = ""                   # Original URL (if scraped)

    # Bio
    full_name: str = ""                    # [REQUIRED]
    position: str = ""                     # e.g. "Forward", "QB", "PG"
    jersey_number: Optional[int] = None
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    age: Optional[int] = None
    graduation_year: Optional[int] = None

    # School / Team
    school: str = ""                       # [REQUIRED]
    school_type: str = ""                  # "high_school" | "college" | "club"
    team_name: str = ""
    league: str = ""                       # e.g. "NCAA D1", "NJCAA"
    conference: str = ""

    # Stats (per-season averages)
    games_played: Optional[int] = None
    minutes_per_game: Optional[float] = None
    points_per_game: Optional[float] = None
    rebounds_per_game: Optional[float] = None
    assists_per_game: Optional[float] = None
    steals_per_game: Optional[float] = None
    blocks_per_game: Optional[float] = None
    field_goal_pct: Optional[float] = None    # 0.0 - 1.0
    three_point_pct: Optional[float] = None   # 0.0 - 1.0
    free_throw_pct: Optional[float] = None    # 0.0 - 1.0

    # Sport-specific stats (stored as key-value for flexibility)
    extra_stats: Dict[str, float] = field(default_factory=dict)

    # Video / Media
    video_highlights: List[str] = field(default_factory=list)
    photo_url: Optional[str] = None

    # Ranking / Scouting
    stars_rating: Optional[int] = None       # 1-5
    national_rank: Optional[int] = None
    position_rank: Optional[int] = None
    state_rank: Optional[int] = None
    scouting_report: str = ""

    # Metadata
    ingested_at: str = ""                   # ISO timestamp
    sport: str = ""                         # [REQUIRED]
    season: str = ""

    def compute_id(self) -> str:
        """Generate a deterministic unique ID from key fields."""
        raw = f"{self.source}|{self.sport}|{self.full_name}|{self.school}|{self.graduation_year}"
        return hashlib.sha256(raw.encode()).hexdigest()[:16]


# ═══════════════════════════════════════════════════════════════
# Sport/League Configuration
# ═══════════════════════════════════════════════════════════════

SPORT_CONFIGS = {
    "basketball": {
        "label": "Basketball",
        "leagues": ["ncaa-d1", "ncaa-d2", "ncaa-d3", "njcaa", "high-school"],
        "stat_fields": [
            "points_per_game", "rebounds_per_game", "assists_per_game",
            "steals_per_game", "blocks_per_game",
            "field_goal_pct", "three_point_pct", "free_throw_pct",
        ],
        "positions": ["PG", "SG", "SF", "PF", "C"],
        "extra_stats": ["turnovers_pg", "fouls_pg", "plus_minus"],
    },
    "soccer": {
        "label": "Soccer",
        "leagues": ["ncaa-d1", "ncaa-d2", "ncaa-d3", "high-school", "academy"],
        "stat_fields": [
            "goals", "assists", "games_played", "minutes_per_game",
            "shots_on_goal", "saves",
        ],
        "positions": ["GK", "CB", "LB", "RB", "CM", "CAM", "LM", "RM", "LW", "RW", "ST", "CF"],
        "extra_stats": ["pass_accuracy", "tackles_pg", "interceptions_pg", "crosses_pg"],
    },
    "football": {
        "label": "American Football",
        "leagues": ["ncaa-d1", "ncaa-d2", "ncaa-d3", "high-school", "junior-college"],
        "stat_fields": [
            "games_played", "touchdowns", "yards", "completions", "attempts",
            "interceptions", "tackles", "sacks",
        ],
        "positions": ["QB", "RB", "WR", "TE", "OL", "DL", "LB", "CB", "S", "K", "P"],
        "extra_stats": ["passer_rating", "yards_per_carry", "catch_pct", "forced_fumbles"],
    },
    "baseball": {
        "label": "Baseball",
        "leagues": ["ncaa-d1", "ncaa-d2", "ncaa-d3", "high-school", "junior-college"],
        "stat_fields": [
            "games_played", "batting_avg", "home_runs", "rbi",
            "stolen_bases", "era", "strikeouts", "wins",
        ],
        "positions": ["P", "C", "1B", "2B", "3B", "SS", "LF", "CF", "RF", "DH"],
        "extra_stats": ["obp", "slg", "ops", "whip", "k_per_9"],
    },
}

# Known web sources (for real scraping mode)
WEB_SOURCES = {
    "ncaa-d1_basketball": {
        "base_url": "https://www.ncaa.com/stats/basketball-men/d1",
        "team_roster_pattern": "/team/{team_id}/roster",
        "rate_limit": 1.0,  # seconds between requests
    },
    "ncaa-d1_soccer": {
        "base_url": "https://www.ncaa.com/stats/soccer-men/d1",
        "rate_limit": 1.0,
    },
    "ncaa-d1_football": {
        "base_url": "https://www.ncaa.com/stats/football/fbs",
        "rate_limit": 1.0,
    },
}


# ═══════════════════════════════════════════════════════════════
# HTML Parser (for real scraping)
# ═══════════════════════════════════════════════════════════════

class TableParser(html.parser.HTMLParser):
    """Lightweight HTML table parser. Extracts all <table> data."""

    def __init__(self):
        super().__init__()
        self.tables: List[List[List[str]]] = []
        self._current_table: List[List[str]] = []
        self._current_row: List[str] = []
        self._current_cell: str = ""
        self._in_table = False
        self._in_row = False
        self._in_cell = False
        self._in_thead = False
        self._in_tbody = False
        self._skip_tags = {"script", "style", "noscript", "header", "footer", "nav"}

    def handle_starttag(self, tag, attrs):
        tag = tag.lower()
        if tag == "table":
            self._current_table = []
            self._in_table = True
        elif tag == "thead":
            self._in_thead = True
        elif tag == "tbody":
            self._in_tbody = True
        elif tag == "tr" and self._in_table:
            self._current_row = []
            self._in_row = True
        elif tag in ("td", "th") and self._in_row:
            self._current_cell = ""
            self._in_cell = True

    def handle_endtag(self, tag):
        tag = tag.lower()
        if tag == "table":
            if self._current_table:
                self.tables.append(self._current_table)
            self._in_table = False
        elif tag == "thead":
            self._in_thead = False
        elif tag == "tbody":
            self._in_tbody = False
        elif tag == "tr" and self._in_row:
            if self._current_cell:
                self._current_row.append(self._current_cell.strip())
            self._current_row.append("")  # placeholder
            if self._current_row:
                self._current_table.append(self._current_row)
            self._in_row = False
        elif tag in ("td", "th") and self._in_cell:
            self._current_row.append(self._current_cell.strip())
            self._in_cell = False

    def handle_data(self, data):
        if self._in_cell:
            self._current_cell += data


def parse_html_tables(html_content: str) -> List[List[List[str]]]:
    """Parse HTML and return all tables as list of rows of cells."""
    parser = TableParser()
    parser.feed(html_content)
    return parser.tables


# ═══════════════════════════════════════════════════════════════
# HTTP Client with Rate Limiting
# ═══════════════════════════════════════════════════════════════

class RateLimitedClient:
    """HTTP client with per-domain rate limiting and error recovery."""

    def __init__(self, default_delay: float = 1.0, max_retries: int = 3):
        self.default_delay = default_delay
        self.max_retries = max_retries
        self._last_request: Dict[str, float] = {}
        self.user_agent = (
            "Mozilla/5.0 (compatible; ApexSportsIntelligence/1.0; "
            "+https://apexsportsintelligence.com/bot)"
        )
        self.stats = {"requests": 0, "errors": 0, "retries": 0}

    def fetch(self, url: str, delay: Optional[float] = None) -> Optional[str]:
        """
        Fetch a URL with rate limiting and retries.
        Returns HTML content as string, or None on failure.
        """
        domain = urllib.parse.urlparse(url).netloc
        dl = delay if delay is not None else self.default_delay

        # Rate limit
        last = self._last_request.get(domain, 0.0)
        since_last = time.time() - last
        if since_last < dl:
            time.sleep(dl - since_last)

        # Retry loop
        for attempt in range(self.max_retries):
            try:
                req = urllib.request.Request(
                    url,
                    headers={"User-Agent": self.user_agent}
                )
                with urllib.request.urlopen(req, timeout=15) as resp:
                    html = resp.read().decode("utf-8", errors="replace")
                self.stats["requests"] += 1
                self._last_request[domain] = time.time()
                return html

            except urllib.error.HTTPError as e:
                self.stats["errors"] += 1
                if e.code == 429:
                    # Rate limited — back off
                    retry_after = int(e.headers.get("Retry-After", "5"))
                    time.sleep(retry_after + 1)
                    continue
                elif e.code == 404:
                    return None  # Not found, no retry
                else:
                    if attempt < self.max_retries - 1:
                        self.stats["retries"] += 1
                        time.sleep(2 ** attempt)  # Exponential backoff
                    else:
                        return None

            except (urllib.error.URLError, OSError) as e:
                self.stats["errors"] += 1
                if attempt < self.max_retries - 1:
                    self.stats["retries"] += 1
                    time.sleep(2 ** attempt)
                else:
                    print(f"  [WARN] Failed to fetch {url}: {e}", file=sys.stderr)
                    return None

        return None


# ═══════════════════════════════════════════════════════════════
# Web Scraper Implementations
# ═══════════════════════════════════════════════════════════════

class WebScraper:
    """Base class for sport-specific web scrapers."""

    def __init__(self, client: RateLimitedClient, config: dict):
        self.client = client
        self.config = config

    def scrape(self, **kwargs) -> List[AthleteRecord]:
        raise NotImplementedError


class NCAAStatsScraper(WebScraper):
    """
    Scraper for NCAA.com public stats pages.
    This is a template implementation — real NCAA.com pages have varying
    structures. We demonstrate the pattern with table parsing.
    """

    BASE_URL = "https://www.ncaa.com/stats"

    def scrape(self, sport: str = "basketball", division: str = "d1",
               max_athletes: int = 50, **kwargs) -> List[AthleteRecord]:
        """
        Attempt to scrape NCAA stats. Returns empty list if page is
        inaccessible (expected — real scraping requires site-specific parsers).
        """
        sport_slug = {
            "basketball": "basketball-men",
            "soccer": "soccer-men",
            "football": "football",
        }.get(sport, sport)

        url = f"{self.BASE_URL}/{sport_slug}/{division}/current"
        print(f"  [SCRAPE] Fetching {url}...", file=sys.stderr)

        html = self.client.fetch(url, delay=2.0)
        if not html:
            print(f"  [SKIP] Cannot access {url} (may require auth)", file=sys.stderr)
            return []

        tables = parse_html_tables(html)
        records = []

        if tables:
            # Attempt to parse first table as athlete data
            for row in tables[0][1:]:  # Skip header row
                if len(row) < 4:
                    continue
                rec = AthleteRecord(
                    source="ncaa.com",
                    source_url=url,
                    sport=sport,
                    league=f"NCAA {division.upper()}",
                    full_name=row[0] if len(row) > 0 else "",
                    school=row[1] if len(row) > 1 else "",
                    games_played=self._parse_int(row[2]) if len(row) > 2 else None,
                    ingested_at=datetime.now().isoformat(),
                )
                rec.record_id = rec.compute_id()
                records.append(rec)

                if len(records) >= max_athletes:
                    break

        print(f"  [SCRAPE] Found {len(records)} athletes from NCAA", file=sys.stderr)
        return records

    @staticmethod
    def _parse_int(val: str) -> Optional[int]:
        try:
            return int(val.strip())
        except (ValueError, AttributeError):
            return None


# ═══════════════════════════════════════════════════════════════
# Synthetic Data Generator
# ═══════════════════════════════════════════════════════════════

class SyntheticDataGenerator:
    """
    Generates realistic synthetic athlete data for testing and development.
    Used when real web sources are unavailable or for demo purposes.
    """

    FIRST_NAMES = [
        "James", "Marcus", "Jordan", "Isaiah", "Elijah", "Tyler", "Cameron",
        "Aiden", "Jayden", "Ethan", "Mason", "Logan", "Lucas", "Noah",
        "Jackson", "Aiden", "Grayson", "Carter", "Wyatt", "Oliver",
        "Sophia", "Olivia", "Emma", "Ava", "Mia", "Isabella", "Riley",
        "Aria", "Zoe", "Lily", "Ella", "Hailey", "Emily", "Abigail",
        "Madison", "Charlotte", "Harper", "Avery", "Sofia", "Chloe",
    ]

    LAST_NAMES = [
        "Williams", "Johnson", "Brown", "Jones", "Garcia", "Miller", "Davis",
        "Rodriguez", "Martinez", "Hernandez", "Lopez", "Gonzalez", "Wilson",
        "Anderson", "Thomas", "Taylor", "Moore", "Jackson", "Martin", "Lee",
        "Perez", "Thompson", "White", "Harris", "Sanchez", "Clark", "Ramirez",
        "Lewis", "Robinson", "Walker", "Young", "Allen", "King", "Wright",
        "Scott", "Torres", "Nguyen", "Hill", "Flores", "Green",
    ]

    SCHOOLS = {
        "ncaa-d1": [
            "University of North Carolina", "Duke University", "University of Kentucky",
            "University of Kansas", "University of Michigan", "Ohio State University",
            "University of Texas", "UCLA", "University of Florida", "Louisiana State University",
            "University of Alabama", "University of Georgia", "University of Notre Dame",
            "Stanford University", "University of Southern California",
            "University of Miami", "University of Oregon", "Auburn University",
            "Texas A&M University", "University of Oklahoma",
        ],
        "ncaa-d2": [
            "Grand Valley State University", "University of West Florida",
            "Northwest Missouri State", "University of Indianapolis",
            "Colorado School of Mines", "Ferris State University",
            "Wingate University", "Valdosta State University",
            "Lenoir-Rhyne University", "University of Minnesota Duluth",
        ],
        "high-school": [
            "IMG Academy", "Montverde Academy", "Oak Hill Academy",
            "Sierra Canyon School", "Mater Dei High School", "DeMatha Catholic High School",
            "St. John's College High School", "Bishop Gorman High School",
            "St. Frances Academy", "Sunrise Christian Academy",
        ],
        "academy": [
            "FC Dallas Academy", "LA Galaxy Academy", "Seattle Sounders Academy",
            "Atlanta United Academy", "Philadelphia Union Academy",
            "Sporting KC Academy", "New York Red Bulls Academy",
            "Toronto FC Academy", "Portland Timbers Academy",
            "Real Salt Lake Academy",
        ],
    }

    NCAA_CONFERENCES = {
        "University of North Carolina": "ACC", "Duke University": "ACC",
        "University of Kentucky": "SEC", "University of Kansas": "Big 12",
        "University of Michigan": "Big Ten", "Ohio State University": "Big Ten",
        "University of Texas": "Big 12", "UCLA": "Pac-12",
        "University of Florida": "SEC", "Louisiana State University": "SEC",
        "University of Alabama": "SEC", "University of Georgia": "SEC",
        "University of Notre Dame": "ACC", "Stanford University": "Pac-12",
        "University of Southern California": "Pac-12",
        "University of Miami": "ACC", "University of Oregon": "Pac-12",
        "Auburn University": "SEC", "Texas A&M University": "SEC",
        "University of Oklahoma": "SEC",
    }

    VIDEO_PLATFORMS = [
        "https://www.hudl.com/athlete/{id}",
        "https://www.youtube.com/@{name}highlights",
        "https://www.maxpreps.com/athlete/{name}/video/",
        "https://www.ncsasports.org/athlete/{name}/profile",
    ]

    def __init__(self, seed: int = 42, sport: str = "basketball"):
        self.rng = random.Random(seed)
        self.sport = sport
        self.config = SPORT_CONFIGS.get(sport, SPORT_CONFIGS["basketball"])
        self._used_names: set = set()

    def generate(self, count: int, league: str = "ncaa-d1",
                 team: Optional[str] = None) -> List[AthleteRecord]:
        """Generate `count` synthetic athlete records."""
        records = []
        for _ in range(count):
            rec = self._generate_one(league, team)
            records.append(rec)
        return records

    def _generate_one(self, league: str, team: Optional[str]) -> AthleteRecord:
        """Generate a single synthetic athlete record."""
        # Unique name
        while True:
            first = self.rng.choice(self.FIRST_NAMES)
            last = self.rng.choice(self.LAST_NAMES)
            name = f"{first} {last}"
            if name not in self._used_names:
                self._used_names.add(name)
                break

        # School
        schools = self.SCHOOLS.get(league, self.SCHOOLS["ncaa-d1"])
        school = team if team else self.rng.choice(schools)

        # Bio
        age = self.rng.randint(17, 23)
        grad_year = datetime.now().year + (4 - age) if age < 20 else datetime.now().year - (age - 19)
        height_cm = round(self.rng.gauss(185, 10), 1)
        weight_kg = round(self.rng.gauss(82, 12), 1)

        # Position
        position = self.rng.choice(self.config["positions"])

        # Stats
        gp = self.rng.randint(10, 35)
        mpg = round(self.rng.uniform(15, 35), 1) if self.rng.random() > 0.2 else None

        if self.sport == "basketball":
            ppg = round(self.rng.uniform(5, 28), 1)
            rpg = round(self.rng.uniform(2, 12), 1)
            apg = round(self.rng.uniform(1, 8), 1)
            spg = round(self.rng.uniform(0.5, 3), 1)
            bpg = round(self.rng.uniform(0.2, 2.5), 1)
            fgp = round(self.rng.uniform(0.38, 0.55), 3)
            tpp = round(self.rng.uniform(0.28, 0.45), 3)
            ftp = round(self.rng.uniform(0.65, 0.90), 3)
            extra = {
                "turnovers_pg": round(self.rng.uniform(1, 4), 1),
                "fouls_pg": round(self.rng.uniform(1, 3.5), 1),
                "plus_minus": round(self.rng.uniform(-5, 12), 1),
            }
        elif self.sport == "soccer":
            ppg = round(self.rng.uniform(0, 20), 1)
            apg = round(self.rng.uniform(0, 12), 1)
            rpg = None
            spg = None
            bpg = None
            fgp = None
            tpp = None
            ftp = None
            extra = {
                "pass_accuracy": round(self.rng.uniform(65, 92), 1),
                "tackles_pg": round(self.rng.uniform(0.5, 5), 1),
                "interceptions_pg": round(self.rng.uniform(0.5, 4), 1),
                "crosses_pg": round(self.rng.uniform(1, 8), 1),
            }
        elif self.sport == "football":
            ppg = round(self.rng.uniform(0, 35), 1)
            rpg = None
            apg = None
            spg = None
            bpg = None
            fgp = round(self.rng.uniform(0.50, 0.70), 3)
            tpp = None
            ftp = None
            extra = {
                "passer_rating": round(self.rng.uniform(80, 160), 1),
                "yards_per_carry": round(self.rng.uniform(3.5, 7.0), 1),
                "tackles": round(self.rng.uniform(10, 120), 1),
            }
        else:
            ppg = round(self.rng.uniform(0, 15), 1)
            rpg = None
            apg = None
            spg = None
            bpg = None
            fgp = None
            tpp = None
            ftp = None
            extra = {}

        # Ranking
        stars = self.rng.choices([5, 4, 3, 2, 1], weights=[5, 20, 40, 25, 10])[0]
        nat_rank = self.rng.randint(1, 500) if stars >= 4 else None
        pos_rank = self.rng.randint(1, 100) if stars >= 3 else None

        # Video
        video_count = self.rng.randint(0, 5)
        videos = []
        for v in range(video_count):
            template = self.rng.choice(self.VIDEO_PLATFORMS)
            vid = template.replace("{id}", str(self.rng.randint(10000, 99999)))
            vid = vid.replace("{name}", name.lower().replace(" ", "-"))
            videos.append(vid)

        # Conference
        conf = self.NCAA_CONFERENCES.get(school, "")

        # Scouting report
        report = self._generate_scouting_report(name, position, stars, ppg or 0)

        rec = AthleteRecord(
            source="synthetic",
            source_url="",
            full_name=name,
            position=position,
            jersey_number=self.rng.randint(0, 99),
            height_cm=height_cm,
            weight_kg=weight_kg,
            age=age,
            graduation_year=grad_year,
            school=school,
            school_type="college" if "University" in school or "State" in school else "high_school",
            team_name=school,
            league=league.upper(),
            conference=conf,
            games_played=gp,
            minutes_per_game=mpg,
            points_per_game=ppg,
            rebounds_per_game=rpg,
            assists_per_game=apg,
            steals_per_game=spg,
            blocks_per_game=bpg,
            field_goal_pct=fgp,
            three_point_pct=tpp,
            free_throw_pct=ftp,
            extra_stats=extra,
            video_highlights=videos,
            photo_url=f"https://api.apexsportsintelligence.com/athlete/{name.lower().replace(' ', '-')}/photo",
            stars_rating=stars,
            national_rank=nat_rank,
            position_rank=pos_rank,
            scouting_report=report,
            ingested_at=datetime.now().isoformat(),
            sport=self.sport,
            season=f"{datetime.now().year - 1}-{datetime.now().year}",
        )
        rec.record_id = rec.compute_id()
        return rec

    def _generate_scouting_report(self, name: str, position: str,
                                   stars: int, ppg: float) -> str:
        """Generate a realistic AI-written scouting summary."""
        templates = [
            f"{name} is a {stars}-star {position} prospect with {'elite' if stars >= 4 else 'solid'} "
            f"production. Averaged {ppg:.1f} PPG this season. Shows good court vision and "
            f"{'high-level athleticism' if stars >= 4 else 'developing physical tools'}.",
            f"A {stars}-star {position} who combines {'elite' if stars >= 4 else 'above-average'} "
            f"scoring ability with strong fundamentals. {ppg:.1f} PPG scorer. "
            f"{'High-major' if stars >= 4 else 'Mid-major'} prospect with upside.",
            f"{name} ({stars}★, {position}) — {ppg:.1f} PPG scorer. {'Immediate impact '
            'player at the next level.' if stars >= 4 else 'Project player with '
            'good base skills. Needs to add strength.'} "
            f"{'Top-100 national prospect.' if stars >= 4 else 'Developing prospect.'}",
        ]
        return self.rng.choice(templates)


# ═══════════════════════════════════════════════════════════════
# Deduplication Engine
# ═══════════════════════════════════════════════════════════════

class Deduplicator:
    """Removes duplicate athlete records based on computed IDs."""

    def __init__(self):
        self._seen_ids: set = set()

    def deduplicate(self, records: List[AthleteRecord]) -> List[AthleteRecord]:
        """Remove duplicates, keeping the first occurrence."""
        unique = []
        for rec in records:
            if rec.record_id not in self._seen_ids:
                self._seen_ids.add(rec.record_id)
                unique.append(rec)
        return unique

    def reset(self):
        self._seen_ids.clear()


# ═══════════════════════════════════════════════════════════════
# Pipeline Orchestrator
# ═══════════════════════════════════════════════════════════════

class RecruitmentPipeline:
    """
    Main pipeline orchestrator. Configures, runs, and outputs results.
    """

    def __init__(self):
        self.client = RateLimitedClient()
        self.dedup = Deduplicator()
        self.stats = {"scraped": 0, "synthetic": 0, "deduped": 0, "errors": 0}

    def run(self, sport: str, league: str, mode: str = "synthetic",
            team: Optional[str] = None, max_athletes: int = 50,
            output_path: Optional[str] = None) -> List[AthleteRecord]:
        """Run the full pipeline."""
        sport = sport.lower()
        league = league.lower().replace(" ", "-")
        records: List[AthleteRecord] = []

        print(f"\n{'='*60}")
        print(f"  APEX RECRUITMENT PIPELINE")
        print(f"  Sport: {sport}  |  League: {league}  |  Mode: {mode}")
        print(f"{'='*60}\n")

        # Validate sport
        if sport not in SPORT_CONFIGS:
            print(f"  [ERROR] Unknown sport: {sport}", file=sys.stderr)
            print(f"  Available: {', '.join(SPORT_CONFIGS.keys())}")
            return []

        config = SPORT_CONFIGS[sport]

        # Web scraping mode
        if mode == "web":
            source_key = f"{league}_{sport}"
            if source_key in WEB_SOURCES:
                scraper = NCAAStatsScraper(self.client, config)
                scraped = scraper.scrape(
                    sport=sport, division=league.replace("ncaa-", ""),
                    max_athletes=max_athletes
                )
                records.extend(scraped)
                self.stats["scraped"] = len(scraped)
            else:
                print(f"  [INFO] No web source configured for {source_key}")
                print(f"  [INFO] Falling back to synthetic mode")
                mode = "synthetic"

        # Synthetic data generation
        if mode == "synthetic":
            gen = SyntheticDataGenerator(sport=sport)
            synthetics = gen.generate(max_athletes, league=league, team=team)
            records.extend(synthetics)
            self.stats["synthetic"] = len(synthetics)

        # Deduplicate
        before = len(records)
        records = self.dedup.deduplicate(records)
        self.stats["deduped"] = before - len(records)

        # Output
        self._print_summary(records, config)

        if output_path:
            self._save_json(records, output_path)

        return records

    def _print_summary(self, records: List[AthleteRecord], config: dict):
        """Print a summary of the pipeline run."""
        print(f"\n{'─'*60}")
        print(f"  RESULTS: {len(records)} athlete records")
        print(f"  {'─'*40}")

        if self.stats["scraped"]:
            print(f"  Web scraped:  {self.stats['scraped']}")
        if self.stats["synthetic"]:
            print(f"  Synthetic:    {self.stats['synthetic']}")
        if self.stats["deduped"]:
            print(f"  Duplicates removed: {self.stats['deduped']}")

        # Show sample
        if records:
            print(f"\n  Sample records:")
            for rec in records[:5]:
                rank_str = f" ({rec.stars_rating}★, #{rec.national_rank})" if rec.stars_rating else ""
                school_str = f" — {rec.school}" if rec.school else ""
                print(f"    • {rec.full_name:25s} | {rec.position:4s} | "
                      f"{rec.sport:12s}{school_str}{rank_str}")

        print(f"{'─'*60}\n")

    def _save_json(self, records: List[AthleteRecord], output_path: str):
        """Save records to JSON file."""
        output = {
            "pipeline": "apex-recruitment-scraper-v1",
            "generated_at": datetime.now().isoformat(),
            "total_records": len(records),
            "stats": self.stats,
            "records": [asdict(r) for r in records],
        }
        with open(output_path, "w") as f:
            json.dump(output, f, indent=2, default=str)
        print(f"  [OUTPUT] Saved {len(records)} records to {output_path}")

    def list_sources(self):
        """Print available sports, leagues, and sources."""
        print(f"\n{'='*60}")
        print(f"  APEX RECRUITMENT PIPELINE — AVAILABLE SOURCES")
        print(f"{'='*60}\n")

        for sport_key, config in SPORT_CONFIGS.items():
            print(f"  {config['label']} ({sport_key})")
            print(f"    Leagues: {', '.join(config['leagues'])}")
            print(f"    Positions: {', '.join(config['positions'][:5])}...")
            print(f"    Stats: {', '.join(config['stat_fields'][:5])}...")
            print()

        print(f"  Web Sources:")
        for src_key, src_config in WEB_SOURCES.items():
            print(f"    {src_key}: {src_config['base_url']}")
        print()


# ═══════════════════════════════════════════════════════════════
# CLI
# ═══════════════════════════════════════════════════════════════

def main():
    parser = argparse.ArgumentParser(
        description="Apex Sports Intelligence — Recruitment Data Scraping Pipeline",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=(
            "Examples:\n"
            "  python recruitment_scraper.py --list-sources\n"
            "  python recruitment_scraper.py --sport soccer --league ncaa-d1 --mode synthetic -o recruits.json\n"
            "  python recruitment_scraper.py --sport basketball --league high-school --max 100 -o prospects.json\n"
            "  python recruitment_scraper.py --sport football --league ncaa-d1 --team \"Alabama\" --mode synthetic\n"
        ),
    )
    parser.add_argument("--sport", default="basketball",
                        choices=list(SPORT_CONFIGS.keys()),
                        help="Sport to scrape (default: basketball)")
    parser.add_argument("--league", default="ncaa-d1",
                        help="League/division (e.g. ncaa-d1, high-school, academy)")
    parser.add_argument("--team", default=None,
                        help="Specific team/school to filter (optional)")
    parser.add_argument("--mode", default="synthetic",
                        choices=["synthetic", "web"],
                        help="Data source: 'synthetic' for generated data, "
                             "'web' for live scraping (default: synthetic)")
    parser.add_argument("--max", "--max-athletes", dest="max_athletes",
                        type=int, default=50,
                        help="Maximum number of athletes to fetch (default: 50)")
    parser.add_argument("-o", "--output", default=None,
                        help="Output JSON file path")
    parser.add_argument("--list-sources", action="store_true",
                        help="List available sports, leagues, and sources")
    return parser.parse_args()


if __name__ == "__main__":
    args = main()

    pipeline = RecruitmentPipeline()

    if args.list_sources:
        pipeline.list_sources()
        sys.exit(0)

    pipeline.run(
        sport=args.sport,
        league=args.league,
        mode=args.mode,
        team=args.team,
        max_athletes=args.max_athletes,
        output_path=args.output,
    )