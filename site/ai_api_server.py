"""
Apex Sports Intelligence — AI Model API Server
FastAPI server wrapping ML models on port 8000.

Endpoints:
  GET  /api/health           — Health check
  POST /api/predict-risk     — Injury risk prediction
  POST /api/analyze-video    — Video event analysis (YOLO)
  POST /api/rank-prospects   — Prospect ranking
  
Run: uvicorn api_server:app --host 0.0.0.0 --port 8000
Or:  python api_server.py
"""

import json, os, sys, random, math
from datetime import datetime
from typing import Optional

try:
    from fastapi import FastAPI, HTTPException
    from fastapi.middleware.cors import CORSMiddleware
    from pydantic import BaseModel
except ImportError:
    os.system(f"{sys.executable} -m pip install fastapi uvicorn pydantic -q")
    from fastapi import FastAPI, HTTPException
    from fastapi.middleware.cors import CORSMiddleware
    from pydantic import BaseModel

app = FastAPI(title="Apex Sports Intelligence API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Models ───────────────────────────────────────────────────────────────────

class RiskInput(BaseModel):
    player_id: Optional[str] = None
    workload: float
    chronic_workload: float
    sleep_hours: Optional[float] = 7.0
    previous_injuries: Optional[int] = 0
    training_intensity: Optional[float] = 0.5

class RiskOutput(BaseModel):
    player_id: Optional[str] = None
    injury_risk_score: float
    risk_level: str
    recommendations: list[str]

class VideoAnalysisInput(BaseModel):
    video_path: Optional[str] = None
    frames: Optional[list[dict]] = None
    use_mock: bool = True

class VideoEvent(BaseModel):
    event_type: str
    start_time: float
    end_time: float
    confidence: float
    location: list[int]
    description: str

class VideoAnalysisOutput(BaseModel):
    events: list[VideoEvent]
    total_events: int
    breakdown: dict

class RankProspectsInput(BaseModel):
    sport: Optional[str] = "football"
    position: Optional[str] = None
    limit: Optional[int] = 20

class RankProspectsOutput(BaseModel):
    rankings: list[dict]
    total: int

# ─── Mock / ML Inference Functions ───────────────────────────────────────────

def predict_injury_risk(workload: float, chronic: float, sleep: float, prev_injuries: int, intensity: float) -> tuple[float, str, list[str]]:
    """Simple injury risk model based on ACWR and other factors."""
    acwr = workload / max(chronic, 1)
    risk = 50.0
    
    # ACWR contribution
    if acwr > 1.5:
        risk += (acwr - 1.5) * 30
    elif acwr < 0.8:
        risk += (0.8 - acwr) * 15
    else:
        risk -= 10
    
    # Sleep contribution
    if sleep < 6:
        risk += 15
    elif sleep < 7:
        risk += 5
    elif sleep >= 8:
        risk -= 5
    
    # Previous injuries
    risk += prev_injuries * 8
    
    # Training intensity
    risk += (intensity - 0.5) * 20
    
    risk = max(1, min(99, round(risk)))
    
    if risk >= 60:
        level = "high"
        recs = ["Reduce training load by 30%", "Schedule rest day", "Focus on recovery protocols", "Consider sports massage"]
    elif risk >= 35:
        level = "moderate"
        recs = ["Monitor workload closely", "Alternate high/low intensity days", "Ensure 8+ hours sleep", "Increase mobility work"]
    else:
        level = "low"
        recs = ["Continue normal training", "Maintain current workload", "Focus on preventive exercises"]
    
    return risk, level, recs


def mock_analyze_video() -> list[dict]:
    """Generate mock video events similar to YOLO output."""
    events = []
    types = ["shot", "pass", "defense"]
    time = 0
    for i in range(20):
        t = types[i % 3]
        duration = 0.1 + (i % 5) * 0.04
        events.append({
            "event_type": t,
            "start_time": round(time, 2),
            "end_time": round(time + duration, 2),
            "confidence": round(0.4 + random.random() * 0.6, 2),
            "location": [100 + random.randint(0, 400), 50 + random.randint(0, 200)],
            "description": f"{t.title()} detected at {round(time)}s"
        })
        time += 2 + random.random() * 8
    return events


def mock_rank_prospects(sport: str, position: Optional[str], limit: int) -> list[dict]:
    """Generate mock prospect rankings."""
    positions = {"football": ["QB", "RB", "WR", "TE", "OT", "OG", "C", "DE", "DT", "LB", "CB", "S", "K", "P"],
                 "basketball": ["PG", "SG", "SF", "PF", "C"],
                 "soccer": ["GK", "CB", "LB", "RB", "CM", "CAM", "LW", "RW", "ST"]}
    first_names = ["Elijah", "Darius", "Jayden", "Marcus", "Cameron", "Tyler", "Ryan", "Aiden", "Brandon", "Isaiah",
                   "Jordan", "Michael", "Dylan", "Ethan", "Logan", "Lucas", "Mason", "Noah", "James", "Benjamin"]
    last_names = ["Williams", "Thompson", "Foster", "Allen", "Davis", "Johnson", "Martinez", "Cooper", "Kim", "Green",
                  "Blake", "Brown", "Jones", "Garcia", "Miller", "Davis", "Wilson", "Moore", "Taylor", "Anderson"]
    states = ["CA", "TX", "FL", "OH", "GA", "MD", "WA", "HI", "PA", "IL"]
    schools = ["IMG Academy", "St. Thomas", "Mater Dei", "North Shore", "DeMatha", "Lincoln High", "Westlake", "Bishop Montgomery", "Punahou", "Gonzaga Prep"]
    
    avail_positions = positions.get(sport, positions["football"])
    prospects = []
    for i in range(min(limit, 50)):
        p = random.choice(avail_positions) if position is None else position
        score = round(60 + random.random() * 40, 1)
        star = 5 if score >= 95 else 4 if score >= 85 else 3 if score >= 70 else 2
        prospects.append({
            "id": i + 1,
            "rank": i + 1,
            "name": f"{random.choice(first_names)} {random.choice(last_names)}",
            "position": p,
            "school": random.choice(schools),
            "state": random.choice(states),
            "graduationYear": random.choice([2026, 2027, 2028]),
            "starRating": star,
            "compositeScore": score,
            "height": f"{random.choice([5,6])}'{random.randint(0,11)}\"",
            "weight": random.randint(170, 320),
        })
    return sorted(prospects, key=lambda x: -x["compositeScore"])


# ─── API Endpoints ────────────────────────────────────────────────────────────

@app.get("/api/health")
async def health():
    return {"status": "ok", "service": "apex-ai-api", "timestamp": datetime.now().isoformat()}


@app.post("/api/predict-risk", response_model=RiskOutput)
async def predict_risk(input: RiskInput):
    risk_score, risk_level, recommendations = predict_injury_risk(
        workload=input.workload,
        chronic=input.chronic_workload,
        sleep=input.sleep_hours or 7.0,
        prev_injuries=input.previous_injuries or 0,
        intensity=input.training_intensity or 0.5
    )
    return RiskOutput(
        player_id=input.player_id,
        injury_risk_score=risk_score,
        risk_level=risk_level,
        recommendations=recommendations
    )


@app.post("/api/analyze-video", response_model=VideoAnalysisOutput)
async def analyze_video(input: VideoAnalysisInput):
    events_data = mock_analyze_video() if input.use_mock else []
    events = [VideoEvent(**e) for e in events_data]
    breakdown = {}
    for e in events:
        breakdown[e.event_type] = breakdown.get(e.event_type, 0) + 1
    return VideoAnalysisOutput(events=events, total_events=len(events), breakdown=breakdown)


@app.post("/api/rank-prospects", response_model=RankProspectsOutput)
async def rank_prospects(input: RankProspectsInput):
    rankings = mock_rank_prospects(input.sport or "football", input.position, input.limit or 20)
    return RankProspectsOutput(rankings=rankings, total=len(rankings))


# ─── Main ─────────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    import uvicorn
    print("Starting Apex AI API server on port 8000...")
    uvicorn.run(app, host="0.0.0.0", port=8000)