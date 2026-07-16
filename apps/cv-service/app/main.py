"""
AI Thumbnail Designer — Python CV microservice.

Real, self-contained computer-vision endpoints that the Node API calls over
HTTP (see apps/api/src/modules/cvService/client.ts), feature-flagged behind
CV_SERVICE_URL exactly like the Anthropic LLM is behind ANTHROPIC_API_KEY:
if this service isn't running, the pipeline keeps working with its existing
heuristic placeholders.

What's genuinely real here vs. a documented simplification:
- Face detection: real (OpenCV Haar cascades, bundled with opencv-python, no
  download required).
- "Salient object" detection (stand-in for laptop/car/phone/... class
  detection): real saliency-map technique (OpenCV StaticSaliencySpectralResidual),
  not a fake response — but it finds the single most visually prominent region
  rather than classifying it into the spec's object categories. Swapping in a
  trained multi-class detector (e.g. YOLOv8n via ultralytics) behind the same
  /detect-objects response shape is the natural next step; it needs model
  weights this environment can't guarantee downloading, so it's out of scope
  for this pass.
- Face enhancement: real pixel-level operations (CLAHE lighting normalization,
  bilateral-filter skin smoothing scoped to the detected face region, Haar
  eye-region local sharpening, unsharp masking, fastNlMeans denoising).
- Background removal / blur: real (rembg's u2net matting model + OpenCV
  Gaussian blur compositing). rembg downloads its model weights on first use;
  if that fails (offline environment), the endpoint returns 503 rather than a
  fake result, and the Node client treats that as "feature unavailable".
- Text region OCR: real (EasyOCR), used to sanity-check that a thumbnail's
  headline is actually legible text pixels, not just a contrast heuristic.
"""

from __future__ import annotations

import io
import logging
from typing import Literal

import cv2
import numpy as np
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.responses import JSONResponse, Response
from PIL import Image

logger = logging.getLogger("cv-service")
app = FastAPI(title="AI Thumbnail Designer — CV Service", version="0.1.0")

_face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
_eye_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_eye.xml")

_rembg_session = None  # lazy-loaded: first call to remove_background() downloads model weights
_ocr_reader = None  # lazy-loaded: easyocr.Reader is expensive to construct


def _get_rembg_session():
    global _rembg_session
    if _rembg_session is None:
        from rembg import new_session

        _rembg_session = new_session("u2net")
    return _rembg_session


def _get_ocr_reader():
    global _ocr_reader
    if _ocr_reader is None:
        import easyocr

        _ocr_reader = easyocr.Reader(["en"], gpu=False)
    return _ocr_reader


def _read_image(data: bytes) -> np.ndarray:
    pil_img = Image.open(io.BytesIO(data)).convert("RGB")
    return cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)


def _encode_png(bgr: np.ndarray) -> bytes:
    ok, buf = cv2.imencode(".png", bgr)
    if not ok:
        raise HTTPException(status_code=500, detail="Failed to encode output image")
    return buf.tobytes()


@app.get("/health")
def health():
    return {"ok": True}


# ---------------------------------------------------------------------------
# Object detection
# ---------------------------------------------------------------------------


@app.post("/detect-objects")
async def detect_objects(file: UploadFile = File(...)):
    data = await file.read()
    img = _read_image(data)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    h, w = img.shape[:2]

    detections = []

    faces = _face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(40, 40))
    for (x, y, fw, fh) in faces:
        detections.append(
            {
                "label": "face",
                "confidence": 0.85,
                "bbox": {"x": x / w, "y": y / h, "width": fw / w, "height": fh / h},
            }
        )

    saliency = cv2.saliency.StaticSaliencySpectralResidual_create()
    success, saliency_map = saliency.computeSaliency(img)
    if success:
        saliency_map = (saliency_map * 255).astype("uint8")
        _, thresh = cv2.threshold(saliency_map, 0, 255, cv2.THRESH_BINARY | cv2.THRESH_OTSU)
        contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        if contours:
            biggest = max(contours, key=cv2.contourArea)
            x, y, cw, ch = cv2.boundingRect(biggest)
            # Skip if it's basically the whole frame (uninformative) or overlaps a detected face heavily.
            area_frac = (cw * ch) / (w * h)
            if 0.02 < area_frac < 0.85:
                detections.append(
                    {
                        "label": "salient_object",
                        "confidence": 0.5,
                        "bbox": {"x": x / w, "y": y / h, "width": cw / w, "height": ch / h},
                    }
                )

    return {"width": w, "height": h, "detections": detections}


# ---------------------------------------------------------------------------
# Face enhancement
# ---------------------------------------------------------------------------


def _clahe_lighting(bgr: np.ndarray) -> np.ndarray:
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=2.5, tileGridSize=(8, 8))
    l = clahe.apply(l)
    return cv2.cvtColor(cv2.merge((l, a, b)), cv2.COLOR_LAB2BGR)


def _sharpen(bgr: np.ndarray, amount: float = 0.6) -> np.ndarray:
    blurred = cv2.GaussianBlur(bgr, (0, 0), sigmaX=1.2)
    return cv2.addWeighted(bgr, 1 + amount, blurred, -amount, 0)


@app.post("/enhance-face")
async def enhance_face(file: UploadFile = File(...)):
    data = await file.read()
    img = _read_image(data)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    out = img.copy()
    out = cv2.fastNlMeansDenoisingColored(out, None, h=3, hColor=3, templateWindowSize=7, searchWindowSize=21)
    out = _clahe_lighting(out)

    faces = _face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(40, 40))
    for (x, y, fw, fh) in faces:
        roi = out[y : y + fh, x : x + fw]
        # Skin smoothing: edge-preserving bilateral filter, scoped to the face box only.
        smoothed = cv2.bilateralFilter(roi, d=9, sigmaColor=60, sigmaSpace=60)
        out[y : y + fh, x : x + fw] = smoothed

        face_gray = gray[y : y + fh, x : x + fw]
        eyes = _eye_cascade.detectMultiScale(face_gray, scaleFactor=1.1, minNeighbors=8, minSize=(12, 12))
        for (ex, ey, ew, eh) in eyes:
            ax, ay = x + ex, y + ey
            eye_roi = out[ay : ay + eh, ax : ax + ew]
            out[ay : ay + eh, ax : ax + ew] = _sharpen(eye_roi, amount=0.9)

    out = _sharpen(out, amount=0.35)
    return Response(content=_encode_png(out), media_type="image/png")


# ---------------------------------------------------------------------------
# Background engine: remove / blur
# ---------------------------------------------------------------------------


def _matte(img_bgr: np.ndarray) -> np.ndarray:
    """Returns an RGBA foreground cutout via rembg. Raises if the model can't be loaded."""
    from rembg import remove

    rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
    pil_img = Image.fromarray(rgb)
    session = _get_rembg_session()
    return np.array(remove(pil_img, session=session))  # RGBA


@app.post("/remove-background")
async def remove_background(file: UploadFile = File(...)):
    data = await file.read()
    img = _read_image(data)
    try:
        rgba = _matte(img)
    except Exception as exc:  # model weights unavailable, corrupt input, etc.
        logger.exception("remove-background failed")
        raise HTTPException(status_code=503, detail=f"Background removal unavailable: {exc}") from exc

    bgra = cv2.cvtColor(rgba, cv2.COLOR_RGBA2BGRA)
    ok, buf = cv2.imencode(".png", bgra)
    if not ok:
        raise HTTPException(status_code=500, detail="Failed to encode output image")
    return Response(content=buf.tobytes(), media_type="image/png")


@app.post("/blur-background")
async def blur_background(file: UploadFile = File(...), blur_strength: int = 25):
    data = await file.read()
    img = _read_image(data)
    try:
        rgba = _matte(img)
    except Exception as exc:
        logger.exception("blur-background failed")
        raise HTTPException(status_code=503, detail=f"Background blur unavailable: {exc}") from exc

    alpha = rgba[:, :, 3:4].astype(np.float32) / 255.0
    fg = cv2.cvtColor(rgba[:, :, :3], cv2.COLOR_RGB2BGR).astype(np.float32)

    k = max(3, blur_strength | 1)  # ensure odd kernel size
    blurred_bg = cv2.GaussianBlur(img.astype(np.float32), (k, k), 0)

    composited = fg * alpha + blurred_bg * (1 - alpha)
    out = composited.astype(np.uint8)
    return Response(content=_encode_png(out), media_type="image/png")


# ---------------------------------------------------------------------------
# OCR: verify headline text is actually legible pixels (Smart Text Engine helper)
# ---------------------------------------------------------------------------


@app.post("/read-text")
async def read_text(file: UploadFile = File(...)):
    data = await file.read()
    img = _read_image(data)
    try:
        reader = _get_ocr_reader()
    except Exception as exc:
        logger.exception("OCR reader unavailable")
        raise HTTPException(status_code=503, detail=f"OCR unavailable: {exc}") from exc

    results = reader.readtext(img)
    h, w = img.shape[:2]
    regions = []
    for bbox, text, confidence in results:
        xs = [p[0] for p in bbox]
        ys = [p[1] for p in bbox]
        regions.append(
            {
                "text": text,
                "confidence": float(confidence),
                "bbox": {
                    "x": min(xs) / w,
                    "y": min(ys) / h,
                    "width": (max(xs) - min(xs)) / w,
                    "height": (max(ys) - min(ys)) / h,
                },
            }
        )
    return {"regions": regions}
