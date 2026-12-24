#!/usr/bin/env python3
"""Checks src/data/seasons.json and season-picks.json. Run after editing either."""
import datetime as D, json, os

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src", "data")
load = lambda name: json.load(open(os.path.join(DATA, name), encoding="utf-8"))
day = D.date.fromisoformat
cal, picks = load("seasons.json"), load("season-picks.json")["picks"]
types, seasons = cal["types"], cal["seasons"]
ids = [s["id"] for s in seasons]
bad = []

if len(ids) != len(set(ids)): bad.append("two seasons share an id")
for s in seasons:
    if s["type"] not in types: bad.append(f"{s['id']}: unknown type"); continue
    for a, b in [s["event"], s["shown"], *s["lead"]]:
        if day(a) > day(b): bad.append(f"{s['id']}: {a} is after {b}")
    for a, b in s["lead"]:
        if not s["shown"][0] <= a <= b <= s["shown"][1]: bad.append(f"{s['id']}: leads outside the days it is shown")
    if any(g.get("award", {}).get("season_year") for g in types[s["type"]]["groups"]) and "award_year" not in s:
        bad.append(f"{s['id']}: needs award_year")
leads = sorted((a, b, s["id"]) for s in seasons for a, b in s["lead"])
for (_, end, one), (start, _, two) in zip(leads, leads[1:]):
    gap = (day(start) - day(end)).days
    if gap != 1: bad.append(f"{one} and {two}: {'a gap between them' if gap > 1 else 'both lead on the same day'}")
for key, people in picks.items():
    kind = types.get(key) or types.get(next((s["type"] for s in seasons if s["id"] == key), ""))
    if not kind: bad.append(f"lineup {key}: no such season or type"); continue
    groups = {g["key"] for g in kind["groups"]}
    bad += [f"lineup {key}: {p['name']} is in unknown group {p['group']}" for p in people if p["group"] not in groups]

print("\n".join(bad) or f"{len(seasons)} seasons, {leads[0][0]} to {leads[-1][1]}, every day covered once")
raise SystemExit(bool(bad))
