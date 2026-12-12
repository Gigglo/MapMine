"""Encode the web films and a standalone preview from the Studio master."""
from pathlib import Path
from subprocess import run
from imageio_ffmpeg import get_ffmpeg_exe

root = Path(__file__).resolve().parents[1]
web = root.parent / "website/public"
master = root / "out/MapMine-Studio.mp4"

def encode(start, output, *opts):
    run([get_ffmpeg_exe(), "-loglevel", "error", "-y", "-ss", str(start),
         "-i", str(master), *opts, str(output)], check=True)

for start, name, width, poster in [(0, "launch", 1280, 6), (21, "online", 1024, 34.8)]:
    opts = ["-c:v", "libx264", "-preset", "fast", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
            "-c:a", "aac", "-b:a", "192k"]
    if start:
        encode(start, root/"out/MapMine-Studio-Online.mp4", *opts, "-crf", "16")
    scale = ["-vf", f"scale={width}:-2:flags=lanczos"]
    encode(start, web/f"videos/mapmine-{name}.mp4", *opts, *scale, "-crf", "21")
    encode(poster, web/f"posters/mapmine-{name}.webp", *scale, "-frames:v", "1", "-quality", "90")

