#!/usr/bin/env python3
"""Compose the recorded frames into a silent MP4 with a browser-style address bar.

Usage: compose-video.py <recording folder> <output.mp4> [timeline.json]

Each page's real URL (recorded with its frames) is drawn in the bar. While Pesisir Karya's own
window is open, it is shown on top of the dimmed hub page with its own address bar. Waiting for
the sites is played at 6x with a badge.

timeline.json maps a cue name to the second it should start in the finished video, so each scene
lands where the voice-over for it starts. Between two cues the picture is sped up or slowed down
evenly. The factors are printed; keep them between 0.8 and 1.4.
"""
import json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageEnhance, ImageFont

FPS = 10
BAR = 56
SPEED = 6.0
src, out = sys.argv[1], sys.argv[2]
timeline = json.load(open(sys.argv[3])) if len(sys.argv) > 3 else None
meta = json.load(open(f"{src}/frames.json"))
W, H = meta["width"], meta["height"]
frames = meta["frames"]
start, end, skips = meta.get("start", 0), meta.get("end", frames[-1]["t"]), meta.get("skips", [])


def font(size, bold=False):
    for base in ("/usr/share/fonts/truetype/dejavu", "/usr/share/fonts/dejavu", "/usr/share/fonts/TTF"):
        p = f"{base}/DejaVuSans{'-Bold' if bold else ''}.ttf"
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


F_URL, F_SMALL = font(19), font(15)


def url_bar(width, height, url, tag=None):
    bar = Image.new("RGB", (width, height), (32, 33, 36))
    d = ImageDraw.Draw(bar)
    d.rounded_rectangle((16, 10, width - 16, height - 10), radius=(height - 20) // 2, fill=(53, 54, 58))
    x = 34
    if url.startswith("https://"):
        d.rounded_rectangle((x, height // 2 - 2, x + 11, height // 2 + 8), radius=2, fill=(154, 160, 166))
        d.arc((x + 1, height // 2 - 9, x + 10, height // 2 + 1), 180, 360, fill=(154, 160, 166), width=2)
        x += 22
    host, _, rest = url.replace("https://", "").replace("http://", "").partition("/")
    d.text((x, height // 2 - 11), host, font=F_URL, fill=(232, 234, 237))
    d.text((x + d.textlength(host, font=F_URL), height // 2 - 11), "/" + rest if rest else "", font=F_URL, fill=(154, 160, 166))
    if tag:
        d.text((width - 16 - d.textlength(tag, font=F_SMALL) - 18, height // 2 - 9), tag, font=F_SMALL, fill=(154, 160, 166))
    return bar


def load(name):
    return Image.open(f"{src}/raw/{name}").convert("RGB")


def ff_at(t):
    return any(k["from"] <= t < k["to"] for k in skips)


# Source time for each natural-speed frame: normal speed, or SPEED x inside a waiting stretch.
times, t = [], start
while t < end:
    times.append(t)
    t += (SPEED if ff_at(t) else 1.0) / FPS
n = len(times)

# Natural video time of each cue.
cues = []
if os.path.exists(f"{src}/cues.json"):
    for c in json.load(open(f"{src}/cues.json")):
        if start <= c["t"] <= end:
            idx = next((k for k, x in enumerate(times) if x >= c["t"]), n - 1)
            cues.append({"name": c["name"], "natural": idx / FPS})
natural_end = n / FPS

# Piecewise-linear map from finished-video time to natural time.
if timeline:
    pts = [(0.0, 0.0)]
    for c in cues:
        if c["name"] != "end" and c["name"] in timeline and timeline[c["name"]] > pts[-1][0] and c["natural"] > pts[-1][1]:
            pts.append((float(timeline[c["name"]]), c["natural"]))
    pts.append((float(timeline["end"]), natural_end))
    for (a, an), (b, bn) in zip(pts, pts[1:]):
        print(f"  {a:6.1f}s -> {b:6.1f}s  speed x{(bn - an) / (b - a):.2f}")
    total = pts[-1][0]
else:
    pts, total = [(0.0, 0.0), (natural_end, natural_end)], natural_end


def natural_at(T):
    for (a, an), (b, bn) in zip(pts, pts[1:]):
        if T <= b:
            return an + (bn - an) * ((T - a) / (b - a) if b > a else 0)
    return natural_end


def badge(canvas):
    d = ImageDraw.Draw(canvas)
    text = "\u25b6\u25b6  6x  waiting for the sites"
    f = font(20, True)
    w = int(d.textlength(text, font=f)) + 28
    x, y = canvas.width - w - 16, BAR + 14
    d.rounded_rectangle((x, y, x + w, y + 38), radius=19, fill=(0, 0, 0))
    d.text((x + 14, y + 7), text, font=f, fill=(255, 200, 0))


def render(idx):
    j = max(0, min(len(frames) - 1, next((k for k in range(len(frames)) if frames[k]["t"] > times[idx]), len(frames)) - 1))
    rec = frames[j]
    canvas = Image.new("RGB", (W, H + BAR), (13, 21, 38))
    canvas.paste(url_bar(W, BAR, rec["hubUrl"]), (0, 0))
    hub = load(rec["hub"])
    if rec["popup"]:
        canvas.paste(ImageEnhance.Brightness(hub).enhance(0.35), (0, BAR))
        pop = load(rec["popup"])
        pw, ph = pop.size
        px, py = (W - pw) // 2, BAR + 14
        canvas.paste(Image.new("RGB", (pw + 8, ph + 44 + 8), (0, 0, 0)), (px - 4, py - 4))
        canvas.paste(url_bar(pw, 44, rec["popupUrl"] or "https://pesisirkaryaumkm.vercel.app/", "its own window"), (px, py))
        canvas.paste(pop, (px, py + 44))
    else:
        canvas.paste(hub, (0, BAR))
    if ff_at(times[idx]):
        badge(canvas)
    return canvas


os.makedirs(f"{src}/out", exist_ok=True)
for f in os.listdir(f"{src}/out"):
    os.remove(f"{src}/out/{f}")
cache = {}
count = int(total * FPS)
for k in range(count):
    idx = min(n - 1, int(natural_at(k / FPS) * FPS))
    if idx not in cache:
        cache[idx] = f"{src}/out/src{idx:05d}.png"
        render(idx).save(cache[idx])
    os.link(cache[idx], f"{src}/out/{k:05d}.png")

os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", f"{src}/out/%05d.png",
                "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
                "-movflags", "+faststart", "-an", out], check=True)

# Cue times in the finished video, for the voice-over.
out_cues = []
for c in cues:
    T = next((a for (a, an) in pts if abs(an - c["natural"]) < 1e-6), None)
    if T is None:
        T = next((k / FPS for k in range(count) if natural_at(k / FPS) >= c["natural"]), 0.0)
    out_cues.append({"video_s": round(T, 1), "name": c["name"]})
json.dump(out_cues, open(out.rsplit(".", 1)[0] + ".cues.json", "w"), indent=1)
print(f"wrote {out}: {count} frames, {count / FPS:.1f} s, {W}x{H + BAR}")
