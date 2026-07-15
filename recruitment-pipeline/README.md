# Apex Pythia — Recruitment Data Scraping Pipeline

## Overview

A configurable web scraping pipeline that collects public stats, video links,
and biographical data for youth and college athletes. Outputs clean JSON records
ready for the **Recruitment Ranking Engine**.

Two modes:
- **Synthetic mode** (default) — generates realistic test data for development
- **Web mode** — scrapes real public sources (NCAA.com, etc.)

## Quick Start

```bash
cd /home/team/shared/recruitment-pipeline/

# List available sports and sources
python3 recruitment_scraper.py --list-sources

# Generate 50 synthetic basketball recruits
python3 recruitment_scraper.py --sport basketball --league ncaa-d1 -o recruits.json

# Generate 100 soccer prospects from high school
python3 recruitment_scraper.py --sport soccer --league high-school --max 100 -o soccer_prospects.json

# Generate football players for a specific team
python3 recruitment_scraper.py --sport football --league ncaa-d1 --team "Alabama" --max 30

# Standalone synthetic data generator (same output, simpler interface)
python3 synthetic_recruits.py --sport basketball --count 100 -o quick_test.json
```

## Files

| File | Description |
|------|-------------|
| `recruitment_scraper.py` | **Main pipeline** — scraping, synthetic generation, dedup, output |
| `synthetic_recruits.py` | **Standalone synthetic data generator** (simpler interface) |
| `README.md` | This documentation |

## Pipeline Architecture

```
                  ┌──────────────┐
                  │  Config      │
                  │  (sport,     │
                  │   league,    │
                  │   team, max) │
                  └──────┬───────┘
                         │
                         ▼
       ┌─────────────────┴─────────────────┐
       │                                   │
       ▼                                   ▼
┌──────────────┐                  ┌──────────────────┐
│  Web Scraper │                  │ Synthetic Data    │
│  (NCAA.com,  │                  │ Generator         │
│   etc.)      │                  │ (random, seeded)  │
└──────┬───────┘                  └────────┬─────────┘
       │                                   │
       └──────────────┬────────────────────┘
                      ▼
             ┌────────────────┐
             │  Deduplicator  │
             │  (by SHA-256   │
             │   record ID)   │
             └───────┬────────┘
                     ▼
             ┌────────────────┐
             │  JSON Output   │
             │  (clean,       │
             │  normalized)   │
             └────────────────┘
```

## Data Schema

### AthleteRecord Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `record_id` | string | ✅ | SHA-256 hash of (source, sport, name, school, grad_year) |
| `source` | string | ✅ | "synthetic" or source name (e.g. "ncaa.com") |
| `source_url` | string | | Original URL if scraped |
| `full_name` | string | ✅ | Athlete's full name |
| `position` | string | | e.g., "PG", "ST", "QB", "CB" |
| `jersey_number` | int | | Jersey number |
| `height_cm` | float | | Height in centimeters |
| `weight_kg` | float | | Weight in kilograms |
| `age` | int | | Age in years |
| `graduation_year` | int | | Expected graduation year |
| `school` | string | ✅ | School name |
| `school_type` | string | | "high_school", "college", "club" |
| `team_name` | string | | Team name (usually same as school) |
| `league` | string | | e.g., "NCAA D1", "NJCAA" |
| `conference` | string | | e.g., "ACC", "SEC", "Big 12" |
| `games_played` | int | | Games played in current season |
| `minutes_per_game` | float | | Average minutes per game |
| `points_per_game` | float | | Average points per game |
| `rebounds_per_game` | float | | Average rebounds per game |
| `assists_per_game` | float | | Average assists per game |
| `steals_per_game` | float | | Average steals per game |
| `blocks_per_game` | float | | Average blocks per game |
| `field_goal_pct` | float | | Field goal percentage (0.0–1.0) |
| `three_point_pct` | float | | Three-point percentage (0.0–1.0) |
| `free_throw_pct` | float | | Free throw percentage (0.0–1.0) |
| `extra_stats` | dict | | Sport-specific stats (key-value pairs) |
| `video_highlights` | list | | URLs to highlight videos |
| `photo_url` | string | | Profile photo URL |
| `stars_rating` | int | | Recruiting stars (1–5) |
| `national_rank` | int | | National ranking |
| `position_rank` | int | | Position-specific ranking |
| `state_rank` | int | | State-level ranking |
| `scouting_report` | string | | AI-written scouting summary |
| `ingested_at` | string | ✅ | ISO 8601 timestamp |
| `sport` | string | ✅ | Sport name |
| `season` | string | | Season string (e.g., "2025-2026") |

### Extra Stats (Sport-Specific)

| Sport | Extra Stats |
|-------|-------------|
| **Basketball** | `turnovers_pg`, `fouls_pg`, `plus_minus` |
| **Soccer** | `pass_accuracy`, `tackles_pg`, `interceptions_pg`, `crosses_pg` |
| **Football** | `passer_rating`, `yards_per_carry`, `tackles` |
| **Baseball** | `obp`, `slg`, `ops`, `whip`, `k_per_9` |

## Supported Sports & Leagues

| Sport | Leagues | Positions |
|-------|---------|-----------|
| Basketball | ncaa-d1, ncaa-d2, ncaa-d3, njcaa, high-school | PG, SG, SF, PF, C |
| Soccer | ncaa-d1, ncaa-d2, ncaa-d3, high-school, academy | GK, CB, LB, RB, CM, CAM, LM, RM, LW, RW, ST, CF |
| Football | ncaa-d1, ncaa-d2, ncaa-d3, high-school, junior-college | QB, RB, WR, TE, OL, DL, LB, CB, S, K, P |
| Baseball | ncaa-d1, ncaa-d2, ncaa-d3, high-school, junior-college | P, C, 1B, 2B, 3B, SS, LF, CF, RF, DH |

## Synthetic Data Generator

The synthetic generator produces realistic-looking athlete data for testing:

- **40 unique first names** × **40 unique last names** = 1,600 possible combinations
- **Realistic school names** with correct conference associations
- **Position-appropriate stats** with Gaussian distributions
- **Star ratings** weighted realistically (5★: 5%, 4★: 20%, 3★: 40%, 2★: 25%, 1★: 10%)
- **Video highlight URLs** using real platforms (Hudl, MaxPreps, YouTube)
- **AI-written scouting reports** with star-appropriate language
- **Deterministic IDs** via SHA-256 for deduplication
- **Reproducible** with configurable random seed

## Web Scraping Mode

The web scraping mode is a **template implementation** for NCAA.com. It:
- Uses Python stdlib `urllib` only (no external dependencies)
- Implements rate limiting (per-domain delays)
- Exponential backoff on errors (handles 429, 5xx)
- Validates HTML responses

**⚠️ Limitations:**
- NCAA.com requires JavaScript for some pages (static HTML may not show all data)
- Some pages require authentication or block automated access
- Real production scraping would need sport-specific parsers
- For production, consider using dedicated APIs (NCAA, 247Sports, Hudl)

## Usage Examples

### Generate Custom Data for Ranking Engine

```bash
# Generate 200 basketball recruits for the ranking engine
python3 recruitment_scraper.py \
  --sport basketball \
  --league ncaa-d1 \
  --max 200 \
  --mode synthetic \
  -o basketball_recruits.json

# Generate mixed soccer data for development
python3 synthetic_recruits.py \
  --sport soccer \
  --league academy \
  --count 50 \
  -o soccer_academy_recruits.json
```

### Filter by Team

```bash
# Generate players for a specific program
python3 recruitment_scraper.py \
  --sport football \
  --league ncaa-d1 \
  --team "University of Alabama" \
  --max 30 \
  -o alabama_recruits.json
```

## Output Format

```json
{
  "pipeline": "apex-recruitment-scraper-v1",
  "generated_at": "2026-07-14T00:55:00",
  "total_records": 50,
  "stats": { "scraped": 0, "synthetic": 50, "deduped": 0, "errors": 0 },
  "records": [
    {
      "record_id": "a1b2c3d4e5f6g7h8",
      "source": "synthetic",
      "full_name": "Marcus Williams",
      "position": "PG",
      "school": "University of North Carolina",
      "league": "NCAA D1",
      "conference": "ACC",
      "points_per_game": 18.5,
      "assists_per_game": 6.2,
      "stars_rating": 4,
      "national_rank": 42,
      "video_highlights": [
        "https://www.hudl.com/athlete/54321"
      ],
      "scouting_report": "Marcus Williams is a 4-star PG prospect with elite production...",
      "sport": "basketball",
      "ingested_at": "2026-07-14T00:55:00"
    }
  ]
}
```

## Dependencies

- **Python 3.10+** (standard library only — no external packages)

## Production Roadmap

1. **Real API integration** — Connect to 247Sports, On3, Hudl APIs
2. **Scheduled scraping** — Daily/weekly refresh of athlete data
3. **Incremental updates** — Only fetch new/changed records
4. **Image processing** — Download and analyze athlete photos
5. **Video metadata** — Extract additional info from video links
6. **Multi-source merge** — Combine data from multiple sources
7. **Validation** — Cross-reference stats across sources
8. **Integration** — Feed directly into the Recruitment Ranking Engine

## License

Proprietary — Apex Sports Intelligence