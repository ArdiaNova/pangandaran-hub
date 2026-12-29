#!/usr/bin/env python3
"""Mix voice-over clips into the silent demo video.

Usage: mix-voice.py <silent.mp4> <voice folder> <output.mp4>

Clips are named by the second they start, for example 000.mp3, 012.mp3, 022.mp3, 040.mp3.
Files whose names end in -title (or contain anything but digits) are ignored. The script warns when
a clip runs into the next one, or when the video would be longer than 1:55.
"""
import os, re, subprocess, sys

video, folder, out = sys.argv[1:4]
LIMIT = 115.0

def duration(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], capture_output=True, text=True, check=True)
    return float(r.stdout.strip())

clips = sorted((int(m.group(1)), f) for f in os.listdir(folder) if (m := re.fullmatch(r"(\d+)\.(mp3|wav|m4a)", f)))
if not clips:
    sys.exit("No clips named like 012.mp3 found.")
vlen = duration(video)
ok = True
for i, (start, f) in enumerate(clips):
    length = duration(os.path.join(folder, f))
    nxt = clips[i + 1][0] if i + 1 < len(clips) else vlen
    flag = ""
    if start + length > nxt + 0.05:
        flag, ok = f"  <-- runs {start + length - nxt:.1f} s into the next part", False
    print(f"  {f}: starts {start:>3} s, {length:5.1f} s long, ends {start + length:6.1f} s{flag}")
end = max(s + duration(os.path.join(folder, f)) for s, f in clips)
print(f"video {vlen:.1f} s, last clip ends {end:.1f} s")
if max(vlen, end) > LIMIT:
    ok = False
    print(f"WARNING: longer than {LIMIT:.0f} s (1:55); Devpost judges stop at 2:00 and the rules say under 2 minutes.")
cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", video]
for _, f in clips:
    cmd += ["-i", os.path.join(folder, f)]
filters = [f"[{i + 1}:a]adelay={s * 1000}|{s * 1000},volume=1.0[a{i}]" for i, (s, _) in enumerate(clips)]
mix = "".join(f"[a{i}]" for i in range(len(clips))) + f"amix=inputs={len(clips)}:normalize=0:duration=longest[aout]"
cmd += ["-filter_complex", ";".join(filters + [mix]), "-map", "0:v", "-map", "[aout]", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-t", str(max(vlen, end) + 0.3), out]
subprocess.run(cmd, check=True)
print(("wrote " if ok else "wrote (with warnings) ") + out)
