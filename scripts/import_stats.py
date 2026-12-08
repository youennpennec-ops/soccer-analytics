import json, time
from pathlib import Path
from urllib.error import HTTPError
from import_history import get

def main():
    history=json.loads(Path("data/history.json").read_text())
    path=Path("data/team_stats.json")
    old=json.loads(path.read_text()) if path.exists() else {}
    ids={g["id"] for g in history["games"]}
    matches={k:v for k,v in old.get("matches",{}).items() if k in ids}
    missing=[]
    for mid in sorted(ids):
        if mid in matches: continue
        try:
            raw=get("/v1/matches/"+mid+"/stats")
        except HTTPError as e:
            if e.code==404:
                missing.append(mid)
                continue
            raise
        data=raw.get("data")
        if not data:
            missing.append(mid)
            continue
        matches[mid]=data
        if len(matches)%100==0: print("Cached:",len(matches),flush=True)
    if not matches: raise ValueError("No statistics returned")
    path.write_text(json.dumps({"season":history["season"],"matches":matches,"missing":missing},ensure_ascii=False,separators=(",",":")),encoding="utf-8")
    print("Historical matches:",len(ids),"Statistics cached:",len(matches),"Unavailable:",len(missing))
    first=next(iter(matches.values()))
    print("Sample schema:",json.dumps(first,ensure_ascii=False)[:12000])

if __name__=="__main__": main()
