#!/usr/bin/env python3
"""
100% Free Native Indonesian Neural TTS with EXACT millisecond WordBoundary timestamps.
Uses Microsoft Edge Neural TTS (id-ID-ArdiNeural) via Python edge_tts async API.
"""
import asyncio
import json
import sys
import edge_tts


async def synth(script_path: str, out_mp3: str, out_words_json: str, voice: str, rate: str, pitch: str):
    with open(script_path, "r", encoding="utf-8") as f:
        full_text = f.read().strip()

    beats = [b.strip() for b in full_text.split("\n") if b.strip()]
    joined = " ".join(beats)

    comm = edge_tts.Communicate(
        joined,
        voice=voice,
        rate=rate,
        pitch=pitch,
        boundary="WordBoundary",
    )

    words = []
    with open(out_mp3, "wb") as audio_file:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                audio_file.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start_sec = chunk["offset"] / 10_000_000.0
                dur_sec = max(0.05, chunk["duration"] / 10_000_000.0)
                w_text = chunk["text"].strip()
                if w_text:
                    words.append({
                        "word": w_text,
                        "startSec": round(start_sec, 4),
                        "endSec": round(start_sec + dur_sec, 4),
                    })

    # Re-attach original punctuation & exact beatIndex from source beats so subtitles keep commas/periods/questions
    src_tokens = []
    for bi, beat in enumerate(beats):
        for tok in beat.split():
            src_tokens.append((tok, bi))

    aligned = []
    if len(words) > 0:
        # Align token-by-token proportionally so punctuation & exact beat boundaries stay 100% intact
        ratio = len(words) / max(1, len(src_tokens))
        for i, (tok, bi) in enumerate(src_tokens):
            w_idx = min(len(words) - 1, int(round(i * ratio)))
            # Prefer exact normalized text match within +/-3 window
            norm_tok = "".join(ch.lower() for ch in tok if ch.isalnum())
            best_idx = w_idx
            for delta in (0, -1, 1, -2, 2, -3, 3):
                cand = w_idx + delta
                if 0 <= cand < len(words):
                    norm_w = "".join(ch.lower() for ch in words[cand]["word"] if ch.isalnum())
                    if norm_w and norm_w == norm_tok:
                        best_idx = cand
                        break
            aligned.append({
                "word": tok,
                "startSec": words[best_idx]["startSec"],
                "endSec": words[best_idx]["endSec"],
                "beatIndex": bi,
            })

        # Ensure monotonic non-decreasing timestamps
        for i in range(1, len(aligned)):
            if aligned[i]["startSec"] < aligned[i - 1]["startSec"]:
                aligned[i]["startSec"] = aligned[i - 1]["endSec"]
            if aligned[i]["endSec"] <= aligned[i]["startSec"]:
                aligned[i]["endSec"] = round(aligned[i]["startSec"] + 0.08, 4)

    with open(out_words_json, "w", encoding="utf-8") as jf:
        json.dump(aligned, jf, ensure_ascii=False, indent=2)
    print(f"Edge Neural TTS ({voice}) OK: {len(words)} raw WordBoundaries -> {len(aligned)} aligned words.")


if __name__ == "__main__":
    script_p, mp3_p, json_p = sys.argv[1], sys.argv[2], sys.argv[3]
    voice = sys.argv[4] if len(sys.argv) > 4 else "id-ID-ArdiNeural"
    rate = sys.argv[5] if len(sys.argv) > 5 else "+11%"
    pitch = sys.argv[6] if len(sys.argv) > 6 else "+2Hz"
    asyncio.run(synth(script_p, mp3_p, json_p, voice, rate, pitch))
