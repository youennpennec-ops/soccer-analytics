import json
from pathlib import Path
from urllib.error import HTTPError
from import_history import get

def main():
    history=json.loads(Path("data/history.json").read_text())
    folder=Path("data/player_stats")
    folder.mkdir(parents=True,exist_ok=True)
    ids={g["id"] for g in history["games"]}
    missing=[]
    cached=0
    for mid in sorted(ids):
        path=folder/(mid+".json")
        if path.exists():
            cached+=1
            continue
        try:
            raw=get("/v1/matches/"+mid+"/players")
        except HTTPError as e:
            if e.code==404:
                missing.append(mid)
                continue
            raise
        data=raw.get("data")
        if not data:
            missing.append(mid)
            continue
        path.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
        cached+=1
        if cached%100==0: print("Cached:",cached,flush=True)
    available=sorted(mid for mid in ids if (folder/(mid+".json")).exists())
    if not available: raise ValueError("No player statistics returned")
    (folder/"index.json").write_text(json.dumps({"season":history["season"],"available":available,"missing":missing}),encoding="utf-8")
    print("Historical matches:",len(ids),"Available:",len(available),"Missing:",len(missing))
    print("Sample match:",available[0])
    print("Sample schema:",(folder/(available[0]+".json")).read_text()[:10000])

if __name__=="__main__": main()
