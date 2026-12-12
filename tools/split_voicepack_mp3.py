# -*- coding: utf-8 -*-
r"""
LINK·OS 系统语音提示包：纯 Python 零依赖无损 MP3 静音切分 & 装包工具
用法：
  python LINK-OS/tools/split_voicepack_mp3.py --input LINK-OS/tools/raw_voices/system_pack.mp3 --inspect
  python LINK-OS/tools/split_voicepack_mp3.py --input LINK-OS/tools/raw_voices/system_pack.mp3 --apply --pack-name "系统声音（冷淡极简）"
"""
import os
import sys
import json
import base64
import argparse

sys.stdout.reconfigure(encoding="utf-8", line_buffering=True)

TOOLS_DIR = os.path.dirname(os.path.abspath(__file__))
LINKOS_DIR = os.path.dirname(TOOLS_DIR)
PACK_JSON = os.path.join(LINKOS_DIR, "core", "voice-pack.json")

DEFAULT_SLOTS = [
    ("boot",       "展开小手机 / 开机问候",        "欢迎回来，系统已就绪。"),
    ("open_toy",   "启动 TOY·LINK 遥控器",         "遥控模块已连接。"),
    ("open_hypno", "启动 HYPNO·LINK 催眠仪",       "催眠模块已启动。"),
    ("open_spank", "启动 SPANK·LINK 惩戒面板",     "惩戒面板已展开。"),
    ("open_sleep", "启动 SLEEP·LINK 晚安助眠舱",   "助眠模式已开启。"),
    ("open_fm",    "启动 FM·LINK 调频电台",        "调频电台已接通。"),
    ("panic",      "一键全局急停",                 "已全部紧急停止。"),
    ("sync",       "统一配置同步完成",             "系统配置已同步。"),
]

BR_MPEG1_L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0]
BR_MPEG2_L3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0]
SR_TABLE = {
    3: [44100, 48000, 32000, 0],  # MPEG 1
    2: [22050, 24000, 16000, 0],  # MPEG 2
    0: [11025, 12000, 8000, 0],   # MPEG 2.5
}


def read_bits(buf: bytes, bit_pos: int, nbits: int) -> int:
    val = 0
    for i in range(nbits):
        byte_idx = (bit_pos + i) >> 3
        bit_idx = 7 - ((bit_pos + i) & 7)
        if byte_idx < len(buf):
            val = (val << 1) | ((buf[byte_idx] >> bit_idx) & 1)
        else:
            val <<= 1
    return val


def parse_mp3_frames(data: bytes):
    pos = 0
    n = len(data)
    # Skip ID3v2 tag if present
    if n >= 10 and data[:3] == b"ID3":
        tag_size = (
            ((data[6] & 0x7F) << 21)
            | ((data[7] & 0x7F) << 14)
            | ((data[8] & 0x7F) << 7)
            | (data[9] & 0x7F)
        )
        pos = 10 + tag_size
        if data[5] & 0x10:  # footer present
            pos += 10

    frames = []
    t = 0.0
    while pos + 4 <= n:
        if data[pos] != 0xFF or (data[pos + 1] & 0xE0) != 0xE0:
            pos += 1
            continue
        ver = (data[pos + 1] >> 3) & 3
        layer = (data[pos + 1] >> 1) & 3
        crc = (data[pos + 1] & 1) == 0
        br_i = (data[pos + 2] >> 4) & 0xF
        sr_i = (data[pos + 2] >> 2) & 3
        pad = (data[pos + 2] >> 1) & 1
        ch_mode = (data[pos + 3] >> 6) & 3

        if ver == 1 or layer != 1 or br_i in (0, 15) or sr_i == 3:
            pos += 1
            continue

        is_mpeg1 = (ver == 3)
        br = (BR_MPEG1_L3 if is_mpeg1 else BR_MPEG2_L3)[br_i]
        sr = SR_TABLE[ver][sr_i]
        spf = 1152 if is_mpeg1 else 576
        flen = (spf * br * 1000) // (8 * sr) + pad
        if flen < 16 or pos + flen > n:
            break

        # Skip Xing / Info metadata frame if present
        chunk = data[pos : pos + flen]
        if len(frames) == 0 and (b"Xing" in chunk[:64] or b"Info" in chunk[:64]):
            pos += flen
            continue

        si_off = 4 + (2 if crc else 0)
        si = chunk[si_off : si_off + 36]
        mono = (ch_mode == 3)
        gains = []
        p23s = []
        if is_mpeg1:
            bp = (9 + 5 + 4) if mono else (9 + 3 + 8)
            nch = 1 if mono else 2
            for _gr in range(2):
                for _ch in range(nch):
                    p23 = read_bits(si, bp, 12)
                    bv = read_bits(si, bp + 12, 9)
                    gg = read_bits(si, bp + 21, 8)
                    gains.append(gg)
                    p23s.append(p23)
                    bp += 59
        else:
            bp = (8 + 1) if mono else (8 + 2)
            nch = 1 if mono else 2
            for _ch in range(nch):
                p23 = read_bits(si, bp, 12)
                bv = read_bits(si, bp + 12, 9)
                gg = read_bits(si, bp + 21, 8)
                gains.append(gg)
                p23s.append(p23)
                bp += 63

        dur = spf / float(sr)
        max_gain = max(gains) if gains else 0
        max_p23 = max(p23s) if p23s else 0
        frames.append({
            "idx": len(frames),
            "offset": pos,
            "length": flen,
            "t": t,
            "dur": dur,
            "sr": sr,
            "br": br,
            "mono": mono,
            "gain": max_gain,
            "p23": max_p23,
        })
        t += dur
        pos += flen

    return frames


def detect_segments(frames, expected_count: int = 8):
    if not frames:
        raise RuntimeError("未解析到任何有效 MP3 帧")

    gains = sorted(f["gain"] for f in frames)
    p23s = sorted(f["p23"] for f in frames)
    p15_g = gains[int(len(gains) * 0.15)]
    p85_g = gains[int(len(gains) * 0.85)]
    p20_p23 = p23s[int(len(p23s) * 0.20)]

    # Search thresholds to cleanly isolate expected_count speech bursts
    best_segs = None
    best_meta = None
    for ratio in [0.35, 0.42, 0.48, 0.54, 0.60, 0.28, 0.66]:
        g_thr = p15_g + (p85_g - p15_g) * ratio
        # Active if gain above threshold and spectral bits present
        active = [(f["gain"] > g_thr and f["p23"] > max(24, p20_p23 * 0.5)) for f in frames]

        # Close tiny internal micro-gaps (<0.32s, e.g. comma inside sentence 1 "欢迎回来，系统已就绪")
        max_gap_frames = int(0.32 / frames[0]["dur"])
        i = 0
        while i < len(active):
            if not active[i]:
                j = i
                while j < len(active) and not active[j]:
                    j += 1
                if i > 0 and j < len(active) and (j - i) <= max_gap_frames:
                    for k in range(i, j):
                        active[k] = True
                i = j
            else:
                i += 1

        # Extract contiguous active spans (>=0.35s)
        min_speech_frames = int(0.35 / frames[0]["dur"])
        segs = []
        i = 0
        while i < len(active):
            if active[i]:
                j = i
                while j < len(active) and active[j]:
                    j += 1
                if (j - i) >= min_speech_frames:
                    segs.append((i, j - 1))
                i = j
            else:
                i += 1

        if len(segs) == expected_count:
            best_segs = segs
            best_meta = (ratio, g_thr)
            break
        if best_segs is None or abs(len(segs) - expected_count) < abs(len(best_segs) - expected_count):
            best_segs = segs
            best_meta = (ratio, g_thr)

    # If still > expected_count (e.g. a slightly longer comma pause in sentence 1), iteratively merge closest pair
    while best_segs and len(best_segs) > expected_count:
        gaps = [(best_segs[k + 1][0] - best_segs[k][1], k) for k in range(len(best_segs) - 1)]
        gaps.sort()
        _, idx = gaps[0]
        best_segs[idx : idx + 2] = [(best_segs[idx][0], best_segs[idx + 1][1])]

    return best_segs, best_meta


def slice_segments(data: bytes, frames, segs, pad_sec: float = 0.08):
    pad_f = max(2, int(pad_sec / frames[0]["dur"]))
    out = []
    for i, (s, e) in enumerate(segs):
        prev_e = segs[i - 1][1] if i > 0 else 0
        next_s = segs[i + 1][0] if i + 1 < len(segs) else len(frames) - 1
        fs = max(0, s - pad_f)
        if i > 0:
            mid_left = (prev_e + s) // 2
            fs = max(fs, mid_left)
        fe = min(len(frames) - 1, e + pad_f)
        if i + 1 < len(segs):
            mid_right = (e + next_s) // 2
            fe = min(fe, mid_right)
        b_start = frames[fs]["offset"]
        b_end = frames[fe]["offset"] + frames[fe]["length"]
        out.append({
            "start_t": frames[fs]["t"],
            "end_t": frames[fe]["t"] + frames[fe]["dur"],
            "dur": (frames[fe]["t"] + frames[fe]["dur"]) - frames[fs]["t"],
            "bytes": data[b_start:b_end],
        })
    return out


def main():
    ap = argparse.ArgumentParser(description="LINK·OS 零依赖无损 MP3 静音切分与装包工具")
    ap.add_argument("--input", required=True, help="包含全部 8 句提示音（含静音停顿）的合并 MP3")
    ap.add_argument("--inspect", action="store_true", help="仅检测切分点，不写入 voice-pack.json")
    ap.add_argument("--dump-dir", default="", help="可选：把切好的 8 个独立 MP3 导出到该目录供人工核验")
    ap.add_argument("--apply", action="store_true", help="直接写入 LINK-OS/core/voice-pack.json")
    ap.add_argument("--pack-id", default="yujie", help="音色包唯一 ID（如 yujie / girl / male）")
    ap.add_argument("--pack-label", default="御姐冷淡", help="界面展示名称（如 御姐冷淡 / 少女系统 / 冷淡男声）")
    ap.add_argument("--pack-badge", default="女声", help="音色分类标签（如 女声 / 少女 / 男声）")
    ap.add_argument("--set-default", action="store_true", help="将此音色包设为默认音色")
    ap.add_argument("--reset-packs", action="store_true", help="清空旧音色包并重新创建列表")
    ap.add_argument("--voice-id", default="")
    args = ap.parse_args()

    with open(args.input, "rb") as f:
        raw = f.read()

    frames = parse_mp3_frames(raw)
    total_dur = frames[-1]["t"] + frames[-1]["dur"]
    print(f"[INFO] 解析 MP3: {len(frames)} 帧, 总时长 {total_dur:.2f}s, {frames[0]['sr']}Hz, {frames[0]['br']}kbps, {'单声道' if frames[0]['mono'] else '立体声'}")

    segs, meta = detect_segments(frames, expected_count=len(DEFAULT_SLOTS))
    print(f"[INFO] 检测到 {len(segs)} 段语音（期望 {len(DEFAULT_SLOTS)} 段，阈值比例={meta[0]:.2f}, gain_thr={meta[1]:.1f}）：")
    clips = slice_segments(raw, frames, segs)

    for i, c in enumerate(clips):
        sid = DEFAULT_SLOTS[i][0] if i < len(DEFAULT_SLOTS) else f"extra_{i}"
        txt = DEFAULT_SLOTS[i][2] if i < len(DEFAULT_SLOTS) else ""
        print(f"  [{i+1}] {sid:10s}  {c['start_t']:5.2f}s -> {c['end_t']:5.2f}s  ({c['dur']:.2f}s, {len(c['bytes'])/1024:5.1f} KB)  {txt}")

    if args.dump_dir:
        os.makedirs(args.dump_dir, exist_ok=True)
        for i, c in enumerate(clips):
            sid = DEFAULT_SLOTS[i][0] if i < len(DEFAULT_SLOTS) else f"extra_{i}"
            p = os.path.join(args.dump_dir, f"{i+1:02d}_{sid}.mp3")
            with open(p, "wb") as out_f:
                out_f.write(c["bytes"])
        print(f"[DUMP] 已导出 {len(clips)} 个切片 -> {args.dump_dir}")

    if args.apply:
        if len(clips) != len(DEFAULT_SLOTS):
            raise RuntimeError(f"切分数量不匹配：检测到 {len(clips)} 段，但需要 {len(DEFAULT_SLOTS)} 段")

        existing = {"defaultPackId": args.pack_id, "packs": []}
        if not args.reset_packs and os.path.exists(PACK_JSON):
            try:
                with open(PACK_JSON, "r", encoding="utf-8") as f:
                    old = json.load(f)
                if isinstance(old, dict) and isinstance(old.get("packs"), list):
                    existing = old
            except Exception:
                pass

        new_slots = []
        total_kb = 0.0
        for (sid, label, text), clip in zip(DEFAULT_SLOTS, clips):
            b64 = base64.b64encode(clip["bytes"]).decode("ascii")
            total_kb += len(clip["bytes"]) / 1024.0
            new_slots.append({
                "id": sid,
                "label": label,
                "text": text,
                "audio": "data:audio/mpeg;base64," + b64,
            })

        entry = {
            "id": args.pack_id,
            "label": args.pack_label,
            "badge": args.pack_badge,
            "voiceId": args.voice_id,
            "style": "cool-minimal",
            "slots": new_slots,
        }

        packs = [p for p in existing.get("packs", []) if p.get("id") != args.pack_id]
        if args.set_default:
            packs.insert(0, entry)
            existing["defaultPackId"] = args.pack_id
        else:
            packs.append(entry)
            if not existing.get("defaultPackId"):
                existing["defaultPackId"] = args.pack_id
        existing["packs"] = packs

        with open(PACK_JSON, "w", encoding="utf-8") as f:
            json.dump(existing, f, ensure_ascii=False, indent=2)
        print(f"\n✓ 已装入音色包 [{args.pack_id}: {args.pack_label}]（{len(new_slots)} 段，净音频 {total_kb:.1f} KB；当前共 {len(packs)} 套音色，默认={existing['defaultPackId']}）-> {PACK_JSON}")


if __name__ == "__main__":
    main()
