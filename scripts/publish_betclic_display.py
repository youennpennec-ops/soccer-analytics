"""Build the small Soccer Analytics display snapshot, never publish the raw feed."""
import json
import math
from datetime import datetime, timedelta, timezone
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data"
MAIN = {"MATCH_RESULT", "DOUBLE_CHANCE", "BOTH_TEAMS_TO_SCORE"}
TOTALS = {"OVER_UNDER": {0.5, 1.5, 2.5, 3.5, 4.5},
          "HOME_OVER_UNDER": {0.5, 1.5, 2.5},
          "AWAY_OVER_UNDER": {0.5, 1.5, 2.5}}

SHOT_MARKETS = {"SHOTS_OVER_UNDER", "HOME_SHOTS_OVER_UNDER", "AWAY_SHOTS_OVER_UNDER",
                "SHOTS_ON_TARGET_OVER_UNDER", "HOME_SHOTS_ON_TARGET_OVER_UNDER",
                "AWAY_SHOTS_ON_TARGET_OVER_UNDER"}

def dt(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00"))

def build(source, now):
    games = {}
    for gid, entry in source["games"].items():
        kickoff, captured = dt(entry["kickoff"]), dt(entry["capturedAt"])
        if not (captured < kickoff and captured <= now and now < kickoff <= now + timedelta(days=3)):
            continue
        markets = []
        seen = set()
        for market in entry["markets"]:
            category = market.get("canonicalMarket")
            if market.get("period") != "FULL_TIME" or category not in MAIN | TOTALS.keys() | SHOT_MARKETS:
                continue
            selections = []
            for sel in market.get("selections", []):
                odds = sel.get("odds")
                if not isinstance(odds, (float, int)) or not math.isfinite(odds) or odds <= 1:
                    continue
                line = sel.get("line")
                if line is None:
                    line = market.get("line")
                if category in TOTALS:
                    if line not in TOTALS[category] or sel.get("canonicalOutcome") not in {"OVER", "UNDER"}:
                        continue
                elif category in SHOT_MARKETS:
                    try:
                        line = float(line)
                    except (ValueError, TypeError):
                        continue
                    if not math.isfinite(line) or line <= 0 or line > 100 or not (line * 2).is_integer() or sel.get("canonicalOutcome") not in {"OVER", "UNDER"}:
                        continue
                elif line not in (None, 0):
                    continue
                outcome = sel.get("canonicalOutcome") or sel.get("rawName")
                if not outcome:
                    continue
                # Skip duplicate market/selection combinations rather than quoting conflicting prices.
                key = (category, line, outcome)
                if key in seen:
                    continue
                seen.add(key)
                selections.append({"rawName": sel.get("rawName"), "canonicalOutcome": sel.get("canonicalOutcome"), "line": line, "odds": odds})
            if selections:
                markets.append({"canonicalMarket": category, "period": "FULL_TIME", "selections": selections})
        if markets:
            games[gid] = {"capturedAt": entry["capturedAt"], "kickoff": entry["kickoff"], "markets": markets}
    if not games:
        raise RuntimeError("No current matched display odds; previous snapshot preserved")
    return {"schema_version": 1, "source": "PulseScore", "bookmaker": "Betclic", "updated_at": source["updated_at"], "games": games}

def main():
    source = json.loads((DATA / "betclic_matched.json").read_text(encoding="utf-8"))
    data = build(source, datetime.now(timezone.utc))
    path = DATA / "betclic_display.json"
    # Retain today's recent pre-match captures after kick-off, not stale upcoming quotes.
    if path.exists():
        previous = json.loads(path.read_text(encoding="utf-8"))
        now = datetime.now(timezone.utc)
        for gid, entry in previous.get("games", {}).items():
            kickoff, capture = dt(entry["kickoff"]), dt(entry["capturedAt"])
            if now - timedelta(hours=24) <= kickoff <= now and capture < kickoff:
                data["games"].setdefault(gid, entry)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False), encoding="utf-8")
    tmp.replace(path)
    print("Display matches:", len(data["games"]))

if __name__ == "__main__":
    main()
