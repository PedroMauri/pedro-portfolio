"""Render lesson lines with Microsoft Edge neural voices. No API key.

French is fr-FR-DeniseNeural (clear metropolitan French, closer to TEF than
Quebec French). Portuguese is pt-BR-FranciscaNeural. Each take is trimmed only
at the outer edges, normalized to about -16 LUFS, and padded so consonants
are not cut off.
"""
import asyncio
import json
import subprocess
import sys
from pathlib import Path

import edge_tts

FILTER = (
    "silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.02,"
    "areverse,"
    "silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.08,"
    "areverse,"
    "loudnorm=I=-16:TP=-1.5:LRA=11:linear=true,"
    "adelay=90|90,"
    "apad=pad_dur=0.14"
)


def normalize(src: Path, dest: Path) -> None:
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(src),
            "-af",
            FILTER,
            "-ar",
            "24000",
            "-ac",
            "1",
            "-c:a",
            "pcm_s16le",
            str(dest),
        ],
        check=True,
    )


async def render_one(job: dict, sem: asyncio.Semaphore) -> None:
    dest = Path(job["wav"])
    if dest.exists() and dest.stat().st_size > 2000:
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    raw = dest.with_suffix(".src.mp3")
    last_error = None
    async with sem:
        for attempt in range(4):
            try:
                await edge_tts.Communicate(job["text"], job["voice"], rate=job["rate"]).save(str(raw))
                if raw.stat().st_size < 800:
                    raise RuntimeError(f"tiny download for {job['text'][:40]!r}")
                normalize(raw, dest)
                raw.unlink(missing_ok=True)
                return
            except Exception as exc:  # network or a bad clip
                last_error = exc
                await asyncio.sleep(1.2 * (attempt + 1))
        raise RuntimeError(f"failed {job['text'][:60]!r}: {last_error}")


async def main() -> None:
    jobs = json.loads(Path(sys.argv[1]).read_text())
    sem = asyncio.Semaphore(5)
    done = 0

    async def wrapped(job: dict) -> None:
        nonlocal done
        await render_one(job, sem)
        done += 1
        if done % 25 == 0 or done == len(jobs):
            print(f"rendered {done}/{len(jobs)}", flush=True)

    await asyncio.gather(*(wrapped(job) for job in jobs))


if __name__ == "__main__":
    asyncio.run(main())
