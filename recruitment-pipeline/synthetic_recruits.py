#!/usr/bin/env python3
"""
Apex Sports Intelligence — Synthetic Recruitment Data Generator
================================================================
Standalone script to generate realistic synthetic athlete data for testing
the ranking engine and recruitment pipeline.

Usage:
  python synthetic_recruits.py -o recruits.json --sport basketball --count 100
  python synthetic_recruits.py --list-sports
"""

import argparse
import json
import random
import sys
from datetime import datetime

# Re-use the generator from the main pipeline
from recruitment_scraper import SyntheticDataGenerator, AthleteRecord, asdict, SPORT_CONFIGS


def main():
    parser = argparse.ArgumentParser(
        description="Generate synthetic athlete data for recruitment pipeline testing",
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument("-o", "--output", default="synthetic_recruits.json",
                        help="Output JSON file (default: synthetic_recruits.json)")
    parser.add_argument("--sport", default="basketball",
                        choices=list(SPORT_CONFIGS.keys()),
                        help="Sport (default: basketball)")
    parser.add_argument("--league", default="ncaa-d1",
                        help="League (default: ncaa-d1)")
    parser.add_argument("--count", "-n", type=int, default=50,
                        help="Number of athlete records (default: 50)")
    parser.add_argument("--team", default=None,
                        help="Team/school name (optional)")
    parser.add_argument("--seed", type=int, default=42,
                        help="Random seed for reproducibility (default: 42)")
    parser.add_argument("--list-sports", action="store_true",
                        help="List available sports and quit")
    return parser.parse_args()


if __name__ == "__main__":
    args = main()

    if args.list_sports:
        print("\nAvailable sports:")
        for key, cfg in SPORT_CONFIGS.items():
            print(f"  {key:15s} — {cfg['label']}")
            print(f"      Leagues: {', '.join(cfg['leagues'])}")
            print(f"      Positions: {', '.join(cfg['positions'][:6])}{'...' if len(cfg['positions']) > 6 else ''}")
        print()
        sys.exit(0)

    gen = SyntheticDataGenerator(seed=args.seed, sport=args.sport)
    records = gen.generate(args.count, league=args.league, team=args.team)

    output = {
        "pipeline": "apex-synthetic-recruits-v1",
        "generated_at": datetime.now().isoformat(),
        "sport": args.sport,
        "league": args.league,
        "team": args.team,
        "count": len(records),
        "records": [asdict(r) for r in records],
    }

    with open(args.output, "w") as f:
        json.dump(output, f, indent=2, default=str)

    print(f"\nGenerated {len(records)} synthetic {args.sport} athletes → {args.output}")
    print(f"  Leagues represented: {args.league}")
    if args.team:
        print(f"  Team: {args.team}")
    print(f"  Random seed: {args.seed}")

    # Quick stats
    stars_dist = {}
    for r in records:
        s = r.stars_rating or 0
        stars_dist[s] = stars_dist.get(s, 0) + 1
    print(f"  Stars distribution: {dict(sorted(stars_dist.items()))}")
    print()