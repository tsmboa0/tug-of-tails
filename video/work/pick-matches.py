# Plays 8 real matches on the live server, then ranks them by drama.
import json, time, urllib.request, random, sys
API = "https://tug-api.tellanalytics.xyz"
UA = {"user-agent": "Mozilla/5.0 (Macintosh) tug-of-tails-demo"}
def get(p): return json.load(urllib.request.urlopen(urllib.request.Request(API + p, headers=UA), timeout=20))
def post(p, b):
    r = urllib.request.Request(API + p, data=json.dumps(b).encode(), headers={"content-type": "application/json", **UA})
    return json.load(urllib.request.urlopen(r, timeout=20))
roster = {t["symbol"]: t for t in get("/api/roster")["tokens"]}
want = ["SOL", "BONK", "WIF", "JUP", "PENGU", "TRUMP", "CBBTC", "PUMP", "RENDER", "POPCAT", "FARTCOIN", "RAY", "PYTH", "JTO", "PNUT"]
have = [s for s in want if s in roster]
print("available:", have, file=sys.stderr)
random.seed(int(time.time()))
teams = []
for i in range(8):
    pool = have[:]; random.shuffle(pool)
    teams.append([roster[s]["id"] for s in pool[:5]])
personas = ["degen-dex"] * 5 + ["momo", "steady-stella", "contra-cleo"]
ids = []
for team, persona in zip(teams, personas):
    m = post("/api/match", {"mode": "cpu", "team": team, "name": "Sticky Fingers", "persona": persona})["match"]
    ids.append(m["id"])
print("started", ids, file=sys.stderr)
time.sleep(76)
out = []
for mid in ids:
    for _ in range(10):
        try:
            v = get(f"/api/match/{mid}")["match"]
            if v["phase"] in ("done", "void"): break
        except Exception: pass
        time.sleep(3)
    if v["phase"] != "done": continue
    log = get(f"/api/match/{mid}/log")["log"]
    # replay the pull to measure swings
    z = {}; base = log["baseline"]; sig = log["sigma1m"]; A, B = log["teams"]["A"], log["teams"]["B"]
    D = []; leads = 0; prev = 0
    for t in log["ticks"]:
        p = t["p"]; z[t["id"]] = max(-2.5, min(2.5, (p / base[t["id"]] - 1) / max(sig[t["id"]], 0.0007)))
        d = sum(z.get(i, 0) for i in A) - sum(z.get(i, 0) for i in B)
        s = 0 if abs(d) < 0.4 else (1 if d > 0 else -1)
        if s and prev and s != prev: leads += 1
        if s: prev = s
        D.append(d)
    r = v["result"]
    score = leads * 2 + max(abs(x) for x in D) + (4 if r["reason"] == "ko" else 0) + (3 if r["winner"] == "A" else 0)
    out.append({"id": mid, "winner": r["winner"], "reason": r["reason"], "secs": round(r["durationMs"] / 1000), "leadChanges": leads, "maxGap": round(max(abs(x) for x in D), 1), "final": round(r["D"], 1), "ticks": len(log["ticks"]), "vs": v["teams"]["B"]["name"], "A": [v["tokens"][i]["symbol"] for i in A], "B": [v["tokens"][i]["symbol"] for i in B], "score": round(score, 1)})
out.sort(key=lambda x: -x["score"])
json.dump(out, open("matches.json", "w"), indent=1)
for o in out: print(json.dumps(o))
