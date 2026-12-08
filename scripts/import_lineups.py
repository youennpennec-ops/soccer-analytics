import json, os, time
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError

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
    Path("data/lineups.local.json").write_text(json.dumps(out,ensure_ascii=False),encoding="utf-8")
    print("Requested:",len(selected),"Responses:",len(out))
if __name__=="__main__": main()
