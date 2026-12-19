"""Compare exact Betclic shots lines with pre-match team-stat samples."""
import json, math
from datetime import datetime, timezone
from pathlib import Path
DATA=Path("data")
def read(name): return json.loads((DATA/name).read_text())
def dt(s): return datetime.fromisoformat(s.replace("Z","+00:00"))
def num(x):
    try:
        n=float(x)
        return n if math.isfinite(n) else None
    except (TypeError, ValueError): return None
def main():
    now=datetime.now(timezone.utc)
    odds=read("betclic_display.json")["games"]
    games=read("games.json")["games"]
    hist={m["id"]:m for m in read("history.json")["games"] if m.get("status")=="finished" and dt(m["kickoff"])<now}
    stats=read("team_stats.json")["matches"]
    past=sorted(hist.values(),key=lambda m:dt(m["kickoff"]),reverse=True)
    records=[]
    for g in games:
        ko=dt(g["kickoff"])
        if g["id"] not in odds or ko<=now or ko.date()!=now.date(): continue
        def rows(side, venue=None):
            tid=g[side]["id"]
            sample=[]
            for m in past:
                if tid not in (m["home"]["id"], m["away"]["id"]):continue
                own="home" if m["home"]["id"]==tid else "away"
                if venue and venue!=own:continue
                other="away" if own=="home" else "home"
                d=stats.get(m["id"],{})
                items={i["key"]:i for p in d.get("periods",[]) if p.get("period")=="All" for grp in p.get("groups",[]) for i in grp.get("items",[]) if "key" in i}
                if d.get(own+"_team",{}).get("id")!=tid:items={}
                sample.append({k:(num(items.get(k,{}).get(own)),num(items.get(k,{}).get(other))) for k in ("total_shots","ShotsOnTarget")})
                if len(sample)>=20:break
            return sample
        samples={s:(rows(s),rows(s,s)) for s in ("home","away")}
        for m in odds[g["id"]]["markets"]:
            cat=m["canonicalMarket"]
            if "SHOTS" not in cat:continue
            key="ShotsOnTarget" if "ON_TARGET" in cat else "total_shots"
            for sel in m["selections"]:
                price=sel["odds"]; line=sel["line"]; out=sel["canonicalOutcome"]
                if not 1.3<=price<=1.65 or out not in ("OVER","UNDER"):continue
                def rate(rs, side, n):
                    v=[]
                    for row in rs[:n]:
                        a,b=row[key]
                        if cat.startswith("HOME_"):x=a if side=="home" else b
                        elif cat.startswith("AWAY_"):x=b if side=="home" else a
                        else:x=a+b if a is not None and b is not None else None
                        if x is not None:v.append(x)
                    return (sum(x>line if out=="OVER" else x<line for x in v),len(v))
                h,a=samples["home"],samples["away"]
                vals=[rate(h[0],"home",10),rate(a[0],"away",10),rate(h[0],"home",20),rate(a[0],"away",20),rate(h[1],"home",10),rate(a[1],"away",10)]
                if min(n for _,n in vals)<5:continue
                rates=[x/n for x,n in vals]
                score=.3*(rates[0]+rates[1])/2+.3*(rates[2]+rates[3])/2+.4*(rates[4]+rates[5])/2
                records.append({"match":g["home"]["name"]+" – "+g["away"]["name"],"id":g["id"],"market":cat,"line":line,"outcome":out,"odds":price,"samples":vals,"signal":round(100*score),"minimum":round(100*min(rates))})
    records.sort(key=lambda r:(r["minimum"],r["signal"]),reverse=True)
    print("SHOTS ANALYSIS: L10 H/A, L20 H/A, venue L10 H/A; historical frequencies not probabilities.")
    for row in records[:35]:print("SHOT_RESULT",json.dumps(row,ensure_ascii=False))
if __name__=="__main__":main()
