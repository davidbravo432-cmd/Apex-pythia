#!/usr/bin/env python3
"""
Apex Sports Intelligence — Injury Risk Prediction Algorithm Prototype
=====================================================================
Predicts injury risk scores and provides workload recommendations for athletes
by combining wearables, GPS, and box-score data.

Approach (Rule-Based + Composite Scoring):
  1. Acute:Chronic Workload Ratio (ACWR) — gold-standard injury predictor
  2. Training Load Fatigue — based on recent GPS and accelerometer metrics
  3. Game Exposure — minutes played and game density
  4. Recovery Deficit — rest days, sleep, and recovery quality
  5. Movement Pattern Stress — high-intensity efforts, changes of direction

Each factor contributes to a composite Injury Risk Score (0–100).
Workload recommendation and training plan are derived from the score
and individual factor breakdowns.

Usage:
  python injury_risk_model.py [-i athlete_data.json] [-o risk_report.json]
  python injury_risk_model.py --demo          # Run with sample athlete

Dependencies:
  Only requires Python 3.10+ standard library. No external packages needed.
"""

import argparse
import json
import math
import os
import random
import sys
from dataclasses import dataclass, field, asdict
from typing import Dict, List, Optional, Tuple


# ──────────────────────────────────────────────
# Data Structures
# ──────────────────────────────────────────────

@dataclass
class DailyLoad:
    """A single day's training/game data for an athlete."""
    date: str                     # YYYY-MM-DD
    is_game: bool = False
    game_minutes: float = 0.0     # Minutes played in game
    total_distance: float = 0.0   # meters (GPS)
    high_speed_distance: float = 0.0  # meters (>5.5 m/s)
    sprint_distance: float = 0.0  # meters (>7 m/s)
    player_load: float = 0.0      # Arbitrary units (accelerometer)
    accelerations: int = 0        # Count of high-intensity accels (>3 m/s²)
    decelerations: int = 0        # Count of high-intensity decels (>3 m/s²)
    changes_direction: int = 0    # Count of COD >45°
    rpe: int = 0                  # Session RPE (1-10)
    sleep_hours: float = 8.0      # Hours of sleep
    sleep_quality: int = 3        # 1(poor) - 5(excellent)
    soreness: int = 3             # 1(none) - 5(severe)
    heart_rate_avg: float = 0.0   # Average HR during session (bpm)
    heart_rate_max: float = 0.0   # Max HR during session (bpm)


@dataclass
class AthleteProfile:
    """Baseline athlete characteristics that affect risk."""
    name: str = "Athlete"
    position: str = "Forward"
    age: int = 25
    injury_history: int = 0       # Number of previous injuries in last 12mo
    baseline_vo2max: float = 50.0  # mL/kg/min


@dataclass
class InjuryRiskReport:
    """Complete output of the risk assessment."""
    athlete: AthleteProfile
    risk_score: float             # 0-100
    risk_level: str               # "Low" | "Moderate" | "Elevated" | "High" | "Very High"
    acwr: float                   # Acute:Chronic Workload Ratio
    acwr_risk: float              # ACWR contribution (0-100)
    training_load_risk: float     # Training load contribution (0-100)
    game_exposure_risk: float     # Game exposure contribution (0-100)
    recovery_risk: float          # Recovery deficit contribution (0-100)
    movement_stress_risk: float   # Movement pattern contribution (0-100)
    workload_recommendation: str  # "Significant Decrease" | "Decrease" | "Maintain" | "Increase"
    training_plan: str            # Detailed training suggestion
    key_findings: List[str]       # Top findings
    daily_data_summary: str = ""  # Brief stats on the input data


# ──────────────────────────────────────────────
# Core Risk Engine
# ──────────────────────────────────────────────

class InjuryRiskEngine:
    """
    Injury risk prediction engine.

    Combines five risk factors using weighted scoring derived from
    sports science literature (Gabbett, Blanch, et al. on ACWR;
    Colby et al. on GPS load; Malone et al. on game exposure).
    """

    # Weights for composite score (sum = 1.0)
    WEIGHT_ACWR = 0.30
    WEIGHT_TRAINING_LOAD = 0.20
    WEIGHT_GAME_EXPOSURE = 0.20
    WEIGHT_RECOVERY = 0.15
    WEIGHT_MOVEMENT_STRESS = 0.15

    # ACWR sweet spot bounds (Gabbett 2016)
    ACWR_LOWER = 0.8
    ACWR_UPPER = 1.3
    ACWR_DANGER = 1.5

    def __init__(self, profile: AthleteProfile, load_history: List[DailyLoad]):
        self.profile = profile
        self.loads = load_history
        self._validate_inputs()

    def _validate_inputs(self):
        if not self.loads:
            raise ValueError("At least one day of load data is required")
        # Need at least 7 days for ACWR
        if len(self.loads) < 7:
            raise ValueError(f"Need at least 7 days of data, got {len(self.loads)}")

    # ── Factor 1: Acute:Chronic Workload Ratio ──

    def _compute_acwr(self) -> float:
        """
        ACWR = Acute load (1 week) / Chronic load (4 week average)

        Uses total distance as the primary load metric.
        Returns value typically between 0.3 and 2.5.
        """
        recent = self.loads[-7:]      # Last 7 days (acute)
        chronic_window = self.loads   # All available data up to 28 days

        acute_load = sum(d.total_distance for d in recent) / max(len(recent), 1)

        # Chronic load: rolling 28-day average (or whatever is available)
        chronic = chronic_window[-28:] if len(chronic_window) > 28 else chronic_window
        chronic_load = sum(d.total_distance for d in chronic) / max(len(chronic), 1)

        if chronic_load < 1:
            return 1.0  # No chronic baseline — default to neutral

        return acute_load / chronic_load

    def _acwr_risk_score(self, acwr: float) -> float:
        """
        Convert ACWR to a risk score (0-100).

        Based on established U-curve relationship:
        -  0.8–1.3: Sweet spot (low risk → 0-20)
        -  1.3–1.5: Elevated (20-60)
        -  >1.5:    Danger zone (60-100)
        -  <0.8:    Under-training (20-60)
        -  <0.5:    Deconditioning (60-100)
        """
        if self.ACWR_LOWER <= acwr <= self.ACWR_UPPER:
            # Sweet spot: score rises from 0 at 1.05 to 20 at edges
            deviation = max(abs(acwr - 1.05) - 0.25, 0)
            return min(20.0, deviation * 80)
        elif acwr > self.ACWR_UPPER:
            # Over-training zone
            excess = acwr - self.ACWR_UPPER
            if excess <= 0.2:
                return 20.0 + (excess / 0.2) * 40  # 20-60
            else:
                return min(100.0, 60.0 + (excess - 0.2) * 80)  # 60-100
        else:
            # Under-training zone
            deficit = self.ACWR_LOWER - acwr
            if deficit <= 0.3:
                return 20.0 + (deficit / 0.3) * 40  # 20-60
            else:
                return min(100.0, 60.0 + (deficit - 0.3) * 80)  # 60-100

    # ── Factor 2: Training Load Fatigue ──

    def _training_load_risk(self) -> float:
        """
        Assess risk from recent training load volume/intensity.
        Factors: high-speed ratio, sprint volume, player load spikes.
        """
        recent = self.loads[-7:]

        # High-speed running ratio (should be <10% of total distance)
        total_dist = sum(d.total_distance for d in recent)
        total_hsr = sum(d.high_speed_distance for d in recent)
        hsr_ratio = total_hsr / max(total_dist, 1)

        hsr_risk = 0.0
        if hsr_ratio > 0.15:
            hsr_risk = min(100.0, (hsr_ratio - 0.10) * 500)

        # Player load spikes (>20% week-over-week increase)
        if len(self.loads) >= 14:
            prev_week = sum(d.player_load for d in self.loads[-14:-7])
            this_week = sum(d.player_load for d in recent)
            if prev_week > 0 and this_week > prev_week * 1.2:
                spike_risk = min(80.0, (this_week / prev_week - 1.2) * 200)
            else:
                spike_risk = 0.0
        else:
            spike_risk = 0.0

        # Consecutive training days without rest
        consecutive_days = 0
        max_consecutive = 0
        for d in recent:
            if d.total_distance > 0:
                consecutive_days += 1
                max_consecutive = max(max_consecutive, consecutive_days)
            else:
                consecutive_days = 0

        consec_risk = max(0, (max_consecutive - 5) * 15)

        return min(100.0, hsr_risk * 0.4 + spike_risk * 0.4 + consec_risk * 0.2)

    # ── Factor 3: Game Exposure ──

    def _game_exposure_risk(self) -> float:
        """
        Assess risk from game minutes and game density.
        High game volume → elevated injury risk.
        """
        recent_games = [d for d in self.loads[-14:] if d.is_game and d.game_minutes > 0]
        recent_30 = [d for d in self.loads[-30:] if d.is_game and d.game_minutes > 0]

        # Game minutes in last 7 days
        mins_7 = sum(d.game_minutes for d in self.loads[-7:] if d.is_game)
        # Game minutes in last 30 days
        mins_30 = sum(d.game_minutes for d in self.loads[-30:] if d.is_game)
        # Game density (games per 7 days)
        games_7 = len([d for d in self.loads[-7:] if d.is_game])
        # Days since last game
        days_since_game = 999
        for i, d in enumerate(reversed(self.loads)):
            if d.is_game:
                days_since_game = i
                break

        risk = 0.0

        # Minutes played risk
        if mins_7 > 90:   # Full game equivalent
            risk += min(50.0, (mins_7 - 90) * 0.5)
        if mins_30 > 270:  # 3 full games in 30 days
            risk += min(30.0, (mins_30 - 270) * 0.2)

        # Game density risk
        if games_7 >= 3:
            risk += 30.0
        elif games_7 == 2:
            risk += 15.0

        # Short turnaround risk
        if 1 <= days_since_game <= 2:
            risk += 20.0
        elif days_since_game == 0:
            risk += 30.0   # Game today — recovery mode

        return min(100.0, risk)

    # ── Factor 4: Recovery Deficit ──

    def _recovery_risk(self) -> float:
        """
        Assess risk from inadequate recovery.
        Sleep, soreness, rest days.
        """
        recent = self.loads[-7:]

        # Average sleep
        avg_sleep = sum(d.sleep_hours for d in recent) / len(recent)
        sleep_risk = 0.0
        if avg_sleep < 6:
            sleep_risk = 80.0
        elif avg_sleep < 7:
            sleep_risk = 40.0
        elif avg_sleep < 8:
            sleep_risk = 15.0

        # Average sleep quality
        avg_sleep_qual = sum(d.sleep_quality for d in recent) / len(recent)
        quality_risk = max(0, (4 - avg_sleep_qual) * 25)

        # Soreness
        avg_soreness = sum(d.soreness for d in recent) / len(recent)
        soreness_risk = max(0, (avg_soreness - 2) * 25)

        # Rest days (no training)
        rest_days = sum(1 for d in recent if d.total_distance < 100 and not d.is_game)
        rest_risk = 0.0
        if rest_days == 0:
            rest_risk = 40.0  # No rest at all
        elif rest_days < 2:
            rest_risk = 20.0

        return min(100.0, sleep_risk * 0.3 + quality_risk * 0.25
                   + soreness_risk * 0.25 + rest_risk * 0.2)

    # ── Factor 5: Movement Pattern Stress ──

    def _movement_stress_risk(self) -> float:
        """
        Assess risk from high-intensity movement patterns.
        Accelerations, decelerations, and COD impose high mechanical load.
        """
        recent = self.loads[-7:]

        total_accel = sum(d.accelerations for d in recent)
        total_decel = sum(d.decelerations for d in recent)
        total_cod = sum(d.changes_direction for d in recent)

        # High-intensity efforts per day
        days = len(recent)
        efforts_per_day = (total_accel + total_decel + total_cod) / max(days, 1)

        risk = 0.0
        if efforts_per_day > 30:
            risk = min(100.0, (efforts_per_day - 30) * 2.5)
        elif efforts_per_day > 20:
            risk = (efforts_per_day - 20) * 5

        # Spike detection
        if len(self.loads) >= 14:
            prev_efforts = sum(
                d.accelerations + d.decelerations + d.changes_direction
                for d in self.loads[-14:-7]
            )
            this_efforts = total_accel + total_decel + total_cod
            if prev_efforts > 0 and this_efforts > prev_efforts * 1.3:
                risk += 20.0

        return min(100.0, risk)

    # ── Composite Score ──

    def assess(self) -> InjuryRiskReport:
        """Run the full risk assessment and return a report."""

        acwr = self._compute_acwr()
        acwr_risk = self._acwr_risk_score(acwr)
        train_risk = self._training_load_risk()
        game_risk = self._game_exposure_risk()
        recovery_risk = self._recovery_risk()
        movement_risk = self._movement_stress_risk()

        # Composite score (weighted)
        risk_score = (
            self.WEIGHT_ACWR * acwr_risk
            + self.WEIGHT_TRAINING_LOAD * train_risk
            + self.WEIGHT_GAME_EXPOSURE * game_risk
            + self.WEIGHT_RECOVERY * recovery_risk
            + self.WEIGHT_MOVEMENT_STRESS * movement_risk
        )

        # Injury history modifier (adds up to 10 points for recent injuries)
        history_modifier = min(10, self.profile.injury_history * 3)
        risk_score = min(100, risk_score + history_modifier)

        # Risk level
        if risk_score < 20:
            risk_level = "Low"
        elif risk_score < 40:
            risk_level = "Moderate"
        elif risk_score < 60:
            risk_level = "Elevated"
        elif risk_score < 80:
            risk_level = "High"
        else:
            risk_level = "Very High"

        # Workload recommendation
        if risk_score < 25:
            workload_rec = "Increase"
        elif risk_score < 45:
            workload_rec = "Maintain"
        elif risk_score < 65:
            workload_rec = "Decrease"
        else:
            workload_rec = "Significant Decrease"

        # Training plan
        training_plan = self._generate_training_plan(
            risk_score, acwr, acwr_risk, train_risk,
            game_risk, recovery_risk, movement_risk
        )

        # Key findings
        key_findings = self._generate_findings(
            acwr, acwr_risk, train_risk, game_risk,
            recovery_risk, movement_risk
        )

        # Daily data summary
        recent = self.loads[-7:]
        total_dist_7d = sum(d.total_distance for d in recent)
        games_7d = len([d for d in recent if d.is_game])
        rest_7d = sum(1 for d in recent if d.total_distance < 100 and not d.is_game)

        daily_summary = (
            f"Last 7 days: {total_dist_7d:.0f}m total distance, "
            f"{games_7d} games, {rest_7d} rest days, "
            f"{len(self.loads)} total days in window"
        )

        return InjuryRiskReport(
            athlete=self.profile,
            risk_score=round(risk_score, 1),
            risk_level=risk_level,
            acwr=round(acwr, 2),
            acwr_risk=round(acwr_risk, 1),
            training_load_risk=round(train_risk, 1),
            game_exposure_risk=round(game_risk, 1),
            recovery_risk=round(recovery_risk, 1),
            movement_stress_risk=round(movement_risk, 1),
            workload_recommendation=workload_rec,
            training_plan=training_plan,
            key_findings=key_findings,
            daily_data_summary=daily_summary,
        )

    def _generate_training_plan(
        self,
        risk_score: float,
        acwr: float,
        acwr_risk: float,
        train_risk: float,
        game_risk: float,
        recovery_risk: float,
        movement_risk: float,
    ) -> str:
        """Generate a personalized training plan suggestion."""
        plan_parts = []

        # Volume recommendation
        if risk_score >= 65:
            plan_parts.append("REST: Recommend 1-2 complete rest days. Active recovery only (light cycling, swimming).")
        elif risk_score >= 45:
            reduction = min(50, int((risk_score - 45) * 2))
            plan_parts.append(f"REDUCED VOLUME: Decrease training volume by {reduction}% this week. Replace high-intensity with technique work.")
        else:
            plan_parts.append("STANDARD: Maintain current training volume. Focus on quality over quantity.")

        # ACWR-specific
        if acwr > 1.5:
            plan_parts.append("ACWR SPIKE: Acute load significantly exceeds chronic baseline. Schedule deload week.")
        elif acwr < 0.8:
            plan_parts.append("ACWR DEFICIT: Chronic load is dropping. Gradually increase baseline training to avoid deconditioning.")

        # Recovery-specific
        if recovery_risk >= 40:
            plan_parts.append("RECOVERY FOCUS: Prioritize sleep hygiene (target 8+ hrs). Add cold therapy post-training. Consider massage/physio.")
        elif recovery_risk >= 25:
            plan_parts.append("RECOVERY MAINTENANCE: Maintain current recovery protocols. Monitor soreness levels.")

        # Game-specific
        if game_risk >= 40:
            plan_parts.append("GAME MANAGEMENT: Consider minutes restriction in next match. Avoid back-to-back game days.")
        elif game_risk >= 25:
            plan_parts.append("LOAD BALANCE: Monitor game minutes. Ensure at least 1 rest day between games.")

        # Movement-specific
        if movement_risk >= 40:
            plan_parts.append("MOVEMENT STRAIN: Reduce high-intensity drills (accelerations, COD). Substitute with low-impact conditioning.")

        return "\n".join(plan_parts)

    def _generate_findings(
        self,
        acwr: float,
        acwr_risk: float,
        train_risk: float,
        game_risk: float,
        recovery_risk: float,
        movement_risk: float,
    ) -> List[str]:
        """Generate prioritized list of key findings."""
        findings = []

        # Rank factors by risk contribution
        factors = [
            ("ACWR", acwr_risk),
            ("Training Load", train_risk),
            ("Game Exposure", game_risk),
            ("Recovery", recovery_risk),
            ("Movement Stress", movement_risk),
        ]
        factors.sort(key=lambda x: x[1], reverse=True)

        for name, score in factors:
            if score >= 60:
                findings.append(f"HIGH {name.upper()} RISK (score: {score:.0f}/100) — primary concern.")
            elif score >= 35:
                findings.append(f"Moderate {name} risk (score: {score:.0f}/100) — requires monitoring.")
            elif score >= 20:
                findings.append(f"Low {name} risk (score: {score:.0f}/100) — within acceptable range.")

        if acwr < 0.8:
            findings.append(f"ACWR of {acwr:.2f} indicates possible undertraining. Chronic load may be dropping too quickly.")
        elif acwr > 1.5:
            findings.append(f"ACWR of {acwr:.2f} is in the DANGER ZONE (>1.5). Significant injury risk elevation.")
        elif acwr > 1.3:
            findings.append(f"ACWR of {acwr:.2f} is elevated (>1.3). Acute workload is outpacing chronic baseline.")

        recent = self.loads[-3:]
        for d in recent:
            if d.is_game and d.game_minutes > 60:
                findings.append(f"Recent game: {d.game_minutes}min on {d.date}. Ensure adequate recovery.")

        if self.profile.injury_history > 0:
            findings.append(
                f"Prior injury history ({self.profile.injury_history} in last 12mo) "
                f"increases baseline risk by {min(10, self.profile.injury_history * 3)} points."
            )

        return findings[:8]  # Limit to top 8 findings


# ──────────────────────────────────────────────
# Sample Data Generator
# ──────────────────────────────────────────────

def generate_sample_athlete_data(
    days: int = 28,
    profile: Optional[AthleteProfile] = None
) -> Tuple[AthleteProfile, List[DailyLoad]]:
    """
    Generate realistic synthetic athlete training data for testing.

    Creates a mix of training days, games, and rest days with
    realistic GPS and wellness metrics.
    """
    if profile is None:
        profile = AthleteProfile(
            name="Sample Athlete",
            position="Midfielder",
            age=24,
            injury_history=0,
            baseline_vo2max=52.0,
        )

    loads: List[DailyLoad] = []
    game_days: List[int] = []

    # Schedule 2 games per week (days ~3 and ~6)
    for w in range(max(1, days // 7)):
        game_days.append(w * 7 + 3)
        game_days.append(w * 7 + 6)

    for i in range(days):
        is_game = (i + 1) in game_days
        is_rest = not is_game and random.random() < 0.2  # 20% rest days

        if is_game:
            game_minutes = random.gauss(85, 10)
            game_minutes = max(45, min(120, game_minutes))

            daily = DailyLoad(
                date=f"2026-{1 + i // 28:02d}-{(i % 28) + 1:02d}",
                is_game=True,
                game_minutes=round(game_minutes),
                total_distance=round(random.gauss(10500, 1500)),
                high_speed_distance=round(random.gauss(800, 200)),
                sprint_distance=round(random.gauss(250, 80)),
                player_load=round(random.gauss(850, 150), 1),
                accelerations=random.randint(15, 35),
                decelerations=random.randint(12, 28),
                changes_direction=random.randint(8, 20),
                rpe=random.randint(7, 10),
                sleep_hours=round(random.gauss(7.0, 1.0), 1),
                sleep_quality=random.randint(2, 4),
                soreness=random.randint(3, 5),
                heart_rate_avg=round(random.gauss(155, 10), 1),
                heart_rate_max=round(random.gauss(185, 8), 1),
            )
        elif is_rest:
            daily = DailyLoad(
                date=f"2026-{1 + i // 28:02d}-{(i % 28) + 1:02d}",
                is_game=False,
                game_minutes=0,
                total_distance=round(random.gauss(2000, 500)),
                high_speed_distance=round(random.gauss(50, 30)),
                sprint_distance=0,
                player_load=round(random.gauss(150, 50), 1),
                accelerations=random.randint(1, 5),
                decelerations=random.randint(1, 4),
                changes_direction=random.randint(0, 3),
                rpe=random.randint(1, 3),
                sleep_hours=round(random.gauss(8.5, 0.8), 1),
                sleep_quality=random.randint(3, 5),
                soreness=random.randint(1, 2),
                heart_rate_avg=round(random.gauss(110, 15), 1),
                heart_rate_max=round(random.gauss(135, 10), 1),
            )
        else:
            # Training day
            daily = DailyLoad(
                date=f"2026-{1 + i // 28:02d}-{(i % 28) + 1:02d}",
                is_game=False,
                game_minutes=0,
                total_distance=round(random.gauss(6500, 1500)),
                high_speed_distance=round(random.gauss(400, 150)),
                sprint_distance=round(random.gauss(100, 50)),
                player_load=round(random.gauss(500, 150), 1),
                accelerations=random.randint(8, 20),
                decelerations=random.randint(6, 18),
                changes_direction=random.randint(4, 12),
                rpe=random.randint(4, 7),
                sleep_hours=round(random.gauss(7.5, 0.8), 1),
                sleep_quality=random.randint(3, 5),
                soreness=random.randint(2, 4),
                heart_rate_avg=round(random.gauss(135, 15), 1),
                heart_rate_max=round(random.gauss(170, 10), 1),
            )

        loads.append(daily)

    return profile, loads


def generate_high_risk_scenario() -> Tuple[AthleteProfile, List[DailyLoad]]:
    """
    Generate a high-risk scenario: heavy game schedule, poor recovery,
    high ACWR, elevated movement stress.

    Designed to produce risk score > 60 for testing.
    """
    profile = AthleteProfile(
        name="High-Risk Athlete",
        position="Defender",
        age=28,
        injury_history=2,
        baseline_vo2max=48.0,
    )

    loads: List[DailyLoad] = []

    # Phase 1 (days 0-20): moderate baseline load
    for i in range(21):
        is_game = (i % 3 == 1)  # game every 3rd day
        is_rest = not is_game and (i % 4 == 0)  # 1 rest day between games

        if is_game:
            daily = DailyLoad(
                date=f"2026-03-{(i % 28) + 1:02d}",
                is_game=True,
                game_minutes=random.randint(75, 90),
                total_distance=round(random.gauss(9500, 700)),
                high_speed_distance=round(random.gauss(700, 120)),
                sprint_distance=round(random.gauss(200, 50)),
                player_load=round(random.gauss(750, 80)),
                accelerations=random.randint(18, 28),
                decelerations=random.randint(14, 24),
                changes_direction=random.randint(8, 16),
                rpe=random.randint(7, 9),
                sleep_hours=round(random.gauss(7.5, 0.5), 1),
                sleep_quality=random.randint(3, 4),
                soreness=random.randint(2, 3),
                heart_rate_avg=round(random.gauss(150, 8), 1),
                heart_rate_max=round(random.gauss(180, 6), 1),
            )
        elif is_rest:
            daily = DailyLoad(
                date=f"2026-03-{(i % 28) + 1:02d}",
                is_game=False,
                game_minutes=0,
                total_distance=2000,
                high_speed_distance=0,
                sprint_distance=0,
                player_load=150,
                accelerations=2,
                decelerations=1,
                changes_direction=0,
                rpe=1,
                sleep_hours=round(random.gauss(8.5, 0.5), 1),
                sleep_quality=4,
                soreness=1,
                heart_rate_avg=100,
                heart_rate_max=120,
            )
        else:
            daily = DailyLoad(
                date=f"2026-03-{(i % 28) + 1:02d}",
                is_game=False,
                game_minutes=0,
                total_distance=round(random.gauss(6000, 800)),
                high_speed_distance=round(random.gauss(350, 100)),
                sprint_distance=round(random.gauss(90, 30)),
                player_load=round(random.gauss(450, 80)),
                accelerations=random.randint(8, 16),
                decelerations=random.randint(6, 14),
                changes_direction=random.randint(4, 10),
                rpe=random.randint(4, 6),
                sleep_hours=round(random.gauss(8.0, 0.5), 1),
                sleep_quality=random.randint(3, 5),
                soreness=random.randint(2, 3),
                heart_rate_avg=round(random.gauss(130, 10), 1),
                heart_rate_max=round(random.gauss(165, 8), 1),
            )

        loads.append(daily)

    # Phase 2 (days 21-27): HIGH SPIKE — heavy games, poor recovery, huge load
    for i in range(21, 28):
        is_game = (i % 2 == 0)  # game every other day
        # Massive load spike
        if is_game:
            daily = DailyLoad(
                date=f"2026-03-{(i % 28) + 1:02d}",
                is_game=True,
                game_minutes=random.randint(95, 110),
                total_distance=round(random.gauss(14000, 500)),  # Very high
                high_speed_distance=round(random.gauss(1400, 100)),  # Very high
                sprint_distance=round(random.gauss(450, 50)),
                player_load=round(random.gauss(1200, 80)),
                accelerations=random.randint(35, 50),
                decelerations=random.randint(30, 45),
                changes_direction=random.randint(20, 30),
                rpe=10,
                sleep_hours=round(random.gauss(5.5, 0.5), 1),  # Terrible sleep
                sleep_quality=random.randint(1, 2),
                soreness=5,  # Max soreness
                heart_rate_avg=round(random.gauss(165, 6), 1),
                heart_rate_max=round(random.gauss(195, 4), 1),
            )
        else:
            daily = DailyLoad(
                date=f"2026-03-{(i % 28) + 1:02d}",
                is_game=False,
                game_minutes=0,
                total_distance=round(random.gauss(9000, 500)),  # High training load
                high_speed_distance=round(random.gauss(700, 80)),
                sprint_distance=round(random.gauss(200, 40)),
                player_load=round(random.gauss(700, 60)),
                accelerations=random.randint(15, 25),
                decelerations=random.randint(12, 22),
                changes_direction=random.randint(8, 15),
                rpe=random.randint(6, 8),
                sleep_hours=round(random.gauss(6.0, 0.5), 1),
                sleep_quality=random.randint(2, 3),
                soreness=random.randint(4, 5),
                heart_rate_avg=round(random.gauss(145, 10), 1),
                heart_rate_max=round(random.gauss(178, 6), 1),
            )

        loads.append(daily)

    return profile, loads


def generate_low_risk_scenario() -> Tuple[AthleteProfile, List[DailyLoad]]:
    """
    Generate a low-risk scenario: well-managed load, good recovery,
    appropriate ACWR.
    """
    profile = AthleteProfile(
        name="Well-Managed Athlete",
        position="Goalkeeper",
        age=26,
        injury_history=0,
        baseline_vo2max=55.0,
    )

    loads: List[DailyLoad] = []
    game_days = {6, 13, 20, 27, 34, 41, 48, 55}

    for i in range(28):
        is_game = (i + 1) in game_days

        if is_game:
            daily = DailyLoad(
                date=f"2026-04-{(i % 28) + 1:02d}",
                is_game=True,
                game_minutes=random.randint(60, 75),  # Moderate minutes
                total_distance=round(random.gauss(8500, 800)),
                high_speed_distance=round(random.gauss(500, 120)),
                sprint_distance=round(random.gauss(120, 40)),
                player_load=round(random.gauss(650, 100)),
                accelerations=random.randint(10, 20),
                decelerations=random.randint(8, 16),
                changes_direction=random.randint(4, 10),
                rpe=random.randint(5, 7),
                sleep_hours=round(random.gauss(8.5, 0.5), 1),  # Good sleep
                sleep_quality=random.randint(4, 5),
                soreness=random.randint(2, 3),
                heart_rate_avg=round(random.gauss(145, 10), 1),
                heart_rate_max=round(random.gauss(175, 8), 1),
            )
        elif (i + 1) % 3 == 0:  # Regular rest days
            daily = DailyLoad(
                date=f"2026-04-{(i % 28) + 1:02d}",
                is_game=False,
                game_minutes=0,
                total_distance=round(random.gauss(1500, 500)),
                high_speed_distance=0,
                sprint_distance=0,
                player_load=round(random.gauss(120, 50)),
                accelerations=0,
                decelerations=0,
                changes_direction=0,
                rpe=random.randint(1, 2),
                sleep_hours=round(random.gauss(9.0, 0.5), 1),
                sleep_quality=5,
                soreness=1,
                heart_rate_avg=round(random.gauss(100, 10), 1),
                heart_rate_max=round(random.gauss(120, 10), 1),
            )
        else:
            daily = DailyLoad(
                date=f"2026-04-{(i % 28) + 1:02d}",
                is_game=False,
                game_minutes=0,
                total_distance=round(random.gauss(5500, 800)),
                high_speed_distance=round(random.gauss(300, 100)),
                sprint_distance=round(random.gauss(80, 30)),
                player_load=round(random.gauss(400, 80)),
                accelerations=random.randint(6, 14),
                decelerations=random.randint(5, 12),
                changes_direction=random.randint(3, 8),
                rpe=random.randint(3, 5),
                sleep_hours=round(random.gauss(8.0, 0.5), 1),
                sleep_quality=random.randint(4, 5),
                soreness=random.randint(1, 2),
                heart_rate_avg=round(random.gauss(125, 12), 1),
                heart_rate_max=round(random.gauss(160, 10), 1),
            )

        loads.append(daily)

    return profile, loads


# ──────────────────────────────────────────────
# Report Generation
# ──────────────────────────────────────────────

def report_to_dict(report: InjuryRiskReport) -> dict:
    """Convert an InjuryRiskReport to a JSON-serializable dict."""
    return {
        "pipeline": "apex-sports-intelligence-injury-risk-v1",
        "assessment_timestamp": __import__("datetime").datetime.now().isoformat(),
        "athlete": asdict(report.athlete),
        "risk_assessment": {
            "risk_score": report.risk_score,
            "risk_level": report.risk_level,
            "acwr": report.acwr,
        },
        "factor_breakdown": {
            "acute_chronic_workload_ratio": {
                "score": report.acwr_risk,
                "weight": InjuryRiskEngine.WEIGHT_ACWR,
                "description": "Ratio of 1-week to 4-week average workload. Sweet spot: 0.8-1.3."
            },
            "training_load_fatigue": {
                "score": report.training_load_risk,
                "weight": InjuryRiskEngine.WEIGHT_TRAINING_LOAD,
                "description": "High-speed running ratio, player load spikes, consecutive training days."
            },
            "game_exposure": {
                "score": report.game_exposure_risk,
                "weight": InjuryRiskEngine.WEIGHT_GAME_EXPOSURE,
                "description": "Game minutes (7d/30d), game density, days since last game."
            },
            "recovery_deficit": {
                "score": report.recovery_risk,
                "weight": InjuryRiskEngine.WEIGHT_RECOVERY,
                "description": "Sleep quality/duration, soreness levels, rest day frequency."
            },
            "movement_pattern_stress": {
                "score": report.movement_stress_risk,
                "weight": InjuryRiskEngine.WEIGHT_MOVEMENT_STRESS,
                "description": "High-intensity accelerations, decelerations, changes of direction."
            },
        },
        "recommendations": {
            "workload": report.workload_recommendation,
            "training_plan": report.training_plan,
        },
        "key_findings": report.key_findings,
        "data_summary": report.daily_data_summary,
    }


def print_report(report: InjuryRiskReport):
    """Pretty-print a risk report to stdout."""
    sep = "─" * 60

    print(f"\n{' APEX SPORTS INTELLIGENCE — INJURY RISK REPORT ':=^62}")
    print(sep)
    print(f"  Athlete: {report.athlete.name}")
    print(f"  Position: {report.athlete.position}")
    print(f"  Age: {report.athlete.age}")
    print(f"  Injury History (12mo): {report.athlete.injury_history}")
    print(sep)

    # Risk score with color indicator
    score = report.risk_score
    if score < 20:
        indicator = "🟢 LOW"
    elif score < 40:
        indicator = "🟡 MODERATE"
    elif score < 60:
        indicator = "🟠 ELEVATED"
    elif score < 80:
        indicator = "🔴 HIGH"
    else:
        indicator = "⛔ VERY HIGH"

    print(f"\n  RISK SCORE: {score:.0f}/100  —  {indicator}")
    print(f"  ACWR: {report.acwr:.2f}  (sweet spot: 0.8–1.3)")
    print(f"\n  WORKLOAD RECOMMENDATION: {report.workload_recommendation}")
    print(sep)

    print(f"\n  {'Factor Breakdown':^58}")
    print(f"  {'─' * 50}")
    factors = [
        ("ACWR", report.acwr_risk, InjuryRiskEngine.WEIGHT_ACWR),
        ("Training Load", report.training_load_risk, InjuryRiskEngine.WEIGHT_TRAINING_LOAD),
        ("Game Exposure", report.game_exposure_risk, InjuryRiskEngine.WEIGHT_GAME_EXPOSURE),
        ("Recovery", report.recovery_risk, InjuryRiskEngine.WEIGHT_RECOVERY),
        ("Movement Stress", report.movement_stress_risk, InjuryRiskEngine.WEIGHT_MOVEMENT_STRESS),
    ]
    for name, sc, wt in factors:
        bar = "█" * int(sc / 5) + "░" * (20 - int(sc / 5))
        print(f"    {name:<18s} {bar} {sc:5.1f}  (weight: {wt:.0%})")

    print(sep)
    print(f"\n  {'Key Findings':^58}")
    for i, finding in enumerate(report.key_findings, 1):
        print(f"    {i}. {finding}")

    print(sep)
    print(f"\n  {'Training Plan':^58}\n")
    for line in report.training_plan.split("\n"):
        print(f"    • {line}")

    print(f"\n  {sep}")
    print(f"  Data: {report.daily_data_summary}")
    print(f"{' END REPORT ':=^62}\n")


# ──────────────────────────────────────────────
# CLI
# ──────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(
        description="Apex Sports Intelligence — Injury Risk Prediction Prototype",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=(
            "Examples:\n"
            "  python injury_risk_model.py --demo\n"
            "  python injury_risk_model.py --demo --scenario high\n"
            "  python injury_risk_model.py -i data.json -o report.json\n"
        ),
    )
    parser.add_argument("-i", "--input", help="Path to athlete data JSON")
    parser.add_argument("-o", "--output", help="Path to output report JSON")
    parser.add_argument("--demo", action="store_true",
                        help="Run with synthetic sample data")
    parser.add_argument("--scenario", choices=["normal", "high", "low"],
                        default="normal",
                        help="Risk scenario for demo (default: normal)")
    return parser.parse_args()


def run_demo(scenario: str):
    """Run the risk assessment on a synthetic athlete."""
    random.seed(42)  # Reproducible

    if scenario == "high":
        profile, loads = generate_high_risk_scenario()
    elif scenario == "low":
        profile, loads = generate_low_risk_scenario()
    else:
        profile, loads = generate_sample_athlete_data()

    engine = InjuryRiskEngine(profile, loads)
    report = engine.assess()
    print_report(report)
    return report


def run_from_file(input_path: str, output_path: Optional[str] = None):
    """Load athlete data from JSON and run assessment."""
    with open(input_path) as f:
        data = json.load(f)

    profile = AthleteProfile(**data.get("athlete", {}))
    loads = [DailyLoad(**d) for d in data.get("load_history", [])]

    engine = InjuryRiskEngine(profile, loads)
    report = engine.assess()
    print_report(report)

    if output_path:
        with open(output_path, "w") as f:
            json.dump(report_to_dict(report), f, indent=2)
        print(f"\nReport saved to {output_path}")

    return report


if __name__ == "__main__":
    args = main()

    if args.demo:
        report = run_demo(args.scenario)
    elif args.input:
        report = run_from_file(args.input, args.output)
    else:
        print("No input specified. Use --demo or -i <file>")
        print("Try: python injury_risk_model.py --demo")
        sys.exit(1)

    # Save output if requested
    if args.output and not args.input:
        with open(args.output, "w") as f:
            json.dump(report_to_dict(report), f, indent=2)
        print(f"\nReport saved to {args.output}")