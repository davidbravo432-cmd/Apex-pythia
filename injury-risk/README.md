# Apex Sports Intelligence — Injury Risk Prediction Algorithm

## Overview

A prototype injury risk prediction algorithm that combines wearables (GPS),
accelerometer, and box-score data to produce:
- **Injury Risk Score** (0–100)
- **Workload Recommendation** (Increase / Maintain / Decrease / Significant Decrease)
- **Personalized Training Plan** with actionable suggestions

Built on established sports science research (Gabbett, Blanch, et al. on ACWR;
Colby, Malone et al. on GPS load monitoring).

## Files

| File | Description |
|------|-------------|
| `injury_risk_model.py` | **Main prediction engine** — run risk assessment on any athlete data |
| `high_risk_report.json` | Sample output from a high-risk scenario (score: 75/100) |
| `low_risk_report.json` | Sample output from a low-risk scenario (score: 8/100) |
| `README.md` | This documentation file |

## Quick Start

```bash
cd /home/team/shared/injury-risk

# Run with demo scenarios
python3 injury_risk_model.py --demo --scenario low    # Low risk athlete
python3 injury_risk_model.py --demo --scenario normal # Normal athlete  
python3 injury_risk_model.py --demo --scenario high   # High risk athlete

# Save output to JSON
python3 injury_risk_model.py --demo --scenario high -o report.json

# Load custom athlete data from JSON
python3 injury_risk_model.py -i athlete_data.json -o report.json
```

## Model Architecture

### Five Risk Factors (weighted composite)

```
┌─────────────────────────────────────────────────────────────┐
│                    INJURY RISK SCORE                         │
│                      (0-100)                                 │
│                                                              │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌┐ │
│  │  ACWR    │  │ Training │  │  Game    │  │ Recovery │  │M │ │
│  │  (30%)   │  │  Load    │  │Exposure  │  │ Deficit  │  │S │ │
│  │          │  │  (20%)   │  │  (20%)   │  │  (15%)   │  │  │ │
│  └─────┬────┘  └─────┬────┘  └────┬─────┘  └─────┬────┘  └──┘ │
│        │              │           │              │         │   │
│        ▼              ▼           ▼              ▼         ▼   │
│  Acute:Chronic   HSR ratio,   Game mins     Sleep hrs,   Accel│
│  Workload Ratio  load spikes  7d/30d,       soreness,    count│
│  (1wk vs 4wk)    consec days  density       rest days    COD  │
└─────────────────────────────────────────────────────────────┘
```

### Factor Details

#### 1. Acute:Chronic Workload Ratio (ACWR) — 30% weight
The most validated injury predictor in sports science. Compares the last 7 days
of training load (acute) to the rolling 28-day average (chronic).

- **0.8–1.3**: "Sweet spot" — lowest injury risk
- **1.3–1.5**: Elevated risk zone
- **> 1.5**: Danger zone (Gabbett 2016 — 2-4× injury risk)
- **< 0.8**: Under-training / deconditioning risk

**Features used**: total distance (GPS) as primary load metric.

#### 2. Training Load Fatigue — 20% weight
Assesses the volume and intensity of recent training sessions.

- **High-speed running ratio**: If >15% of total distance, elevated risk
- **Player load spikes**: >20% week-over-week increase signals overreaching
- **Consecutive training days**: 5+ days without rest → accumulated fatigue

**Features used**: total distance, high-speed distance, player load.

#### 3. Game Exposure — 20% weight
Quantifies the stress from competitive match play.

- **Game minutes (7 days)**: >90 min/week → elevated risk
- **Game minutes (30 days)**: >270 min/month → chronic game load
- **Game density**: 2+ games per week → insufficient recovery
- **Days since last game**: 0-2 days → acute recovery deficit

**Features used**: game_minutes, is_game flags.

#### 4. Recovery Deficit — 15% weight
Measures the quality and quantity of recovery.

- **Sleep duration**: <6h → critical; <7h → moderate; <8h → mild
- **Sleep quality**: Self-reported (1-5 scale)
- **Soreness levels**: Elevated soreness indicates incomplete recovery
- **Rest days**: 0 rest days in a week → high risk

**Features used**: sleep_hours, sleep_quality, soreness, total_distance.

#### 5. Movement Pattern Stress — 15% weight
Captures mechanical load from high-intensity movements.

- **High-intensity efforts**: Accelerations + decelerations + COD per day
  - >30/day → high risk; >20/day → moderate risk
- **Effort spikes**: >30% increase week-over-week

**Features used**: accelerations, decelerations, changes_direction.

### Injury History Modifier
Adds up to 10 points to the final score based on prior injuries in the last 12
months (3 points per prior injury).

## Output Format

### JSON Report
```json
{
  "pipeline": "apex-sports-intelligence-injury-risk-v1",
  "assessment_timestamp": "2026-07-14T00:45:00",
  "athlete": {
    "name": "High-Risk Athlete",
    "position": "Defender",
    "age": 28,
    "injury_history": 2,
    "baseline_vo2max": 48.0
  },
  "risk_assessment": {
    "risk_score": 75.0,
    "risk_level": "High",
    "acwr": 1.48
  },
  "factor_breakdown": {
    "acute_chronic_workload_ratio": {
      "score": 55.3,
      "weight": 0.30,
      "description": "Ratio of 1-week to 4-week average workload. Sweet spot: 0.8-1.3."
    },
    "training_load_fatigue": { "score": 38.0, "weight": 0.20 },
    "game_exposure": { "score": 100.0, "weight": 0.20 },
    "recovery_deficit": { "score": 63.2, "weight": 0.15 },
    "movement_pattern_stress": { "score": 100.0, "weight": 0.15 }
  },
  "recommendations": {
    "workload": "Significant Decrease",
    "training_plan": "REST: Recommend 1-2 complete rest days...\nRECOVERY FOCUS: Prioritize sleep hygiene..."
  },
  "key_findings": [
    "HIGH GAME EXPOSURE RISK (score: 100/100) — primary concern.",
    "HIGH MOVEMENT STRESS RISK (score: 100/100) — primary concern.",
    "ACWR of 1.48 is elevated (>1.3). Acute workload is outpacing chronic baseline."
  ]
}
```

## Input Data Format

### JSON Input File
```json
{
  "athlete": {
    "name": "Athlete Name",
    "position": "Midfielder",
    "age": 24,
    "injury_history": 1,
    "baseline_vo2max": 52.0
  },
  "load_history": [
    {
      "date": "2026-03-01",
      "is_game": true,
      "game_minutes": 85.0,
      "total_distance": 10500.0,
      "high_speed_distance": 800.0,
      "sprint_distance": 250.0,
      "player_load": 850.0,
      "accelerations": 25,
      "decelerations": 20,
      "changes_direction": 12,
      "rpe": 8,
      "sleep_hours": 7.5,
      "sleep_quality": 3,
      "soreness": 3,
      "heart_rate_avg": 155.0,
      "heart_rate_max": 185.0
    }
  ]
}
```

Requirements:
- `load_history` must contain at least **7 days** of data (28+ recommended for ACWR)
- All numeric fields accept float values
- `is_game` and `game_minutes` are used for game exposure calculations

## Test Results

| Scenario | Risk Score | Level | Primary Driver | Recommendation |
|----------|-----------|-------|----------------|---------------|
| **Low** | 8/100 | 🟢 LOW | Game exposure (20) | Increase |
| **Normal** | 28/100 | 🟡 MODERATE | Game exposure (100) | Maintain |
| **High** | 75/100 | 🔴 HIGH | Game exposure (100), Movement stress (100) | Significant Decrease |

## Feature Importance

Based on the weighting scheme (derived from sports science literature):

| Feature | Weight | Impact on Score |
|---------|--------|----------------|
| Acute:Chronic Workload Ratio | 30% | U-shaped: sweet spot 0.8-1.3, danger at extremes |
| Game Minutes (7d) | 10% | Linear increase >90 min/week |
| Game Density | 6% | Step increase at 2+ games/week |
| High-Speed Running Ratio | 6% | Exponential increase >15% of total distance |
| Player Load Spike | 6% | Linear increase >20% WoW delta |
| Sleep Duration | 4.5% | Stepped risk at <6h, <7h, <8h |
| Movement Efforts/Day | 7.5% | Linear increase >20/day |
| Consecutive Training Days | 4% | Linear increase >5 days |
| Rest Days | 3% | Step increase at 0 rest days |
| Injury History | modifier | +3 points per prior injury (max +10) |

## Dependencies

- Python 3.10+ (standard library only — no external packages required)

## Limitations

1. **Rule-based approach**: Does not use machine learning. Rules are based on
   published sports science but may not capture all individual variation.
2. **Synthetic data only**: Tested with simulated data. Needs validation on
   real athlete data.
3. **No injury prediction model**: Produces risk scores, not binary injury
   predictions. Intended as a decision support tool.
4. **Single sport**: Designed for field sports (soccer, rugby, AFL). Would need
   calibration for basketball, baseball, etc.
5. **No interaction effects**: Factors are combined linearly. Real injuries
   involve complex interactions between multiple risk factors.

## Production Roadmap

1. **ML model**: Train on historical injury data to learn non-linear interactions
2. **Real-time ingestion**: Stream GPS and accelerometer data via API
3. **Team dashboard**: Aggregate risk scores across squad
4. **Per-sport calibration**: Sport-specific thresholds and normalization
5. **External validation**: Compare ACWR against baseline injury rates
6. **Integration**: Feed into the Athlete Performance Dashboard product

## License

Proprietary — Apex Sports Intelligence