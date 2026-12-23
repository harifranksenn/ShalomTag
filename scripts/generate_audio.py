import asyncio
import json
import os
from pathlib import Path
import edge_tts

ROOT = Path(__file__).resolve().parent.parent
PHRASES_PATH = ROOT / "shared" / "phrases.json"
AUDIO_DIR = ROOT / "public" / "audio"

VOICES = {
    "female": "he-IL-HilaNeural",
    "male": "he-IL-AvriNeural",
}


async def generate_one(semaphore: asyncio.Semaphore, text: str, voice_name: str, out_path: Path):
    if out_path.exists() and out_path.stat().st_size > 1000:
        return "cached"
    async with semaphore:
        out_path.parent.mkdir(parents=True, exist_ok=True)
        for attempt in range(3):
            try:
                comm = edge_tts.Communicate(text, voice_name, rate="-5%")
                await comm.save(str(out_path))
                if out_path.exists() and out_path.stat().st_size > 1000:
                    return "generated"
            except Exception as exc:
                if attempt == 2:
                    raise RuntimeError(f"Failed to generate {out_path.name} ({voice_name}): {exc}") from exc
                await asyncio.sleep(1.5 * (attempt + 1))
    return "failed"


async def main():
    phrases = json.loads(PHRASES_PATH.read_text(encoding="utf-8"))
    semaphore = asyncio.Semaphore(5)
    tasks = []
    meta = []

    for phrase in phrases:
        pid = phrase["id"]
        for gender, voice_name in VOICES.items():
            if gender == "female":
                text = phrase.get("ttsHebrewFemale") or phrase["ttsHebrew"]
            else:
                text = phrase.get("ttsHebrewMale") or phrase["ttsHebrew"]
            out_path = AUDIO_DIR / gender / f"{pid}.mp3"
            tasks.append(generate_one(semaphore, text, voice_name, out_path))
            meta.append((pid, gender, out_path))

    results = await asyncio.gather(*tasks)
    generated = sum(1 for r in results if r == "generated")
    cached = sum(1 for r in results if r == "cached")
    total_bytes = sum(p.stat().st_size for _, _, p in meta if p.exists())
    print(f"Audio ready: {generated} generated, {cached} cached, {len(meta)} total ({total_bytes / 1024:.1f} KB)")

    missing = [str(p) for _, _, p in meta if not p.exists() or p.stat().st_size <= 1000]
    if missing:
        raise SystemExit(f"Missing or empty audio files: {missing}")


if __name__ == "__main__":
    asyncio.run(main())
