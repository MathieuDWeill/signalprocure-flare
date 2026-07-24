#!/usr/bin/env python3
from __future__ import annotations

import asyncio
import hashlib
import json
import math
import os
import shutil
import subprocess
import textwrap
from dataclasses import dataclass
from pathlib import Path

import edge_tts
from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "artifacts" / "video"
TMP = OUT / "_tmp"
EVIDENCE_PATH = ROOT / "artifacts" / "coston2_fcc_final_evidence.json"
W, H = 1920, 1080
FPS = 30
VOICE = "en-US-GuyNeural"

BG = (246, 248, 244)
INK = (24, 28, 27)
MUTED = (96, 104, 100)
CARD = (255, 254, 248)
TEAL = (23, 118, 112)
BLUE = (50, 94, 168)
GOLD = (205, 155, 52)
GREEN = (68, 143, 88)
RED = (171, 70, 74)
PURPLE = (116, 84, 155)
LINE = (35, 42, 39)


@dataclass(frozen=True)
class Scene:
    slug: str
    title: str
    narration: str


SCENES = [
    Scene(
        "01_hook",
        "PRIVATE INPUTS. VERIFIABLE DECISIONS. INTEROPERABLE SETTLEMENT.",
        "Supplier bids contain sensitive pricing and commercial terms. Putting them on a public blockchain is not an option.",
    ),
    Scene(
        "02_problem",
        "The Procurement Dilemma",
        "But keeping the entire decision inside a traditional software platform means trusting the platform. SignalProcure uses Flare to combine confidentiality with verifiability.",
    ),
    Scene(
        "03_private_bids",
        "Private Supplier Competition",
        "Supplier bids are evaluated through Flare Confidential Compute. Losing bids and their commercial terms do not need to be published on-chain.",
    ),
    Scene(
        "04_fcc",
        "Official Flare FCC simulated-TEE mode on real Coston2.",
        "For this hackathon deployment, SignalProcure uses the official Flare FCC simulated-TEE workflow connected to the real Coston2 network.",
    ),
    Scene(
        "05_verification",
        "Signed FCC ActionResult, Verified On-Chain",
        "The resulting ActionResult is signed by the registered FCC TEE identity and verified by the SignalProcure escrow contract on-chain.",
    ),
    Scene(
        "06_settlement",
        "Winning Supplier Settled in FTestXRP",
        "Once the decision is verified, the winning supplier is settled in FTestXRP. This transaction happened on Coston2.",
    ),
    Scene(
        "07_proof",
        "Judge Evidence",
        "The judge can independently verify the contract, FCC relay, settlement transaction, and final Settled state.",
    ),
    Scene(
        "08_end",
        "SIGNALPROCURE",
        "SignalProcure. Private inputs, verifiable decisions, and interoperable settlement. Built on Flare.",
    ),
]


def run(cmd: list[str]) -> None:
    subprocess.run(cmd, cwd=ROOT, check=True)


def capture(cmd: list[str]) -> str:
    return subprocess.check_output(cmd, cwd=ROOT, text=True).strip()


def ffprobe_duration(path: Path) -> float:
    raw = capture([
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(path),
    ])
    return float(raw)


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def short(value: str, left: int = 8, right: int = 6) -> str:
    if not value:
        return ""
    return f"{value[: left + 2]}...{value[-right:]}" if value.startswith("0x") else value


def load_font(size: int, bold: bool = False, mono: bool = False) -> ImageFont.FreeTypeFont:
    if mono:
        candidates = ["/System/Library/Fonts/SFNSMono.ttf", "/System/Library/Fonts/Supplemental/Arial.ttf"]
    elif bold:
        candidates = ["/System/Library/Fonts/Supplemental/Arial Bold.ttf", "/System/Library/Fonts/SFNS.ttf"]
    else:
        candidates = ["/System/Library/Fonts/SFNS.ttf", "/System/Library/Fonts/Supplemental/Arial.ttf"]
    for candidate in candidates:
        if Path(candidate).exists():
            return ImageFont.truetype(candidate, size)
    return ImageFont.load_default()


FONT_HERO = load_font(78, True)
FONT_HERO_TIGHT = load_font(64, True)
FONT_H1 = load_font(58, True)
FONT_H2 = load_font(40, True)
FONT_BODY = load_font(30)
FONT_SMALL = load_font(24)
FONT_TINY = load_font(20)
FONT_MONO = load_font(22, mono=True)
FONT_MONO_BIG = load_font(28, mono=True)


def gradient_bg() -> Image.Image:
    img = Image.new("RGB", (W, H), BG)
    px = img.load()
    for y in range(H):
        for x in range(W):
            a = x / W
            b = y / H
            r = int(246 - 18 * b + 8 * a)
            g = int(248 - 20 * b + 5 * math.sin(a * math.pi))
            bl = int(244 - 15 * b + 18 * a)
            px[x, y] = (r, g, bl)
    return img


def draw_round(draw: ImageDraw.ImageDraw, box, radius=20, fill=CARD, outline=LINE, width=2):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def draw_text(draw: ImageDraw.ImageDraw, xy, text, font, fill=INK, max_width=None, line_spacing=8, anchor=None):
    if max_width is None:
        draw.text(xy, text, font=font, fill=fill, anchor=anchor)
        return
    words = text.split()
    lines: list[str] = []
    line = ""
    for word in words:
        test = f"{line} {word}".strip()
        if draw.textbbox((0, 0), test, font=font)[2] <= max_width or not line:
            line = test
        else:
            lines.append(line)
            line = word
    if line:
        lines.append(line)
    x, y = xy
    for item in lines:
        draw.text((x, y), item, font=font, fill=fill)
        y += font.size + line_spacing


def pill(draw, x, y, text, fill, text_fill=(255, 255, 255), font=FONT_SMALL):
    pad_x, pad_y = 16, 8
    box = draw.textbbox((0, 0), text, font=font)
    w, h = box[2] - box[0] + pad_x * 2, box[3] - box[1] + pad_y * 2
    draw.rounded_rectangle((x, y, x + w, y + h), radius=h // 2, fill=fill)
    draw.text((x + pad_x, y + pad_y - 2), text, font=font, fill=text_fill)
    return x + w


def arrow(draw, start, end, fill=LINE, width=5):
    draw.line((start, end), fill=fill, width=width)
    x1, y1 = start
    x2, y2 = end
    ang = math.atan2(y2 - y1, x2 - x1)
    for off in (math.pi * 0.82, -math.pi * 0.82):
        x = x2 + 18 * math.cos(ang + off)
        y = y2 + 18 * math.sin(ang + off)
        draw.line(((x2, y2), (x, y)), fill=fill, width=width)


def scene_shell(title: str, kicker="SIGNALPROCURE") -> tuple[Image.Image, ImageDraw.ImageDraw]:
    img = gradient_bg()
    draw = ImageDraw.Draw(img)
    pill(draw, 80, 66, kicker, TEAL, font=FONT_TINY)
    draw_text(draw, (80, 120), title, FONT_H1, max_width=1500)
    draw.line((80, 210, 1840, 210), fill=(212, 219, 212), width=2)
    return img, draw


def add_caption(img: Image.Image, text: str) -> Image.Image:
    draw = ImageDraw.Draw(img, "RGBA")
    caption_font = load_font(29)
    lines = textwrap.wrap(text, width=92)
    line_height = caption_font.size + 9
    box_h = 44 + line_height * len(lines)
    y0 = H - box_h - 28
    draw.rounded_rectangle((170, y0, W - 170, H - 32), radius=22, fill=(18, 24, 23, 218))
    y = y0 + 24
    for line in lines:
        bbox = draw.textbbox((0, 0), line, font=caption_font)
        x = (W - (bbox[2] - bbox[0])) // 2
        draw.text((x, y), line, font=caption_font, fill=(255, 255, 255, 255))
        y += line_height
    return img


def render_scene(scene: Scene, ev: dict, index: int) -> Image.Image:
    if scene.slug == "01_hook":
        img = gradient_bg()
        draw = ImageDraw.Draw(img)
        draw_text(draw, (100, 90), "SIGNALPROCURE", FONT_H1, fill=TEAL)
        draw_text(draw, (100, 230), "PRIVATE INPUTS.", FONT_HERO, fill=INK)
        draw_text(draw, (100, 340), "VERIFIABLE DECISIONS.", FONT_HERO, fill=BLUE)
        draw_text(draw, (100, 450), "INTEROPERABLE", FONT_HERO_TIGHT, fill=GOLD)
        draw_text(draw, (100, 535), "SETTLEMENT.", FONT_HERO_TIGHT, fill=GOLD)
        draw_round(draw, (1070, 210, 1780, 760), 28)
        draw_text(draw, (1120, 260), "Real Coston2 Proof", FONT_H2)
        facts = [
            ("Network", ev["chain_id"]),
            ("Purchase", ev["purchase_id"]),
            ("FCC", "verified"),
            ("Final state", ev["final_state"]),
        ]
        y = 340
        for k, v in facts:
            draw_text(draw, (1120, y), k, FONT_SMALL, fill=MUTED)
            draw_text(draw, (1390, y - 4), str(v), FONT_H2, fill=GREEN if v in {"Settled", "verified"} else INK)
            y += 86
        return add_caption(img, scene.narration)

    if scene.slug == "02_problem":
        img, draw = scene_shell("Confidentiality and Accountability Usually Conflict")
        cols = [(120, 310, 570, 745), (735, 310, 1185, 745), (1350, 310, 1800, 745)]
        labels = [
            ("Public blockchain", "Verifiable, but exposes bids.", RED),
            ("Traditional SaaS", "Private, but trusted.", PURPLE),
            ("SignalProcure", "Private evaluation and on-chain proof.", TEAL),
        ]
        for box, (head, body, color) in zip(cols, labels):
            draw_round(draw, box, 24)
            pill(draw, box[0] + 38, box[1] + 38, head.upper(), color, font=FONT_TINY)
            draw_text(draw, (box[0] + 38, box[1] + 130), body, FONT_H2, max_width=360)
        draw_text(draw, (230, 840), "Procurement requires confidentiality and accountability at the same time.", FONT_H2, fill=INK)
        return add_caption(img, scene.narration)

    if scene.slug == "03_private_bids":
        img, draw = scene_shell("Three Suppliers Enter a Private Competition")
        suppliers = [
            ("Atlas Components", "PRIVATE", "price, quality, lead time redacted"),
            ("Nova Industrial", "PRIVATE", "commercial terms stay off-chain"),
            ("Helios Supply", "PRIVATE", "winner can be revealed later"),
        ]
        xs = [130, 700, 1270]
        for x, (name, tag, line) in zip(xs, suppliers):
            draw_round(draw, (x, 310, x + 500, 710), 26)
            pill(draw, x + 36, 350, tag, BLUE, font=FONT_TINY)
            draw_text(draw, (x + 36, 430), name, FONT_H2)
            for i in range(4):
                draw.rounded_rectangle((x + 36, 520 + i * 42, x + 430 - i * 18, 540 + i * 42), 10, fill=(221, 228, 225))
            draw_text(draw, (x + 36, 650), line, FONT_SMALL, fill=MUTED, max_width=400)
        draw_text(draw, (250, 830), "On-chain state contains commitments, not losing bids or raw commercial terms.", FONT_H2, fill=TEAL)
        return add_caption(img, scene.narration)

    if scene.slug == "04_fcc":
        img, draw = scene_shell("Flare Confidential Compute")
        nodes = [
            ((130, 405, 470, 620), "Private bids", BLUE),
            ((790, 350, 1130, 675), "FCC Extension / TEE", TEAL),
            ((1450, 405, 1790, 620), "Signed ActionResult", GOLD),
        ]
        for box, text, color in nodes:
            draw_round(draw, box, 30)
            pill(draw, box[0] + 34, box[1] + 34, "OFFICIAL FLARE FCC" if "FCC" in text else "MINIMAL OUTPUT", color, font=FONT_TINY)
            draw_text(draw, (box[0] + 34, box[1] + 115), text, FONT_H2, max_width=270)
        arrow(draw, (500, 512), (760, 512), TEAL, 7)
        arrow(draw, (1160, 512), (1420, 512), TEAL, 7)
        draw_text(draw, (350, 780), "OFFICIAL FLARE FCC  |  SIMULATED TEE  |  REAL COSTON2", FONT_H2, fill=INK)
        draw_text(draw, (500, 850), "Official Flare FCC simulated-TEE mode on real Coston2.", FONT_BODY, fill=MUTED)
        return add_caption(img, scene.narration)

    if scene.slug == "05_verification":
        img, draw = scene_shell("Real Purchase 1 Evidence")
        cards = [
            ("Extension ID", short(ev["extension_id"], 10, 8), BLUE),
            ("TEE signer", short(ev["tee_signer"], 8, 6), TEAL),
            ("Purchase", ev["purchase_id"], GOLD),
            ("FCC relay tx", short(ev["txs"]["relay_fcc_decision"], 8, 8), GREEN),
        ]
        for i, (k, v, color) in enumerate(cards):
            x = 105 + (i % 2) * 880
            y = 300 + (i // 2) * 245
            draw_round(draw, (x, y, x + 810, y + 185), 24)
            pill(draw, x + 34, y + 28, k.upper(), color, font=FONT_TINY)
            draw_text(draw, (x + 34, y + 94), v, FONT_MONO_BIG if v.startswith("0x") else FONT_H1, fill=INK)
        draw_text(draw, (180, 840), "The escrow verifies the FCC ActionResult signature before award state changes.", FONT_H2, fill=TEAL)
        return add_caption(img, scene.narration)

    if scene.slug == "06_settlement":
        img, draw = scene_shell("FTestXRP Settlement on Coston2")
        supplier = ev["confidential_decision_public_fields"]["supplier"]
        draw_round(draw, (130, 300, 1790, 760), 30)
        draw_text(draw, (190, 365), "Winning supplier", FONT_SMALL, fill=MUTED)
        draw_text(draw, (190, 410), short(supplier, 8, 8), FONT_MONO_BIG)
        draw_text(draw, (190, 555), "FTestXRP balance", FONT_SMALL, fill=MUTED)
        draw_text(draw, (190, 600), f'{ev["supplier_balance_before_raw"]}  ->  {ev["supplier_balance_after_raw"]} raw', FONT_H1, fill=GREEN)
        pill(draw, 1250, 390, "SETTLED", GREEN, font=FONT_H2)
        draw_text(draw, (1120, 565), "Settlement tx", FONT_SMALL, fill=MUTED)
        draw_text(draw, (1120, 610), short(ev["txs"]["settle"], 8, 8), FONT_MONO_BIG)
        return add_caption(img, scene.narration)

    if scene.slug == "07_proof":
        img, draw = scene_shell("Judge Evidence Panel")
        rows = [
            ("Network", "Coston2"),
            ("FCC mode", "Official Flare FCC / simulated TEE"),
            ("Escrow", short(ev["signalprocure_escrow"], 8, 6)),
            ("Purchase", ev["purchase_id"]),
            ("Settlement asset", "FTestXRP"),
            ("Final state", ev["final_state"]),
        ]
        draw_round(draw, (240, 290, 1680, 805), 28)
        y = 350
        for k, v in rows:
            draw_text(draw, (310, y), k, FONT_BODY, fill=MUTED)
            draw_text(draw, (790, y - 4), v, FONT_H2 if len(v) < 28 else FONT_BODY, fill=GREEN if v == "Settled" else INK)
            y += 72
        draw_text(draw, (445, 870), "Explorer links are stored in artifacts/coston2_fcc_final_evidence.json", FONT_BODY, fill=TEAL)
        return add_caption(img, scene.narration)

    img = gradient_bg()
    draw = ImageDraw.Draw(img)
    draw_text(draw, (100, 160), "SIGNALPROCURE", FONT_HERO, fill=TEAL)
    draw_text(draw, (100, 300), "Private procurement infrastructure for AI agents.", FONT_H1, max_width=1200)
    for i, text in enumerate(["PRIVATE INPUTS", "VERIFIABLE DECISIONS", "INTEROPERABLE SETTLEMENT"]):
        pill(draw, 120, 520 + i * 92, text, [BLUE, TEAL, GOLD][i], font=FONT_H2)
    draw_text(draw, (120, 865), "Built on Flare.", FONT_H1, fill=INK)
    return add_caption(img, scene.narration)


async def synthesize(scene: Scene, out: Path) -> None:
    communicate = edge_tts.Communicate(scene.narration, VOICE, rate="-8%", volume="+0%")
    await communicate.save(str(out))


def srt_time(seconds: float) -> str:
    ms = int(round((seconds - int(seconds)) * 1000))
    whole = int(seconds)
    h = whole // 3600
    m = (whole % 3600) // 60
    s = whole % 60
    return f"{h:02}:{m:02}:{s:02},{ms:03}"


def write_srt(scenes: list[Scene], durations: list[float], path: Path) -> None:
    entries = []
    cursor = 0.0
    n = 1
    for scene, dur in zip(scenes, durations):
        chunks = textwrap.wrap(scene.narration, width=68)
        if len(chunks) <= 1:
            chunks = [scene.narration]
        step = dur / len(chunks)
        for chunk in chunks:
            start = cursor
            end = min(cursor + step, cursor + dur)
            entries.append(f"{n}\n{srt_time(start)} --> {srt_time(end)}\n{chunk}\n")
            n += 1
            cursor += step
        cursor = round(cursor, 3)
    path.write_text("\n".join(entries), encoding="utf-8")


def verify_evidence(ev: dict) -> None:
    expected = {
        "chain_id": "114",
        "status": "SETTLED",
        "signalprocure_escrow": "0x33145C082811c5E88ce055DAD816aE540a89da94",
        "extension_id": "0x0000000000000000000000000000000000000000000000000000000000010098",
        "instruction_sender": "0xb5E81b755A275519759A15CE31BD51382691A0A8",
        "tee_signer": "0x0d4c55998b3F9852E0F04A8a449D03B27d4598Fe",
        "purchase_id": "1",
        "final_state": "Settled",
    }
    for key, value in expected.items():
        if ev.get(key) != value:
            raise RuntimeError(f"Canonical evidence mismatch for {key}: {ev.get(key)!r} != {value!r}")
    if ev["supplier_balance_before_raw"] != "0" or ev["supplier_balance_after_raw"] != "100000":
        raise RuntimeError("Supplier FTestXRP delta does not match canonical proof")
    if ev["txs"]["relay_fcc_decision"] != "0x234033dd681cda44ab97bb328c8d62cf9f515ac5b2ebfe6052b8bb17dca639b8":
        raise RuntimeError("FCC relay tx mismatch")
    if ev["txs"]["settle"] != "0xba3a663497b35bfa5978fc30bc85c65c4d08441cb300cf4a0ca200f70474e103":
        raise RuntimeError("Settlement tx mismatch")


def render_video_segments(scenes: list[Scene], durations: list[float], ev: dict) -> list[Path]:
    segments = []
    for idx, (scene, dur) in enumerate(zip(scenes, durations), start=1):
        img = render_scene(scene, ev, idx)
        png = TMP / f"{idx:02}_{scene.slug}.png"
        mp4 = TMP / f"{idx:02}_{scene.slug}.mp4"
        img.save(png)
        frames = max(1, int(math.ceil(dur * FPS)))
        zoom = "min(zoom+0.00025,1.025)"
        run([
            "ffmpeg",
            "-y",
            "-loop",
            "1",
            "-i",
            str(png),
            "-vf",
            f"zoompan=z='{zoom}':d={frames}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s={W}x{H}:fps={FPS},format=yuv420p",
            "-frames:v",
            str(frames),
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "18",
            str(mp4),
        ])
        segments.append(mp4)
    return segments


def main() -> None:
    if not EVIDENCE_PATH.exists():
        raise RuntimeError(f"Missing canonical evidence: {EVIDENCE_PATH}")
    ev = json.loads(EVIDENCE_PATH.read_text(encoding="utf-8"))
    verify_evidence(ev)

    OUT.mkdir(parents=True, exist_ok=True)
    if TMP.exists():
        shutil.rmtree(TMP)
    TMP.mkdir(parents=True)

    narration_path = OUT / "narration.txt"
    narration_path.write_text("\n\n".join(scene.narration for scene in SCENES) + "\n", encoding="utf-8")

    audio_parts = []
    durations = []
    for idx, scene in enumerate(SCENES, start=1):
        part = TMP / f"{idx:02}_{scene.slug}.mp3"
        asyncio.run(synthesize(scene, part))
        duration = ffprobe_duration(part)
        audio_parts.append(part)
        durations.append(duration)

    concat_audio = TMP / "audio_parts.txt"
    concat_audio.write_text("".join(f"file '{p.as_posix()}'\n" for p in audio_parts), encoding="utf-8")
    narration_mp3 = OUT / "narration.mp3"
    run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_audio), "-c", "copy", str(narration_mp3)])
    total_audio = ffprobe_duration(narration_mp3)

    srt_path = OUT / "subtitles.srt"
    write_srt(SCENES, durations, srt_path)

    thumb = render_scene(SCENES[0], ev, 1)
    thumb.save(OUT / "thumbnail.png")

    segments = render_video_segments(SCENES, durations, ev)
    concat_video = TMP / "video_segments.txt"
    concat_video.write_text("".join(f"file '{p.as_posix()}'\n" for p in segments), encoding="utf-8")
    silent = TMP / "silent.mp4"
    run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_video), "-c", "copy", str(silent)])

    mp4 = OUT / "signalprocure_flare_submission.mp4"
    mux_cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(silent),
        "-i",
        str(narration_mp3),
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "18",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "160k",
        "-shortest",
        str(mp4),
    ]
    run(mux_cmd)

    final_duration = ffprobe_duration(mp4)
    manifest = {
        "generated_at": capture(["date", "-u", "+%Y-%m-%dT%H:%M:%SZ"]),
        "target": "Flare Summer Signal submission video",
        "voice": VOICE,
        "resolution": f"{W}x{H}",
        "fps": FPS,
        "duration_seconds": round(final_duration, 3),
        "audio_duration_seconds": round(total_audio, 3),
        "captions": "burned into generated scene frames; standalone SRT also emitted",
        "canonical_evidence": str(EVIDENCE_PATH.relative_to(ROOT)),
        "scene_durations_seconds": {scene.slug: round(d, 3) for scene, d in zip(SCENES, durations)},
        "outputs": {
            "mp4": str(mp4.relative_to(ROOT)),
            "narration_txt": str(narration_path.relative_to(ROOT)),
            "narration_mp3": str(narration_mp3.relative_to(ROOT)),
            "subtitles_srt": str(srt_path.relative_to(ROOT)),
            "thumbnail_png": str((OUT / "thumbnail.png").relative_to(ROOT)),
        },
        "evidence_facts": {
            "network": "Coston2",
            "fcc_mode": "Official Flare FCC simulated-TEE mode on real Coston2.",
            "escrow": ev["signalprocure_escrow"],
            "extension_id": ev["extension_id"],
            "instruction_sender": ev["instruction_sender"],
            "tee_signer": ev["tee_signer"],
            "purchase_id": ev["purchase_id"],
            "supplier": ev["confidential_decision_public_fields"]["supplier"],
            "supplier_ftestxrp_delta_raw": f'{ev["supplier_balance_before_raw"]} -> {ev["supplier_balance_after_raw"]}',
            "relay_tx": ev["txs"]["relay_fcc_decision"],
            "settlement_tx": ev["txs"]["settle"],
            "final_state": ev["final_state"],
        },
        "sha256": {
            "mp4": sha256(mp4),
            "narration_mp3": sha256(narration_mp3),
            "subtitles_srt": sha256(srt_path),
            "thumbnail_png": sha256(OUT / "thumbnail.png"),
        },
    }
    write_manifest = OUT / "video_manifest.json"
    write_manifest.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(json.dumps(manifest, indent=2))


if __name__ == "__main__":
    main()
