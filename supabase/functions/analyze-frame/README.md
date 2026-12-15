# Analyze Frame Function

This edge function analyzes video frames to detect helmet violations using AI.

## Endpoint

POST /analyze-frame

## Request Body

```json
{
  "frameImage": "base64_encoded_image_or_data_url"
}
```

## Response

```json
{
  "hasViolation": true,
  "plateNumber": "MH12AB1234",
  "confidence": 0.85,
  "description": "Detected motorcycle rider without helmet"
}
```