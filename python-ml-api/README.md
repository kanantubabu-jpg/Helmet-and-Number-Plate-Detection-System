This is a minimal mock Python ML API used for local development. It returns deterministic fake detections for requested `detect_types`.

Run locally:

```bash
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app:app --host 0.0.0.0 --port 8001
```

Endpoint: `POST /detect` with JSON { "image": "base64...", "detect_types": ["helmet","number_plate"] }

### License plate OCR

When `detect_types` includes `number_plate` the API will attempt to run Tesseract OCR on the provided image. The recognized text (if any) is returned in the `plateNumber` field of the violation entry. This requires the `pytesseract` package and a working Tesseract binary on your system (install via `choco install tesseract` on Windows or `brew install tesseract` on macOS).

### Sample request

```bash
curl -X POST http://localhost:8001/detect \
  -H "Content-Type: application/json" \
  -d '{"image":"<base64data>","detect_types":["number_plate","helmet"]}'
```

The response will look like:

```json
{
  "violations": [
    { "type": "number_plate", "hasViolation": false, "plateNumber": "KA01AB1234", "confidence": 0.9, "description": "Plate detected: KA01AB1234" }
  ]
}
```

Response format:
{
  "violations": [
    { "type": "helmet", "hasViolation": true, "plateNumber": "KA01AB1234", "confidence": 0.85, "description": "Rider without helmet" }
  ]
}
