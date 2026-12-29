#!/usr/bin/env python3
"""Compose the recorded frames into a silent MP4 with a browser-style address bar.

Usage: compose-video.py <recording folder> <output.mp4>

Each page's real URL (recorded with its frames) is drawn in the bar. While Pesisir Karya's own
window is open, it is shown on top of the dimmed hub page with its own address bar.
"""
import json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageEnhance, ImageFont

FPS = 10
BAR = 56
src, out = sys.argv[1], sys.argv[2]
meta = json.load(open(f"{src}/frames.json"))
W, H = meta["width"], meta["height"]
frames = meta["frames"]

def font(size, bold=False):
    for p in ("/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf" % ("-Bold" if bold else ""),
              "/usr/share/fonts/dejavu/DejaVuSans%s.ttf" % ("-Bold" if bold else ""),
              "/usr/share/fonts/TTF/DejaVuSans%s.ttf" % ("-Bold" if bold else "")):
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()

F_URL, F_SMALL = font(19), font(15)

def url_bar(width, height, url, tag=None):
    bar = Image.new("RGB", (width, height), (32, 33, 36))
    d = ImageDraw.Draw(bar)
    pill = (height // 2 - 17 + 0, 10, width - 16, height - 10)
    d.rounded_rectangle((16, 10, width - 16, height - 10), radius=(height - 20) // 2, fill=(53, 54, 58))
    x = 34
    if url.startswith("https://"):
        d.rounded_rectangle((x, height // 2 - 2, x + 11, height // 2 + 8), radius=2, fill=(154, 160, 166))
        d.arc((x + 1, height // 2 - 9, x + 10, height // 2 + 1), 180, 360, fill=(154, 160, 166), width=2)
        x += 22
    host, _, rest = url.replace("https://", "").replace("http://", "").partition("/")
    d.text((x, height // 2 - 11), host, font=F_URL, fill=(232, 234, 237))
    hw = d.textlength(host, font=F_URL)
    d.text((x + hw, height // 2 - 11), "/" + rest if rest else "", font=F_URL, fill=(154, 160, 166))
    if tag:
        d.text((width - 16 - d.textlength(tag, font=F_SMALL) - 18, height // 2 - 9), tag, font=F_SMALL, fill=(154, 160, 166))
    return bar

def load(name):
    return Image.open(f"{src}/raw/{name}").convert("RGB")

start, end, skips = meta.get("start", 0), meta.get("end", frames[-1]["t"]), meta.get("skips", [])
SPEED = 6.0  # waiting for the sites is played at 6x, with a badge

def ff_at(t):
    return any(k["from"] <= t < k["to"] for k in skips)

# Source time for each output frame: normal speed, or SPEED x inside a waiting stretch.
times, t = [], start
while t < end:
    times.append(t)
    t += (SPEED if ff_at(t) else 1.0) / FPS
os.makedirs(f"{src}/out", exist_ok=True)
for f in os.listdir(f"{src}/out"):
    os.remove(f"{src}/out/{f}")

def badge(canvas):
    d = ImageDraw.Draw(canvas)
    text = "\u25b6\u25b6  6x  waiting for the sites"
    f = font(20, True)
    w = int(d.textlength(text, font=f)) + 28
    x, y = canvas.width - w - 16, BAR + 14
    d.rounded_rectangle((x, y, x + w, y + 38), radius=19, fill=(0, 0, 0))
    d.text((x + 14, y + 7), text, font=f, fill=(255, 200, 0))

j = 0
for i, t in enumerate(times):
    while j + 1 < len(frames) and frames[j + 1]["t"] <= t:
        j += 1
    rec = frames[j]
    canvas = Image.new("RGB", (W, H + BAR), (13, 21, 38))
    canvas.paste(url_bar(W, BAR, rec["hubUrl"]), (0, 0))
    hub = load(rec["hub"])
    if rec["popup"]:
        hub = ImageEnhance.Brightness(hub).enhance(0.35)
        canvas.paste(hub, (0, BAR))
        pop = load(rec["popup"])
        pw, ph = pop.size
        px, py = (W - pw) // 2, BAR + 14
        pb = url_bar(pw, 44, rec["popupUrl"] or "https://pesisirkaryaumkm.vercel.app/", "its own window")
        canvas.paste(Image.new("RGB", (pw + 8, ph + 44 + 8), (0, 0, 0)), (px - 4, py - 4))
        canvas.paste(pb, (px, py))
        canvas.paste(pop, (px, py + 44))
    else:
        canvas.paste(hub, (0, BAR))
    if ff_at(t):
        badge(canvas)
    canvas.save(f"{src}/out/{i:05d}.png")
n = len(times)

# Cue times in the finished video, for the voice-over.
def video_time(src_t):
    return sum((SPEED if ff_at(x) else 1.0) / FPS for x in times if x < src_t) if False else None
cue_path = f"{src}/cues.json"
if os.path.exists(cue_path):
    cues = json.load(open(cue_path))
    out_cues = []
    for c in cues:
        if c["t"] < start or c["t"] > end:
            continue
        idx = next((k for k, x in enumerate(times) if x >= c["t"]), len(times) - 1)
        out_cues.append({"video_s": round(idx / FPS, 1), "name": c["name"]})
    json.dump(out_cues, open(out.rsplit(".", 1)[0] + ".cues.json", "w"), indent=1)

os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", f"{src}/out/%05d.png",
                "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
                "-movflags", "+faststart", "-an", out], check=True)
print(f"wrote {out}: {n} frames, {n / FPS:.1f} s, {W}x{H + BAR}")
