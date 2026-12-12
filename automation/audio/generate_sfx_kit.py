#!/usr/bin/env python3
"""
Generate a crisp, broadcast-grade 48kHz stereo Micro-SFX Kit for Kita Bedah / 3D Explainer Studio:
  - sfx-part-snap.wav      (tactile mechanical click-snap when each 3D part locks in)
  - sfx-pin-pop.wav        (bright wooden/marimba UI pop when numbered callout pin 1/2/3 appears)
  - sfx-cut-whoosh.wav     (snappy short whip-cut air whoosh on every scene hard-cut)
  - sfx-electric-zap.wav   (crisp high-voltage lightning crackle + arc discharge)
  - sfx-cutaway-open.wav   (smooth motorized hydraulic slide-open sound for cutaway hatch)
  - sfx-cutaway-close.wav  (satisfying lock-shut pneumatic latch sound at closing)
  - sfx-thermal-boom.wav   (deep sub-bass impact + thermal shimmer for 200.000A vs Sun comparison)
  - sfx-shield-chime.wav   (clean resonant safe-shield chime for Zero Spark / Resolution)
"""
import math
import os
import random
import struct
import wave

SR = 48000
OUT_DIR = os.environ.get("STUDIO_SFX_DIR", os.path.join(os.getcwd(), "public", "audio", "sfx-kit"))
os.makedirs(OUT_DIR, exist_ok=True)


def save_wav(name: str, samples: list[float]):
    path = os.path.join(OUT_DIR, name)
    peak = max((abs(s) for s in samples), default=1.0)
    scale = 0.88 / max(peak, 1e-6)
    with wave.open(path, "w") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        frames = bytearray()
        for s in samples:
            v = int(max(-1.0, min(1.0, s * scale)) * 32767)
            frames.extend(struct.pack("<hh", v, v))
        wf.writeframes(frames)
    print(f"Created {name} ({len(samples)/SR:.2f}s)")


def gen_part_snap():
    # Crisp 95ms mechanical click + damped metallic resonance
    n = int(SR * 0.11)
    rng = random.Random(101)
    out = []
    for i in range(n):
        t = i / SR
        click = math.sin(2 * math.pi * (1450 - 900 * min(1, t / 0.015)) * t) * math.exp(-t * 140)
        body = math.sin(2 * math.pi * 320 * t) * math.exp(-t * 52) * 0.55
        tick = (rng.uniform(-1, 1)) * math.exp(-t * 280) * 0.45
        out.append(click + body + tick)
    save_wav("sfx-part-snap.wav", out)


def gen_pin_pop():
    # Bright 140ms upward pitch pop (like Kita Bedah numbered pin 1/2/3 appearance)
    n = int(SR * 0.15)
    out = []
    phase = 0.0
    for i in range(n):
        t = i / SR
        freq = 420 + 680 * (1 - math.exp(-t * 36))
        phase += 2 * math.pi * freq / SR
        env = math.sin(min(1.0, t / 0.008) * math.pi * 0.5) * math.exp(-t * 28)
        harm = 0.25 * math.sin(phase * 2.0) * math.exp(-t * 40)
        out.append((math.sin(phase) + harm) * env)
    save_wav("sfx-pin-pop.wav", out)


def gen_cut_whoosh():
    # Snappy 260ms filtered noise whip-whoosh for hard-cuts
    n = int(SR * 0.28)
    rng = random.Random(202)
    lp = 0.0
    out = []
    for i in range(n):
        t = i / SR
        u = t / 0.28
        env = math.sin(u * math.pi) ** 1.6
        cutoff = 0.04 + 0.22 * math.sin(u * math.pi)
        noise = rng.uniform(-1, 1)
        lp = lp + cutoff * (noise - lp)
        swoosh_tone = math.sin(2 * math.pi * (140 + 280 * math.sin(u * math.pi)) * t) * 0.22
        out.append((lp * 1.4 + swoosh_tone) * env)
    save_wav("sfx-cut-whoosh.wav", out)


def gen_electric_zap():
    # Crisp 650ms high-voltage lightning crack + electric arc sizzle
    n = int(SR * 0.65)
    rng = random.Random(303)
    out = []
    hp_prev = 0.0
    for i in range(n):
        t = i / SR
        # Sharp initial thunder crack + rapid arc crackle pulses
        crack = math.sin(2 * math.pi * (120 * math.exp(-t * 8) + 42) * t) * math.exp(-t * 7.5) * 0.85
        raw_n = rng.uniform(-1, 1)
        hp = raw_n - hp_prev * 0.82
        hp_prev = raw_n
        arc_gate = 0.35 + 0.65 * (1.0 if math.sin(2 * math.pi * 62 * t) > -0.2 else 0.15)
        buzz = math.sin(2 * math.pi * 120 * t) * 0.25 + math.sin(2 * math.pi * 240 * t) * 0.18
        sizzle = (hp * 0.85 + buzz) * arc_gate * math.exp(-t * 4.2)
        out.append(crack + sizzle * 0.75)
    save_wav("sfx-electric-zap.wav", out)


def gen_cutaway_open():
    # Smooth 480ms rising servo + pneumatic slide sound
    n = int(SR * 0.48)
    rng = random.Random(404)
    lp = 0.0
    out = []
    phase = 0.0
    for i in range(n):
        t = i / SR
        u = t / 0.48
        freq = 220 + 360 * (u ** 1.3)
        phase += 2 * math.pi * freq / SR
        env = math.sin(u * math.pi) ** 0.85
        lp = lp + 0.09 * (rng.uniform(-1, 1) - lp)
        servo = (math.sin(phase) * 0.35 + math.sin(phase * 2) * 0.14) * env
        air = lp * 0.8 * env
        out.append(servo + air)
    save_wav("sfx-cutaway-open.wav", out)


def gen_cutaway_close():
    # Descending 360ms servo + firm mechanical lock-click at end
    n = int(SR * 0.36)
    rng = random.Random(505)
    lp = 0.0
    out = []
    phase = 0.0
    for i in range(n):
        t = i / SR
        u = t / 0.36
        freq = 460 - 260 * u
        phase += 2 * math.pi * freq / SR
        env = math.sin(min(1.0, u / 0.85) * math.pi) if u < 0.85 else 0.0
        lp = lp + 0.08 * (rng.uniform(-1, 1) - lp)
        lock = 0.0
        if t >= 0.27:
            tl = t - 0.27
            lock = (math.sin(2 * math.pi * 920 * tl) * math.exp(-tl * 110) +
                    math.sin(2 * math.pi * 210 * tl) * math.exp(-tl * 45) * 0.7) * 1.15
        out.append((math.sin(phase) * 0.3 + lp * 0.6) * env + lock)
    save_wav("sfx-cutaway-close.wav", out)


def gen_thermal_boom():
    # Deep 550ms dramatic impact boom + subtle shimmer
    n = int(SR * 0.55)
    out = []
    phase = 0.0
    for i in range(n):
        t = i / SR
        freq = 115 * math.exp(-t * 9.0) + 38
        phase += 2 * math.pi * freq / SR
        sub = math.sin(phase) * math.exp(-t * 5.2)
        shimmer = math.sin(2 * math.pi * 660 * t) * math.exp(-t * 14) * 0.16
        out.append(sub + shimmer)
    save_wav("sfx-thermal-boom.wav", out)


def gen_shield_chime():
    # Clean 620ms crystalline harmonic chord chime
    n = int(SR * 0.62)
    freqs = [523.25, 659.25, 783.99, 1046.5]
    out = []
    for i in range(n):
        t = i / SR
        attack = min(1.0, t / 0.012)
        s = sum(math.sin(2 * math.pi * f * t) * math.exp(-t * (4.2 + idx * 0.9)) for idx, f in enumerate(freqs))
        out.append(s * 0.32 * attack)
    save_wav("sfx-shield-chime.wav", out)


if __name__ == "__main__":
    gen_part_snap()
    gen_pin_pop()
    gen_cut_whoosh()
    gen_electric_zap()
    gen_cutaway_open()
    gen_cutaway_close()
    gen_thermal_boom()
    gen_shield_chime()
