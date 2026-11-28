"""Turn a short video of a face into blendshape curves for the avatar (upper face only).

Uses MediaPipe Face Landmarker (52 ARKit style blendshapes per frame). The first `--baseline` seconds
should show a neutral face; that baseline is subtracted so only the expression remains.

uv run --extra capture python -m vip.capture captures/pain_face.mp4 --out captures/pain_face.json
"""
from __future__ import annotations

import argparse
import json
import urllib.request
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np

MODEL_URL = ("https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/"
             "float16/1/face_landmarker.task")
MODEL = Path(__file__).resolve().parents[2] / "models" / "face_landmarker.task"

UPPER_FACE = [
    "browDownLeft", "browDownRight", "browInnerUp", "browOuterUpLeft", "browOuterUpRight",
    "cheekSquintLeft", "cheekSquintRight", "eyeSquintLeft", "eyeSquintRight",
    "eyeBlinkLeft", "eyeBlinkRight", "eyeWideLeft", "eyeWideRight", "noseSneerLeft", "noseSneerRight",
]


def model_path() -> Path:
    if not MODEL.exists():
        MODEL.parent.mkdir(parents=True, exist_ok=True)
        urllib.request.urlretrieve(MODEL_URL, MODEL)
    return MODEL


def extract(video: Path, fps_out: float = 30.0, baseline_s: float = 0.5, gain: float = 1.0) -> dict:
    opts = mp.tasks.vision.FaceLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path=str(model_path())),
        running_mode=mp.tasks.vision.RunningMode.VIDEO,
        output_face_blendshapes=True, num_faces=1)
    cap = cv2.VideoCapture(str(video))
    fps_in = cap.get(cv2.CAP_PROP_FPS) or 30.0
    rows, times = [], []
    with mp.tasks.vision.FaceLandmarker.create_from_options(opts) as lm:
        i = 0
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            t_ms = int(i * 1000 / fps_in)
            res = lm.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB,
                                               data=cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)), t_ms)
            if res.face_blendshapes:
                d = {c.category_name: c.score for c in res.face_blendshapes[0]}
                rows.append([d.get(n, 0.0) for n in UPPER_FACE])
                times.append(t_ms / 1000)
            i += 1
    if not rows:
        raise RuntimeError(f"no face found in {video}")
    a, t = np.array(rows), np.array(times)
    base = np.median(a[t <= t[0] + baseline_s], axis=0)
    a = np.clip((a - base) * gain, 0, 1)
    # resample to a fixed frame rate and lightly smooth (3 frame moving average)
    tq = np.arange(t[0], t[-1], 1 / fps_out)
    res = np.stack([np.interp(tq, t, a[:, j]) for j in range(a.shape[1])], axis=1)
    k = np.ones(3) / 3
    res = np.stack([np.convolve(res[:, j], k, mode="same") for j in range(res.shape[1])], axis=1)
    return {"source": video.name, "fps": fps_out, "names": UPPER_FACE,
            "frames": np.round(res, 3).tolist(), "detected_frames": len(rows), "video_frames": i}


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("video", type=Path)
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--baseline", type=float, default=0.5, help="seconds of neutral face at the start")
    p.add_argument("--gain", type=float, default=1.0, help="scale the expression (e.g. 1.3 for a stronger sign)")
    a = p.parse_args()
    d = extract(a.video, baseline_s=a.baseline, gain=a.gain)
    a.out.parent.mkdir(parents=True, exist_ok=True)
    a.out.write_text(json.dumps(d))
    peak = dict(zip(d["names"], np.max(np.array(d["frames"]), axis=0).round(2)))
    top = sorted(peak.items(), key=lambda kv: -kv[1])[:5]
    print(f"{a.out}: {len(d['frames'])} frames at {d['fps']} fps, face found in {d['detected_frames']}/{d['video_frames']}")
    print("strongest:", ", ".join(f"{k} {v}" for k, v in top))


if __name__ == "__main__":
    main()
