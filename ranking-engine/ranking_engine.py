#!/usr/bin/env python3
"""
Apex Sports Intelligence — Prospect Ranking Engine with AI Scouting Summaries
=============================================================================
Takes raw recruitment data and produces ranked prospect lists with AI-written
scouting summaries. Feeds directly into the Recruiting UI.

Pipeline:
  Raw Recruit Data → Normalize → Composite Scoring → Rank → Generate Scouting Reports → JSON Output

Usage:
  python ranking_engine.py -i recruits.json -o rankings.json
  python ranking_engine.py --demo -n 30 -o demo_rankings.json
  python ranking_engine.py --sport basketball --demo --position PG

Dependencies:
  Python 3.10+ standard library only. No external packages required.
"""

import argparse
import json
import math
import os
import random
import sys
from dataclasses import dataclass, field, asdict
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple


# ═══════════════════════════════════════════════════════════════
# Data Structures
# ═══════════════════════════════════════════════════════════════

@dataclass
class RankedProspect:
    """A single ranked prospect with full breakdown."""
    rank: int = 0
    composite_score: float = 0.0        # 0-100 overall
    
    # Factor scores (0-100 each)
    stats_score: float = 0.0
    athletic_score: float = 0.0
    competition_score: float = 0.0
    positional_score: float = 0.0
    
    # Player info (from input)
    record_id: str = ""
    full_name: str = ""
    position: str = ""
    school: str = ""
    league: str = ""
    sport: str = ""
    stars_rating: Optional[int] = None
    national_rank: Optional[int] = None
    
    # Scouting
    scouting_summary: str = ""
    strengths: List[str] = field(default_factory=list)
    areas_for_improvement: List[str] = field(default_factory=list)
    comparable_archetype: str = ""
    ceiling: str = ""                   # "Role Player" | "Starter" | "Star" | "All-Conference" | "Pro"
    
    # Raw input reference
    raw_data: dict = field(default_factory=dict)


@dataclass
class RankingOutput:
    """Complete ranking engine output."""
    pipeline: str = "apex-ranking-engine-v1"
    generated_at: str = ""
    sport: str = ""
    league: str = ""
    total_prospects: int = 0
    position_filters: List[str] = field(default_factory=list)
    rankings: List[RankedProspect] = field(default_factory=list)
    metadata: dict = field(default_factory=dict)


# ═══════════════════════════════════════════════════════════════
# Position Archetypes & Templates
# ═══════════════════════════════════════════════════════════════

# NBA/NCAAB player archetypes for comparison
BASKETBALL_ARCHETYPES = {
    "PG": [
        ("Floor General", "Chris Paul / Steve Nash type — elite playmaker and facilitator"),
        ("Scoring Guard", "Damian Lillard / Trae Young type — primary scorer who creates off the dribble"),
        ("Combo Guard", "Jrue Holiday type — two-way guard who can score and defend"),
        ("Defensive Stopper", "Marcus Smart type — lockdown defender with playmaking ability"),
    ],
    "SG": [
        ("3-and-D Wing", "Klay Thompson / Mikal Bridges type — elite shooter and defender"),
        ("Shot Creator", "Devin Booker / Bradley Beal type — creates own shot from anywhere"),
        ("Athletic Slasher", "Zach LaVine / Anthony Edwards type — explosive scorer at the rim"),
    ],
    "SF": [
        ("Point Forward", "LeBron James / Luka Doncic type — primary initiator from the wing"),
        ("3-and-D Wing", "Paul George / Kawhi Leonard type — two-way star who shoots and defends"),
        ("Athletic Wing", "Jaylen Brown / Andrew Wiggins type — physical wing who attacks the basket"),
    ],
    "PF": [
        ("Stretch Four", "Kevin Love / Kristaps Porzingis type — floor-spacing big who shoots from outside"),
        ("Interior Scorer", "Zion Williamson / Julius Randle type — physical scorer in the paint"),
        ("Modern Big", "Draymond Green / Bam Adebayo type — versatile defender and playmaker"),
    ],
    "C": [
        ("Rim Protector", "Rudy Gobert / Myles Turner type — elite shot-blocker and defensive anchor"),
        ("Traditional Post", "Joel Embiid / Nikola Jokic type — skilled scorer from the post"),
        ("Stretch Five", "Brook Lopez type — floor-spacing center who also protects the rim"),
    ],
}

FOOTBALL_ARCHETYPES = {
    "QB": [
        ("Pocket Passer", "Tom Brady / Peyton Manning type — accurate passer from the pocket"),
        ("Dual-Threat", "Patrick Mahomes / Lamar Jackson type — extends plays with mobility"),
        ("Game Manager", "Alex Smith type — efficient decision-maker who limits mistakes"),
    ],
    "RB": [
        ("Power Back", "Derrick Henry type — physical runner who breaks tackles"),
        ("Scat Back", "Christian McCaffrey type — elusive receiver out of the backfield"),
        ("Speed Back", "Raheem Mostert type — home-run threat with elite speed"),
    ],
    "WR": [
        ("Deep Threat", "Tyreek Hill type — stretches the field with elite speed"),
        ("Possession Receiver", "Michael Thomas type — reliable hands in traffic"),
        ("Red Zone Target", "Mike Evans type — uses size to win contested catches"),
    ],
}

SOCCER_ARCHETYPES = {
    "GK": [
        ("Shot Stopper", "Alisson / Courtois type — elite reflexes and positioning"),
        ("Sweeper Keeper", "Manuel Neuer / Ederson type — comfortable playing out from the back"),
    ],
    "CB": [
        ("Traditional Defender", "Virgil van Dijk type — dominant in the air and 1v1 situations"),
        ("Ball-Playing Defender", "John Stones type — builds play from the back"),
    ],
    "CM": [
        ("Box-to-Box", "Steven Gerrard / Jude Bellingham type — covers every blade of grass"),
        ("Deep Lying Playmaker", "Andrea Pirlo / Jorginho type — controls tempo from deep"),
    ],
    "ST": [
        ("Poacher", "Erling Haaland type — lethal finisher inside the box"),
        ("Target Man", "Olivier Giroud / Harry Kane type — holds up play and finishes"),
    ],
}

SCORING_WEIGHTS = {
    "basketball": {
        "stats": {"points_per_game": 0.30, "assists_per_game": 0.15, "rebounds_per_game": 0.12,
                  "steals_per_game": 0.08, "blocks_per_game": 0.08, "field_goal_pct": 0.12,
                  "three_point_pct": 0.10, "free_throw_pct": 0.05},
        "positional_multipliers": {"PG": 1.05, "SG": 1.00, "SF": 1.00, "PF": 0.95, "C": 0.95},
    },
    "soccer": {
        "stats": {"goals": 0.25, "assists": 0.20, "games_played": 0.15,
                  "pass_accuracy": 0.20, "tackles_pg": 0.10, "interceptions_pg": 0.10},
        "positional_multipliers": {"GK": 0.90, "CB": 1.00, "LB": 0.95, "RB": 0.95, "CM": 1.05,
                                    "CAM": 1.05, "LM": 1.00, "RM": 1.00, "LW": 1.05, "RW": 1.05,
                                    "ST": 1.10, "CF": 1.05},
    },
    "football": {
        "stats": {"touchdowns": 0.25, "yards": 0.20, "completions": 0.10,
                  "tackles": 0.15, "interceptions": 0.15, "field_goal_pct": 0.15},
        "positional_multipliers": {"QB": 1.15, "RB": 1.00, "WR": 1.05, "TE": 0.95, "OL": 0.90,
                                    "DL": 0.95, "LB": 1.00, "CB": 1.05, "S": 1.00, "K": 0.85, "P": 0.85},
    },
    "baseball": {
        "stats": {"batting_avg": 0.25, "home_runs": 0.20, "rbi": 0.15,
                  "stolen_bases": 0.10, "era": 0.15, "strikeouts": 0.15},
        "positional_multipliers": {"P": 1.10, "C": 1.05, "1B": 0.95, "2B": 1.00, "3B": 1.00,
                                    "SS": 1.10, "LF": 0.95, "CF": 1.05, "RF": 0.95, "DH": 0.90},
    },
}

# Competition level factors
COMPETITION_FACTORS = {
    "ncaa-d1": 1.0,
    "ncaa d1": 1.0,
    "NCAA D1": 1.0,
    "ncaa-d2": 0.85,
    "ncaa d2": 0.85,
    "NCAA D2": 0.85,
    "ncaa-d3": 0.70,
    "ncaa d3": 0.70,
    "NCAA D3": 0.70,
    "njcaa": 0.75,
    "high-school": 0.65,
    "high_school": 0.65,
    "academy": 0.80,
    "junior-college": 0.75,
}

# Star rating → base score
STAR_BASE_SCORES = {5: 90, 4: 75, 3: 60, 2: 45, 1: 30}

# Ceiling labels based on composite score
CEILING_LABELS = [
    (85, "Pro / Professional"),
    (75, "All-Conference"),
    (65, "Star / High-Level Starter"),
    (50, "Solid Starter"),
    (35, "Role Player"),
    (0, "Developmental / Depth"),
]


# ═══════════════════════════════════════════════════════════════
# Composite Scoring Engine
# ═══════════════════════════════════════════════════════════════

class RankingEngine:
    """
    Computes composite prospect scores and generates AI scouting summaries.
    """

    def __init__(self, sport: str = "basketball"):
        self.sport = sport.lower()
        self.config = SCORING_WEIGHTS.get(self.sport, SCORING_WEIGHTS["basketball"])

    def rank(self, records: List[dict], 
             position_filters: Optional[List[str]] = None,
             top_n: Optional[int] = None) -> RankingOutput:
        """
        Process raw recruit records and return ranked prospects.
        """
        prospects: List[RankedProspect] = []

        for raw in records:
            # Skip if position filter active
            pos = raw.get("position", "")
            if position_filters and pos not in position_filters:
                continue

            prospect = self._score_prospect(raw)
            prospects.append(prospect)

        # Sort by composite score descending
        prospects.sort(key=lambda p: p.composite_score, reverse=True)

        # Assign ranks
        for i, p in enumerate(prospects):
            p.rank = i + 1

        # Trim to top_n if specified
        if top_n and top_n < len(prospects):
            prospects = prospects[:top_n]

        sport = records[0].get("sport", self.sport) if records else self.sport
        league = records[0].get("league", "") if records else ""

        return RankingOutput(
            generated_at=datetime.now().isoformat(),
            sport=sport,
            league=league,
            total_prospects=len(prospects),
            position_filters=position_filters or [],
            rankings=prospects,
            metadata={
                "scoring_config": self.config,
                "input_count": len(records),
                "filtered_count": len(prospects),
            }
        )

    def _score_prospect(self, raw: dict) -> RankedProspect:
        """
        Compute individual prospect score across 4 factors.
        """
        stats_score = self._compute_stats_score(raw)
        athletic_score = self._compute_athletic_score(raw)
        competition_score = self._compute_competition_score(raw)
        positional_score = self._compute_positional_score(raw)

        # Composite: weighted sum
        composite = (
            stats_score * 0.40 +
            athletic_score * 0.25 +
            competition_score * 0.20 +
            positional_score * 0.15
        )

        # Cap at 100
        composite = min(100.0, composite)

        # Generate scouting content
        strengths, weaknesses = self._generate_scouting_points(raw, stats_score)
        archetype = self._match_archetype(raw)
        ceiling = self._get_ceiling(composite)
        summary = self._generate_summary(raw, composite, archetype, ceiling)

        return RankedProspect(
            composite_score=round(composite, 1),
            stats_score=round(stats_score, 1),
            athletic_score=round(athletic_score, 1),
            competition_score=round(competition_score, 1),
            positional_score=round(positional_score, 1),
            record_id=raw.get("record_id", ""),
            full_name=raw.get("full_name", "Unknown"),
            position=raw.get("position", ""),
            school=raw.get("school", ""),
            league=raw.get("league", ""),
            sport=raw.get("sport", self.sport),
            stars_rating=raw.get("stars_rating"),
            national_rank=raw.get("national_rank"),
            scouting_summary=summary,
            strengths=strengths,
            areas_for_improvement=weaknesses,
            comparable_archetype=archetype,
            ceiling=ceiling,
            raw_data=raw,
        )

    # ── Factor 1: Stats Performance (40%) ──

    def _compute_stats_score(self, raw: dict) -> float:
        """
        Score based on statistical production relative to position.
        Uses sport-specific stat weights.
        """
        stat_weights = self.config.get("stats", {})
        if not stat_weights:
            return 50.0  # Default middle score

        score = 0.0
        total_weight = 0.0

        for stat_field, weight in stat_weights.items():
            raw_value = raw.get(stat_field, raw.get("extra_stats", {}).get(stat_field))
            if raw_value is None:
                # Try extra_stats
                extra = raw.get("extra_stats", {})
                raw_value = extra.get(stat_field)

            if raw_value is None:
                continue

            # Normalize the stat value to 0-100 scale
            normalized = self._normalize_stat(stat_field, raw_value, raw)
            score += normalized * weight
            total_weight += weight

        if total_weight == 0:
            return 50.0

        base_score = score / total_weight

        # Apply star rating bonus
        stars = raw.get("stars_rating", 0) or 0
        star_bonus = STAR_BASE_SCORES.get(stars, 0) * 0.15
        base_score += star_bonus

        return min(100.0, base_score)

    def _normalize_stat(self, stat_field: str, value: float, raw: dict) -> float:
        """
        Normalize a raw stat to 0-100 scale.
        Uses position-appropriate benchmarks for each sport.
        """
        pos = raw.get("position", "")

        # Basketball stat normalization
        if self.sport == "basketball":
            benchmarks = {
                "points_per_game":      (0, 30),      # 0-30 PPG range
                "assists_per_game":     (0, 10),
                "rebounds_per_game":    (0, 15),
                "steals_per_game":      (0, 4),
                "blocks_per_game":      (0, 3),
                "field_goal_pct":       (0.30, 0.65), # 30%-65% range
                "three_point_pct":      (0.20, 0.50),
                "free_throw_pct":       (0.50, 0.95),
            }
            lo, hi = benchmarks.get(stat_field, (0, 100))
            return self._scale(value, lo, hi, 0, 100)

        # Soccer stat normalization
        elif self.sport == "soccer":
            benchmarks = {
                "goals":                (0, 25),
                "assists":              (0, 15),
                "games_played":         (0, 40),
                "pass_accuracy":        (50, 95),
                "tackles_pg":           (0, 6),
                "interceptions_pg":     (0, 5),
            }
            lo, hi = benchmarks.get(stat_field, (0, 100))
            return self._scale(value, lo, hi, 0, 100)

        # Football stat normalization
        elif self.sport == "football":
            benchmarks = {
                "touchdowns":           (0, 30),
                "yards":                (0, 2000),
                "completions":          (0, 300),
                "tackles":              (0, 150),
                "interceptions":        (0, 15),
                "field_goal_pct":       (0.50, 0.95),
            }
            lo, hi = benchmarks.get(stat_field, (0, 100))
            return self._scale(value, lo, hi, 0, 100)

        # Default scaling
        return self._scale(value, 0, 100, 0, 100)

    @staticmethod
    def _scale(value: float, in_lo: float, in_hi: float,
               out_lo: float = 0, out_hi: float = 100) -> float:
        """Map a value from one range to another, clamped."""
        if in_hi <= in_lo:
            return out_lo
        clamped = max(in_lo, min(in_hi, value))
        ratio = (clamped - in_lo) / (in_hi - in_lo)
        return out_lo + ratio * (out_hi - out_lo)

    # ── Factor 2: Athletic Measurables (25%) ──

    def _compute_athletic_score(self, raw: dict) -> float:
        """
        Score based on physical attributes: height, weight, age.
        """
        score = 0.0
        factors = 0

        # Height (taller is generally better for most sports)
        height = raw.get("height_cm")
        if height and height > 0:
            # Sport-specific height ideal ranges
            if self.sport == "basketball":
                h_score = self._scale(height, 170, 210, 30, 100)
            elif self.sport == "football":
                h_score = self._scale(height, 170, 200, 40, 100)
            else:
                h_score = self._scale(height, 160, 195, 40, 100)
            score += h_score
            factors += 1

        # Weight / BMI proxy
        weight = raw.get("weight_kg")
        if weight and weight > 0:
            if self.sport == "basketball":
                w_score = self._scale(weight, 65, 115, 30, 100)
            elif self.sport == "football":
                w_score = self._scale(weight, 70, 140, 30, 100)
            else:
                w_score = self._scale(weight, 55, 95, 40, 100)
            score += w_score
            factors += 1

        if factors == 0:
            return 50.0

        base = score / factors

        # Age bonus (younger = more potential)
        age = raw.get("age")
        if age and age > 0:
            age_score = self._scale(age, 22, 17, 0, 100)  # younger = higher
            base = base * 0.7 + age_score * 0.3
        else:
            base = base * 0.8  # Penalty for missing athletic data

        return min(100.0, base)

    # ── Factor 3: Competition Level (20%) ──

    def _compute_competition_score(self, raw: dict) -> float:
        """
        Score based on level of competition.
        NCAA D1 → highest, high school → lower.
        """
        league = raw.get("league", "").lower()
        base_factor = COMPETITION_FACTORS.get(league, 0.70)

        # Star rating bonus
        stars = raw.get("stars_rating", 0) or 0
        star_factor = 1.0 + (stars - 3) * 0.10 if stars >= 3 else 1.0

        # National rank bonus
        nat_rank = raw.get("national_rank")
        rank_factor = 1.0
        if nat_rank and nat_rank > 0:
            if nat_rank <= 25:
                rank_factor = 1.30
            elif nat_rank <= 50:
                rank_factor = 1.20
            elif nat_rank <= 100:
                rank_factor = 1.10
            elif nat_rank <= 250:
                rank_factor = 1.05

        return min(100.0, base_factor * star_factor * rank_factor * 70)

    # ── Factor 4: Positional Value (15%) ──

    def _compute_positional_score(self, raw: dict) -> float:
        """
        Score based on position scarcity and value.
        Premium positions (QB, PG, CB, etc.) score higher.
        """
        pos = raw.get("position", "")
        multipliers = self.config.get("positional_multipliers", {})

        multiplier = multipliers.get(pos, 1.0)

        # Base score from star rating
        stars = raw.get("stars_rating", 0) or 0
        star_base = STAR_BASE_SCORES.get(stars, 50)

        # Positional scarcity bonus
        scarcity_bonus = (multiplier - 1.0) * 50

        return min(100.0, star_base * 0.6 + scarcity_bonus)

    # ── Scouting Report Generation ──

    def _generate_scouting_points(self, raw: dict, stats_score: float) -> Tuple[List[str], List[str]]:
        """
        Generate strengths and areas for improvement based on stats profile.
        """
        strengths = []
        weaknesses = []
        pos = raw.get("position", "")
        sport = raw.get("sport", self.sport)

        if sport == "basketball":
            ppg = raw.get("points_per_game", 0) or 0
            apg = raw.get("assists_per_game", 0) or 0
            rpg = raw.get("rebounds_per_game", 0) or 0
            fgp = raw.get("field_goal_pct", 0) or 0
            tpp = raw.get("three_point_pct", 0) or 0
            ftp = raw.get("free_throw_pct", 0) or 0
            spg = raw.get("steals_per_game", 0) or 0
            bpg = raw.get("blocks_per_game", 0) or 0

            if ppg >= 15: strengths.append(f"Elite scorer ({ppg:.1f} PPG)")
            elif ppg >= 10: strengths.append(f"Reliable scorer ({ppg:.1f} PPG)")
            else: weaknesses.append("Needs to improve scoring consistency")

            if apg >= 5: strengths.append(f"Excellent playmaker ({apg:.1f} APG)")
            elif apg >= 3: strengths.append(f"Solid facilitator ({apg:.1f} APG)")
            else: weaknesses.append("Developing playmaking ability")

            if rpg >= 8: strengths.append(f"Strong rebounder ({rpg:.1f} RPG)")
            elif rpg < 4: weaknesses.append("Needs to rebound more actively")

            if fgp and fgp >= 0.50: strengths.append(f"Efficient shooter ({fgp:.0%} FG)")
            elif fgp and fgp < 0.40: weaknesses.append("Shot selection and efficiency need work")

            if tpp and tpp >= 0.40: strengths.append(f"Good outside shooter ({tpp:.0%} 3PT)")
            elif tpp and tpp < 0.30: weaknesses.append("Outside shooting range needs extension")

            if spg and spg >= 1.5: strengths.append(f"Disruptive defender ({spg:.1f} SPG)")
            if bpg and bpg >= 1.0: strengths.append(f"Shot-blocking presence ({bpg:.1f} BPG)")

        elif sport == "soccer":
            goals = raw.get("goals", 0) or 0
            assists = raw.get("assists", 0) or 0
            extra = raw.get("extra_stats", {})
            pas_acc = extra.get("pass_accuracy")

            if goals >= 10: strengths.append(f"Prolific scorer ({goals} goals)")
            elif goals >= 5: strengths.append(f"Good goal scorer ({goals} goals)")
            else: weaknesses.append("Needs to contribute more offensively")

            if assists >= 8: strengths.append(f"Creative playmaker ({assists} assists)")
            if pas_acc and pas_acc >= 85: strengths.append(f"High pass accuracy ({pas_acc:.0f}%)")

        elif sport == "football":
            extra = raw.get("extra_stats", {})
            tackles = extra.get("tackles", 0) or raw.get("tackles", 0) or 0

            if tackles >= 80: strengths.append(f"High motor defender ({tackles} tackles)")

        # Generic strengths based on stars
        stars = raw.get("stars_rating", 0) or 0
        if stars >= 4:
            strengths.append("High-major prospect with significant upside")
        elif stars == 3:
            strengths.append("Solid mid-major prospect with good fundamentals")

        # Ensure we always have at least 2 of each
        if len(strengths) < 2:
            strengths.append("Good work ethic and coachable")
            strengths.append("Team player with positive attitude")
        if len(weaknesses) < 2:
            weaknesses.append("Needs to add strength and physical maturity")
            weaknesses.append("Adjustment to higher level of competition required")

        return strengths[:4], weaknesses[:4]

    def _match_archetype(self, raw: dict) -> str:
        """
        Match player to a comparable archetype based on position and stats.
        """
        pos = raw.get("position", "")
        sport = raw.get("sport", self.sport)

        archetypes_map = {
            "basketball": BASKETBALL_ARCHETYPES,
            "football": FOOTBALL_ARCHETYPES,
            "soccer": SOCCER_ARCHETYPES,
        }

        arch_map = archetypes_map.get(sport, {})
        pos_arches = arch_map.get(pos, [])

        if not pos_arches:
            return "Versatile athlete"

        # Use deterministic selection based on record_id hash
        idx = 0
        rid = raw.get("record_id", "")
        if rid:
            idx = int(rid[:2], 16) % len(pos_arches)

        name, desc = pos_arches[idx]
        return f"{name} ({desc})"

    def _get_ceiling(self, score: float) -> str:
        """Determine player ceiling based on composite score."""
        for threshold, label in CEILING_LABELS:
            if score >= threshold:
                return label
        return CEILING_LABELS[-1][1]

    def _generate_summary(self, raw: dict, score: float,
                          archetype: str, ceiling: str) -> str:
        """Generate a natural-language scouting summary."""
        name = raw.get("full_name", "Prospect")
        pos = raw.get("position", "Athlete")
        school = raw.get("school", "Unknown")
        stars = raw.get("stars_rating", 0) or 0
        sport = raw.get("sport", self.sport)

        # Opening
        opener = (
            f"{name} is a {stars}-star {pos} prospect from {school} "
            f"with a composite score of {score:.0f}/100 ({ceiling} ceiling)."
        )

        # Body — pick template based on score tier
        if score >= 80:
            body = (
                f"Elite prospect who projects as one of the top players in this class. "
                f"Shows advanced skills and physical tools that translate immediately "
                f"to the next level. {archetype}. "
                f"Expected to make an early impact and compete for playing time as a freshman."
            )
        elif score >= 65:
            body = (
                f"High-quality prospect with a well-rounded game. "
                f"Has the physical tools and skill set to develop into a multi-year starter. "
                f"{archetype}. "
                f"Projects as a reliable contributor who will get better each season."
            )
        elif score >= 50:
            body = (
                f"Solid prospect with good fundamentals and room to grow. "
                f"Shows flashes of high-level ability but needs continued development. "
                f"{archetype}. "
                f"Projects as a rotation player who could exceed expectations with hard work."
            )
        else:
            body = (
                f"Developmental prospect with intriguing raw tools. "
                f"Has the physical foundation but needs refinement in several areas. "
                f"{archetype}. "
                f"Best suited for a program that invests in player development."
            )

        return f"{opener} {body}"


# ═══════════════════════════════════════════════════════════════
# CLI
# ═══════════════════════════════════════════════════════════════

def load_records(path: str) -> List[dict]:
    """Load recruit records from JSON (supports both wrapped and unwrapped)."""
    with open(path) as f:
        data = json.load(f)
    if isinstance(data, dict) and "records" in data:
        return data["records"]
    if isinstance(data, list):
        return data
    return []


def main():
    parser = argparse.ArgumentParser(
        description="Apex Sports Intelligence — Prospect Ranking Engine",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=(
            "Examples:\n"
            "  python ranking_engine.py --demo -o rankings.json\n"
            "  python ranking_engine.py -i recruits.json -o rankings.json\n"
            "  python ranking_engine.py --sport basketball --demo --position PG -o pg_rankings.json\n"
        ),
    )
    parser.add_argument("-i", "--input", help="Path to recruit data JSON")
    parser.add_argument("-o", "--output", default="rankings.json",
                        help="Output path (default: rankings.json)")
    parser.add_argument("--sport", default=None,
                        choices=["basketball", "soccer", "football", "baseball"],
                        help="Sport (auto-detected from data if omitted)")
    parser.add_argument("--position", action="append", default=[],
                        dest="positions", help="Filter by position (can be repeated)")
    parser.add_argument("--top", type=int, default=None,
                        help="Only show top N prospects")
    parser.add_argument("--demo", action="store_true",
                        help="Run with synthetic demo data")
    parser.add_argument("-n", "--count", type=int, default=50,
                        help="Number of demo prospects (default: 50)")
    return parser.parse_args()


if __name__ == "__main__":
    args = main()

    if args.demo:
        # Try loading from the recruitment pipeline test data first
        demo_paths = [
            "/home/team/shared/recruitment-pipeline/test_basketball.json",
            "/home/team/shared/recruitment-pipeline/test_soccer.json",
            "/home/team/shared/recruitment-pipeline/test_football.json",
        ]
        records = []
        for p in demo_paths:
            if os.path.exists(p):
                records = load_records(p)
                print(f"  [LOAD] Loaded {len(records)} records from {os.path.basename(p)}",
                      file=sys.stderr)
                break

        if not records:
            # Generate fresh demo data from the recruitment pipeline
            sys.path.insert(0, "/home/team/shared/recruitment-pipeline")
            from recruitment_scraper import SyntheticDataGenerator, AthleteRecord

            sport = args.sport or "basketball"
            gen = SyntheticDataGenerator(sport=sport)
            records_raw = gen.generate(args.count)
            records = [asdict(r) for r in records_raw]
            print(f"  [GEN] Generated {len(records)} synthetic {sport} records",
                  file=sys.stderr)

    elif args.input:
        records = load_records(args.input)
        print(f"  [LOAD] Loaded {len(records)} records from {args.input}",
              file=sys.stderr)
    else:
        print("No input specified. Use --demo or -i <file>", file=sys.stderr)
        print("Try: python ranking_engine.py --demo", file=sys.stderr)
        sys.exit(1)

    if not records:
        print("Error: no records loaded", file=sys.stderr)
        sys.exit(1)

    # Detect sport from data if not specified
    sport = args.sport or records[0].get("sport", "basketball")

    engine = RankingEngine(sport=sport)
    output = engine.rank(records, position_filters=args.positions or None,
                         top_n=args.top)

    # Save
    output_dict = asdict(output)
    # Strip raw_data from the JSON output to keep it clean
    for r in output_dict.get("rankings", []):
        r.pop("raw_data", None)

    with open(args.output, "w") as f:
        json.dump(output_dict, f, indent=2, default=str)

    # Pretty-print summary
    print(f"\n{'='*60}")
    print(f"  APEX RANKING ENGINE — RESULTS")
    print(f"  Sport: {output.sport}  |  League: {output.league}")
    print(f"  Total ranked: {output.total_prospects}")
    if output.position_filters:
        print(f"  Positions: {', '.join(output.position_filters)}")
    print(f"{'='*60}\n")

    print(f"  {'Rank':<6} {'Name':<28s} {'Pos':<5s} {'Score':<7s} {'Ceiling':<25s}")
    print(f"  {'─'*6} {'─'*28} {'─'*5} {'─'*7} {'─'*25}")
    for p in output.rankings[:20]:  # Show top 20
        ceiling_short = p.ceiling.split("/")[-1].strip() if "/" in p.ceiling else p.ceiling[:24]
        print(f"  {p.rank:<6} {p.full_name:<28s} {p.position:<5s} "
              f"{p.composite_score:<7.1f} {ceiling_short:<25s}")

    if len(output.rankings) > 20:
        print(f"  ... and {len(output.rankings) - 20} more")

    print(f"\n  {'─'*60}")
    print(f"  Score Distribution:")
    tiers = [("Elite (80+)", 80), ("High (65-79)", 65), ("Solid (50-64)", 50),
             ("Developmental (<50)", 0)]
    for label, threshold in tiers:
        count = sum(1 for p in output.rankings if p.composite_score >= threshold)
        if label == tiers[0][0]:
            pass  # already counted
        elif label == tiers[-1][0]:
            count = sum(1 for p in output.rankings if p.composite_score < 50)
        else:
            next_threshold = tiers[tiers.index((label, threshold)) - 1][1]
            count = sum(1 for p in output.rankings
                       if threshold <= p.composite_score < next_threshold)
        bar = "█" * max(1, int(count / max(len(output.rankings), 1) * 30))
        print(f"    {label:<25s} {bar} {count}")

    print(f"\n  Output saved to {args.output}")
    print(f"{'='*60}\n")