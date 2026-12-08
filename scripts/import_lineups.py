import json, os, time
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError

def schema(value, depth=0):
    if depth >= 6:
        return type(value).__name__
    if isinstance(value, dict):
        return {k: schema(v, depth+1) for k,v in value.items()}
    if isinstance(value, list):
        return {"count":len(value),"first":schema(value[0],depth+1) if value else None}
    return type(value).__name__

def main():
    games=json.loads(Path("data/games.json").read_text())["games"]
    now=datetime.now(timezone.utc)
    selected=[g for g in games if now-timedelta(days=2)<=datetime.fromisoformat(g["kickoff"])<=now+timedelta(days=2)]
    out={}
    for g in selected:
        time.sleep(.15)
        try:
            with urlopen(Request("https://api.pitchapi.dev/v1/matches/"+g["id"]+"/lineups",headers={"X-API-KEY":os.environ["PITCHAPI_KEY"],"Accept":"application/json"}),timeout=45) as r:
                data=json.load(r)
            out[g["id"]]=data
            print(g["id"],"OK", "envelope fields:",sorted(data.keys()) if isinstance(data,dict) else type(data).__name__)
        except HTTPError as e:
            if e.code!=404: raise
            print(g["id"],"lineup unavailable")
    for match_id, envelope in out.items():
        payload=envelope.get("data") if isinstance(envelope,dict) else None
        print("SCHEMA",match_id,json.dumps(schema(payload),ensure_ascii=False))
    Path("data/lineups.local.json").write_text(json.dumps(out,ensure_ascii=False),encoding="utf-8")
    print("Requested:",len(selected),"Responses:",len(out))
if __name__=="__main__": main()
