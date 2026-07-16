# CV Service

FastAPI microservice providing real object detection, face enhancement, and
background removal/blur for the AI Thumbnail Designer pipeline. See
`app/main.py` for a full breakdown of what's genuinely real CV vs. a
documented simplification in each endpoint.

## Local development (no Docker)

```bash
cd apps/cv-service
python -m venv .venv
. .venv/Scripts/activate   # Windows; use `source .venv/bin/activate` on macOS/Linux
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8001
```

The first call to `/remove-background`, `/blur-background`, or `/read-text`
downloads model weights (`rembg`'s u2net, `easyocr`'s detector/recognizer) —
this requires network access once; after that they're cached locally.

Then in `apps/api/.env`:

```
CV_SERVICE_URL=http://localhost:8001
```

If this service isn't running, `CV_SERVICE_URL` should be left unset — the
Node pipeline detects that via `hasCVService()` and falls back to its
existing heuristic scoring / skips the enhancement nodes, so the rest of the
stack still works with zero Python setup.

## Endpoints

| Method | Path                | Purpose                                              |
|--------|---------------------|-------------------------------------------------------|
| GET    | `/health`           | Liveness check                                        |
| POST   | `/detect-objects`   | Face detection (Haar cascade) + salient-object bbox    |
| POST   | `/enhance-face`     | Denoise, CLAHE lighting, skin smoothing, eye sharpen   |
| POST   | `/remove-background`| rembg matting → transparent PNG                       |
| POST   | `/blur-background`  | rembg matting + Gaussian-blurred background composite |
| POST   | `/read-text`        | EasyOCR text regions (headline legibility check)       |
