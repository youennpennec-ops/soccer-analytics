"""Compare exact Betclic shots lines with pre-match team-stat samples."""
import json, math, sys
from zoneinfo import ZoneInfo
from datetime import timedelta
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
    local=now.astimezone(ZoneInfo('Europe/Paris'))
    arg=sys.argv[1] if len(sys.argv)>1 and sys.argv[1] else 'today'
    target=(local.date()+timedelta(days=1)).isoformat() if arg=='tomorrow' else local.date().isoformat() if arg=='today' else datetime.fromisoformat(arg).date().isoformat()
    min_price=float(sys.argv[2]) if len(sys.argv)>2 and sys.argv[2] else 1.30
    max_price=float(sys.argv[3]) if len(sys.argv)>3 and sys.argv[3] else 1.65
    odds=read("betclic_display.json")["games"]
    games=read("games.json")["games"]
    hist={m["id"]:m for m in read("history.json")["games"] if m.get("status")=="finished" and dt(m["kickoff"])<now}
    stats=read("team_stats.json")["matches"]
    past=sorted(hist.values(),key=lambda m:dt(m["kickoff"]),reverse=True)
    records=[]
    fixtures=[]
    for g in games:
        ko=dt(g["kickoff"])
        if g["id"] not in odds or ko<=now or ko.astimezone(ZoneInfo('Europe/Paris')).date().isoformat()!=target: continue
        if not any('SHOTS' in m['canonicalMarket'] for m in odds[g['id']]['markets']): continue
        fixtures.append(g['id'])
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
                if not min_price<=price<=max_price or out not in ("OVER","UNDER"):continue
                def values(rs, side, n):
                    v=[]
                    for row in rs[:n]:
                        a,b=row[key]
                        if cat.startswith("HOME_"):x=a if side=="home" else b
                        elif cat.startswith("AWAY_"):x=b if side=="home" else a
                        else:x=a+b if a is not None and b is not None else None
                        if x is not None:v.append(x)
                    return v
                h,a=samples["home"],samples["away"]
                raw=[values(h[0],"home",10),values(a[0],"away",10),values(h[0],"home",20),values(a[0],"away",20),values(h[1],"home",10),values(a[1],"away",10)]
                vals=[(sum(x>line if out=="OVER" else x<line for x in v),len(v)) for v in raw]
                margins=[[x-line if out=="OVER" else line-x for x in v] for v in raw]
                detail=[{"values":v,"mean":round(sum(v)/len(v),2) if v else None,"near":sum(0<x<=1 for x in ms),"mean_margin":round(sum(ms)/len(ms),2) if ms else None} for v,ms in zip(raw,margins)]
                if min(n for _,n in vals)<5:continue
                rates=[x/n for x,n in vals]
                score=.3*(rates[0]+rates[1])/2+.3*(rates[2]+rates[3])/2+.4*(rates[4]+rates[5])/2
                records.append({"match":g["home"]["name"]+" – "+g["away"]["name"],"id":g["id"],"market":cat,"line":line,"outcome":out,"odds":price,"samples":vals,"signal":round(100*score),"minimum":round(100*min(rates)),"detail":detail})
    records.sort(key=lambda r:(r["minimum"],r["signal"]),reverse=True)
    print("SHOTS ANALYSIS: L10 H/A, L20 H/A, venue L10 H/A; historical frequencies not probabilities.")
    print("SHOT_COUNTS",json.dumps({"target":target,"fixtures":len(fixtures),"eligible":len(records),"min75":sum(r["minimum"]>=75 for r in records),"min70":sum(r["minimum"]>=70 for r in records)}))
    for row in records[:120]:print("SHOT_RESULT",json.dumps(row,ensure_ascii=False))
if __name__=="__main__":main()
