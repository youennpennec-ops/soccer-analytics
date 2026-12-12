"""Match prematch Betclic events to PitchAPI fixtures; local output only."""
import json
import re
import unicodedata
from datetime import datetime
from pathlib import Path
from collections import Counter

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"

def norm(s):
    s = unicodedata.normalize("NFKD", str(s).casefold().replace("ı", "i"))
    return " ".join(re.findall(r"[a-z0-9]+", "".join(c for c in s if not unicodedata.combining(c))))

LEAGUES = {
    "fr1": ("FR", ["Ligue 1", "France Ligue 1", "Ligue 1 McDonald’s®"]),
    "fr2": ("FR", ["Ligue 2", "France Ligue 2", "Ligue 2 BKT®"]),
    "en1": ("GB", ["Premier League", "Angleterre Premier League", "Angl. Premier League"]),
    "en2": ("GB", ["Championship", "Angleterre Championship", "Angl. Championship"]),
    "de1": ("DE", ["Bundesliga", "Allemagne Bundesliga"]),
    "de2": ("DE", ["2 Bundesliga", "Bundesliga 2", "Allemagne Bundesliga 2"]),
    "es1": ("ES", ["Liga", "La Liga", "Espagne Liga", "Espagne LaLiga"]),
    "es2": ("ES", ["Liga 2", "Segunda Division", "Espagne Liga 2", "Espagne LaLiga 2"]),
    "it1": ("IT", ["Serie A", "Italie Serie A"]),
    "it2": ("IT", ["Serie B", "Italie Serie B"]),
    "tr1": ("TR", ["Turquie Super Lig", "Super Lig"]),
    "nl1": ("NL", ["Eredivisie", "Pays-Bas Eredivisie"]),
    "pt1": ("PT", ["Primeira Liga", "Portugal Liga Portugal", "Portugal Liga", "Liga Betclic"]),
    "be1": ("BE", ["Pro League", "Belgique Pro League", "Belgique Jupiler Pro League", "Belgique Division 1A"]),
    "at1": ("AT", ["Autriche Bundesliga", "Bundesliga"]),
    "ch1": ("CH", ["Suisse Super League", "Super League"]),
    "gr1": ("GR", ["Grece Super League", "Super League", "Grèce Superleague"]),
    "sc1": ("GB", ["Ecosse Premiership", "Scottish Premiership"]),
    "dk1": ("DK", ["Danemark Superliga", "Superliga"]),
    "cz1": ("CZ", ["Republique Tcheque Chance Liga", "Chance Liga", "Rép. Tchèque Liga"]),
    "hr1": ("HR", ["Croatie HNL", "HNL", "Croatie 1. HNL"]),
    "rs1": ("RS", ["Serbie Super Liga", "Super Liga"]),
    "ucl": ("EU", ["Ligue des Champions", "UEFA Champions League"]),
    "uel": ("EU", ["Ligue Europa", "Europa League", "UEFA Europa League"]),
    "uecl": ("EU", ["Ligue Conference", "Conference League", "UEFA Conference League", "Ligue Conférence"]),
}
ALIASES = {
    "tr1": {
        "bb erzurumspor": "erzurumspor fk"
    },
    "de2": {
        "karlsruhe": "karlsruher sc",
        "hanovre 96": "hannover 96",
        "hertha berlin": "hertha bsc"
    },
    "en2": {
        "stoke": "stoke city",
        "qpr": "queens park rangers"
    },
    "es1": {
        "alaves": "deportivo alaves",
        "barcelone": "barcelona"
    },
    "es2": {
        "ceuta": "ad ceuta fc"
    },
    "fr2": {
        "red star fc": "red star",
        "pau fc": "pau",
        "asse": "saint etienne"
    },
    "it2": {
        "padoue": "padova",
        "pise": "pisa",
        "ac mantova": "mantova"
    },
    "cz1": {
        "sk artis brno": "artis brno",
        "fk pardubice": "pardubice"
    },
    "de1": {
        "cologne": "1 fc koln",
        "stuttgart": "vfb stuttgart",
        "augsbourg": "augsburg",
        "sc paderborn 07": "paderborn"
    },
    "en1": {
        "leeds": "leeds united"
    },
    "be1": {
        "courtrai": "kortrijk",
        "lommel united": "lommel"
    },
    "ucl": {
        "barcelone": "barcelona",
        "paris sg": "paris saint germain",
        "rc lens": "lens",
        "bayern munich": "bayern munchen",
        "sporting portugal": "sporting cp",
        "betis": "real betis",
        "viking fk": "viking"
    },
    "it1": {
        "bologne": "bologna",
        "milan ac": "milan"
    }
}
MARKETS = {"MATCH_RESULT", "DOUBLE_CHANCE", "OVER_UNDER", "HOME_OVER_UNDER",
           "AWAY_OVER_UNDER", "BOTH_TEAMS_TO_SCORE", "SHOTS_OVER_UNDER",
           "HOME_SHOTS_OVER_UNDER", "AWAY_SHOTS_OVER_UNDER",
           "SHOTS_ON_TARGET_OVER_UNDER", "HOME_SHOTS_ON_TARGET_OVER_UNDER",
           "AWAY_SHOTS_ON_TARGET_OVER_UNDER"}

def league(event):
    name = norm(event.get("league", ""))
    country = str(event.get("country", "")).upper()
    if country in ("ENG", "UK", "EN"): country = "GB"
    if country == "ND" and name == norm("Écosse Premiership"): country = "GB"
    codes = [code for code, (c, names) in LEAGUES.items()
             if c == country and name in {norm(n) for n in names}]
    return codes[0] if len(codes) == 1 else None

def team(name, code):
    n = norm(name)
    return ALIASES.get(code, {}).get(n, n)

def dt(s):
    value = datetime.fromisoformat(s.replace("Z", "+00:00"))
    if value.tzinfo is None:
        raise ValueError("Missing timezone")
    return value

def main():
    games = json.loads((DATA / "games.json").read_text(encoding="utf-8"))["games"]
    source = json.loads((DATA / "betclic_odds.json").read_text(encoding="utf-8"))
    index = {}
    for g in games:
        c = g["competition"]
        key = (c, team(g["home"]["name"], c), team(g["away"]["name"], c))
        index.setdefault(key, []).append(g)
    league_inventory = Counter((str(e.get("country", "")), str(e.get("league", ""))) for e in source["events"])
    by_league = {}
    for g in games:
        by_league.setdefault(g["competition"], []).append(g)
    matched, rejected = {}, []
    counts = Counter()
    conflicts = set()
    for e in source["events"]:
        code = league(e)
        reason = None
        candidates = []
        if not code:
            reason = "unknown_league"
        else:
            key = (code, team(e["home"], code), team(e["away"], code))
            candidates = [g for g in index.get(key, [])
                          if abs((dt(g["kickoff"]) - dt(e["startTime"])).total_seconds()) <= 900]
            if len(candidates) != 1:
                reason = "ambiguous" if candidates else "no_match"
        if reason:
            counts[reason] += 1
            rejected.append({"eventId": e["eventId"], "league": e.get("league"),
                             "country": e.get("country"), "home": e["home"], "away": e["away"],
                             "startTime": e["startTime"], "reason": reason})
            if reason == "no_match":
                nearby = [g for g in by_league.get(code, [])
                          if abs((dt(g["kickoff"]) - dt(e["startTime"])).total_seconds()) <= 900]
                rejected[-1]["nearby_fixtures"] = [
                    {"id": g["id"], "home": g["home"]["name"],
                     "away": g["away"]["name"], "kickoff": g["kickoff"]}
                    for g in nearby]
                rejected[-1]["diagnostic"] = "name_difference_or_other_fixture" if nearby else "no_nearby_fixture"
            continue
        g = candidates[0]
        gid = g["id"]
        if gid in matched or gid in conflicts:
            matched.pop(gid, None)
            conflicts.add(gid)
            counts["duplicate_fixture"] += 1
            continue
        if dt(e["capturedAt"]) >= min(dt(g["kickoff"]), dt(e["startTime"])):
            counts["late_capture"] += 1
            continue
        markets = [m for m in e["markets"] if m.get("period") == "FULL_TIME"
                   and m.get("category", m.get("canonicalMarket")) in MARKETS]
        matched[gid] = {"eventId": e["eventId"], "capturedAt": e["capturedAt"],
                        "kickoff": g["kickoff"], "competition": code, "markets": markets}
    coverage = Counter()
    for entry in matched.values():
        for category in {m.get("category", m.get("canonicalMarket")) for m in entry["markets"]}:
            coverage[category] += 1
    report = {"received": len(source["events"]), "matched": len(matched),
              "rejections": dict(counts), "coverage": dict(coverage), "unmatched": rejected,
              "league_inventory": [{"country": k[0], "league": k[1], "events": v} for k, v in league_inventory.most_common()]}
    for name, obj in [("betclic_matched.json", {"updated_at": source["updated_at"], "games": matched}),
                      ("betclic_match_report.json", report)]:
        path = DATA / name
        tmp = path.with_suffix(".tmp")
        tmp.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        tmp.replace(path)
    print(json.dumps({k:v for k,v in report.items() if k != "unmatched"}, ensure_ascii=False))
    for item in rejected:
        if item.get("reason") == "no_match":
            print("MATCH_DIAGNOSTIC", json.dumps(item, ensure_ascii=False))

if __name__ == "__main__":
    main()
