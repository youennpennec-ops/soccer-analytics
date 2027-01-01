import os
from datetime import datetime,timezone
from youpistats_sync import stat_updates,lineup_updates,budget
now=datetime(2027,1,1,12,tzinfo=timezone.utc)
def match(mid,kickoff,status,score=None):
    return dict(id=mid,kickoff=kickoff,competition="en1",status=status,score=score,home={"id":"H"},away={"id":"A"})
old=match("old","2026-12-01T10:00:00Z","finished","1 - 0")
new=match("new","2027-01-01T10:00:00Z","finished","2 - 0")
history={"season":"2026/2027","games":[old]}
stats={"matches":{"old":{"corners":2}},"missing":[]}
calendar={"games":[old,new,match("future","2027-01-01T12:30:00Z","not_started")]}
calls=[]
def get(path):
    calls.append(path); return {"data":{"corners":3}}
assert stat_updates(calendar,history,stats,0,get,now) is None and not calls
h,t,n=stat_updates(calendar,history,stats,1,get,now)
assert n==1 and len(calls)==1 and len(h["games"])==2 and t["matches"]["old"]==stats["matches"]["old"]
assert stat_updates(calendar,h,t,1,get,now) is None
oldline={"matches":{"old":{"home":{"confirmed":True},"away":{"confirmed":True}}}}
def line(path):
    calls.append(path);return {"data":{"home":{"confirmed":True,"starters":[{"name":"Test","private":"not published"}]},"away":{"confirmed":True,"starters":[{"name":"Test2"}]}}}
result,n=lineup_updates(calendar,oldline,1,line,now)
assert n==1 and "old" in result["matches"] and "private" not in result["matches"]["future"]["home"]["starters"][0]
assert lineup_updates(calendar,result,1,line,now) is None
assert budget("NOT_CONFIGURED",100)==0
print("Incremental statistics and lineup safeguards PASS")
