# Apex Sports Intelligence — Prospect Ranking Engine

## Overview

A composite ranking algorithm that transforms raw recruitment data into ranked
prospect lists with AI-written scouting summaries. Feeds directly into the
**Recruiting UI** that the Frontend Developer is building.

## Quick Start

```bash
cd /home/team/shared/ranking-engine/

# Run with demo data (loads from recruitment pipeline test data)
python3 ranking_engine.py --demo -o rankings.json

# Generate 100 fresh prospects and rank them
python3 ranking_engine.py --demo -n 100 -o rankings.json

# Rank from recruitment pipeline output
python3 ranking_engine.py -i ../recruitment-pipeline/test_basketball.json -o rankings.json

# Filter by position
python3 ranking_engine.py --demo --position PG -o pg_rankings.json

# Show top 10 only
python3 ranking_engine.py --demo --top 10 -o top10.json
```

## Files

| File | Description |
|------|-------------|
| `ranking_engine.py` | **Main ranking engine** — scoring, ranking, scouting reports |
| `rankings.json` | Sample output (20 basketball prospects) |
| `demo_rankings.json` | Sample output (100 basketball prospects) |
| `README.md` | This documentation |

## Algorithm Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                    COMPOSITE SCORE (0-100)                          │
│                                                                     │
│  ┌──────────────────┐  ┌──────────────┐  ┌──────────┐  ┌────────┐  │
│  │  Stats           │  │  Athletic    │  │Competition│  │Position│  │
│  │  Performance     │  │  Measurables │  │  Level    │  │  Value  │  │
│  │  (40%)           │  │  (25%)       │  │  (20%)    │  │  (15%)  │  │
│  └────────┬─────────┘  └──────┬───────┘  └─────┬────┘  └───┬────┘  │
│           │                   │                 │           │       │
│           ▼                   ▼                 ▼           ▼       │
│  Sport-specific          Height, weight,   League tier,   Position │
│  stat normalization      age profile       star rating,   scarcity │
│  (PPG, APG, FG%, etc)    (sport-adapted)   national rank  bonus    │
│                                                                     │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │  Scouting Report Generation (template-based)                 │   │
│  │  ┌──────────┐  ┌──────────────┐  ┌──────────────────────┐   │   │
│  │  │Strengths │  │   Areas for  │  │  Comparable          │   │   │
│  │  │(4 max)   │  │  Improvement │  │  Archetype + Ceiling │   │   │
│  │  └──────────┘  └──────────────┘  └──────────────────────┘   │   │
│  └──────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────┘
```

## Scoring Factors

### Factor 1: Stats Performance (40%)
Normalizes raw statistics to a 0-100 scale using sport-specific benchmarks.

| Sport | Key Stats | Benchmarks |
|-------|-----------|------------|
| Basketball | PPG, APG, RPG, SPG, BPG, FG%, 3P%, FT% | 0-30 PPG, 0-10 APG, 0-15 RPG |
| Soccer | Goals, Assists, Pass Accuracy, Tackles | 0-25 Goals, 50-95% Pass Accuracy |
| Football | TDs, Yards, Tackles, INTs, Comp% | 0-30 TDs, 0-2000 Yards |
| Baseball | BA, HR, RBI, SB, ERA, K | 0.200-0.400 BA, 0-30 HR |

Plus a **star rating bonus** (5★: +13.5, 4★: +11.25, 3★: +9, 2★: +6.75, 1★: +4.5).

### Factor 2: Athletic Measurables (25%)
Scores physical attributes adapted to each sport:

- **Height**: Basketball (170-210cm), Football (170-200cm), Soccer (160-195cm)
- **Weight**: Sport-appropriate ranges
- **Age bonus**: Younger prospects score higher (potential upside)

### Factor 3: Competition Level (20%)
- **NCAA D1**: 1.0× (baseline)
- **NCAA D2**: 0.85×
- **Academy**: 0.80×
- **High School**: 0.65×
- **Star rating bonus**: +10% per star above 3
- **National rank bonus**: Top 25 → +30%, Top 50 → +20%, Top 100 → +10%

### Factor 4: Positional Value (15%)
Premium positions score higher due to scarcity:

| Sport | Premium Positions | Multiplier |
|-------|-------------------|------------|
| Basketball | PG (1.05), SG/SF (1.0), PF/C (0.95) |
| Soccer | ST (1.10), CAM/CM (1.05), GK (0.90) |
| Football | QB (1.15), CB/WR (1.05), K/P (0.85) |

## Scouting Report Generation

### Strengths (up to 4)
Generated dynamically from statistical profile:
- "Elite scorer (24.5 PPG)" — if PPG ≥ 15
- "Excellent playmaker (7.2 APG)" — if APG ≥ 5
- "Efficient shooter (52% FG)" — if FG% ≥ 50%
- "High-major prospect with significant upside" — if 4★+

### Areas for Improvement (up to 4)
- "Needs to improve scoring consistency" — if PPG < 10
- "Developing playmaking ability" — if APG < 3
- "Outside shooting range needs extension" — if 3P% < 30%
- "Needs to add strength and physical maturity" — generic

### Comparable Archetype
Position-specific NBA/NCAAB player comps (deterministic by record_id hash):

| Position | Archetypes |
|----------|------------|
| PG | Floor General (CP3), Scoring Guard (Lillard), Combo Guard (Holiday) |
| SG | 3-and-D (Thompson), Shot Creator (Booker), Athletic Slasher (LaVine) |
| SF | Point Forward (LeBron), 3-and-D Wing (George), Athletic Wing (Brown) |
| PF | Stretch Four (Love), Interior Scorer (Zion), Modern Big (Green) |
| C | Rim Protector (Gobert), Traditional Post (Embiid), Stretch Five (Lopez) |

### Ceiling Labels
| Score Range | Ceiling |
|-------------|---------|
| 85+ | Pro / Professional |
| 75-84 | All-Conference |
| 65-74 | Star / High-Level Starter |
| 50-64 | Solid Starter |
| 35-49 | Role Player |
| < 35 | Developmental / Depth |

## Output Format

```json
{
  "pipeline": "apex-ranking-engine-v1",
  "generated_at": "2026-07-14T01:18:00",
  "sport": "basketball",
  "league": "NCAA-D1",
  "total_prospects": 20,
  "position_filters": [],
  "metadata": {
    "scoring_config": { "stats": {...}, "positional_multipliers": {...} },
    "input_count": 20,
    "filtered_count": 20
  },
  "rankings": [
    {
      "rank": 1,
      "composite_score": 64.4,
      "stats_score": 65.1,
      "athletic_score": 40.9,
      "competition_score": 100.0,
      "positional_score": 54.0,
      "record_id": "a1b2c3d4e5f6g7h8",
      "full_name": "Wyatt Flores",
      "position": "SF",
      "school": "University of Texas",
      "league": "NCAA-D1",
      "sport": "basketball",
      "stars_rating": 5,
      "national_rank": 217,
      "scouting_summary": "Wyatt Flores is a 5-star SF prospect...",
      "strengths": [
        "Elite scorer (24.5 PPG)",
        "Solid facilitator (4.0 APG)",
        "High-major prospect with significant upside"
      ],
      "areas_for_improvement": [
        "Needs to rebound more actively",
        "Needs to add strength and physical maturity"
      ],
      "comparable_archetype": "Athletic Wing (Jaylen Brown / Andrew Wiggins type ...)",
      "ceiling": "Solid Starter"
    }
  ]
}
```

## Integration with Recruiting UI

The ranking engine output is designed to be consumed directly by the
Frontend Developer's Recruiting UI. Key integration points:

1. **`rankings.json`** — Full ranked list with factor breakdowns for table display
2. **Scouting summaries** — Rendered as expandable cards below each player row
3. **Strengths/weaknesses** — Displayed as tags/badges
4. **Archetype + ceiling** — Player comparison visual
5. **Position filters** — Already supported at the CLI level

## Dependencies

- **Python 3.10+** (standard library only — no external packages)

## Test Results

| Test | Input | Output | Notes |
|------|-------|--------|-------|
| Basketball 20 | `test_basketball.json` | 20 ranked | Scores 43.8-64.4 |
| Basketball 100 | Demo generate | 100 ranked | Scores 30-78 |
| Position filter | `--position PG` | Filtered | Only PG prospects |

## Production Roadmap

1. **ML-based scoring** — Train on historical recruiting data to learn non-linear weights
2. **Real LLM summaries** — Replace templates with GPT/Claude-generated reports
3. **Video analysis integration** — Factor highlight reel quality into score
4. **Head-to-head comparisons** — Side-by-side prospect comparison tool
5. **Historical validation** — Backtest against actual career outcomes
6. **Multi-sport leaderboard** — Unified ranking across sports

## License

Proprietary — Apex Sports Intelligence