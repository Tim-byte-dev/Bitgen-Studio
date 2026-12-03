"""bitGen Studio 3.161.0 - this PC's date, time and time zone for the LLM (lib/sysClock.js runs it; Tim: "the llm thinks it was
in 2023. can we use python to get the date and time from my pc and give it to the llm"). Prints one JSON line:
  {"ms": epoch milliseconds, "local": "Thursday 3 December 2026, 7:42 pm", "iso": "...+10:00", "offset": minutes east of UTC,
   "tzname": the zone's name as the PC says it (Windows: "E. Australia Standard Time"), "year": 2026}
Standard library only (no venv needed)."""
import datetime
import json
import time

now = datetime.datetime.now().astimezone()
off = int(now.utcoffset().total_seconds() // 60) if now.utcoffset() is not None else 0
hour = now.hour % 12 or 12
local = f"{now.strftime('%A')} {now.day} {now.strftime('%B')} {now.year}, {hour}:{now.minute:02d} {'am' if now.hour < 12 else 'pm'}"
print(json.dumps({"ms": int(time.time() * 1000), "local": local, "iso": now.isoformat(timespec="seconds"), "offset": off,
                  "tzname": now.tzname() or (time.tzname[0] if time.tzname else ""), "year": now.year}))
