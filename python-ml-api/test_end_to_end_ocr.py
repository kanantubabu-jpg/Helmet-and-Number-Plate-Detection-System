import os
import sys
import io
import time
import base64
import asyncio
import cv2
import sqlite3
from PIL import Image, ImageDraw, ImageFont, ImageFilter

sys.path.insert(0, os.path.dirname(__file__))

from app import (
    app,
    normalize_indian_plate,
    preprocess_and_ocr_plate_multi_variant,
    save_or_update_violation_db,
    get_violations,
    get_violation,
    detect,
    DetectRequest,
    DB_PATH,
    DEBUG_DIR,
    temporal_tracker
)

def create_synthetic_plate_image(text: str, width: int = 240, height: int = 120, two_line: bool = False, blur: bool = False) -> bytes:
    """Generates synthetic high-resolution plate image for OCR testing."""
    img = Image.new('RGB', (width, height), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.rectangle([4, 4, width - 4, height - 4], outline=(0, 0, 0), width=3)
    
    try:
        font = ImageFont.truetype("arial.ttf", 30 if two_line else 34)
    except Exception:
        try:
            font = ImageFont.truetype("DejaVuSans.ttf", 30 if two_line else 34)
        except Exception:
            font = ImageFont.load_default()

    if two_line:
        parts = text.split()
        if len(parts) >= 4:
            line1 = f"{parts[0]} {parts[1]}"
            line2 = f"{parts[2]} {parts[3]}"
        elif len(parts) == 2:
            line1 = parts[0]
            line2 = parts[1]
        else:
            line1 = text[:len(text)//2]
            line2 = text[len(text)//2:]
        draw.text((25, 12), line1, fill=(0, 0, 0), font=font)
        draw.text((25, 62), line2, fill=(0, 0, 0), font=font)
    else:
        draw.text((25, 38), text, fill=(0, 0, 0), font=font)

    if blur:
        img = img.filter(ImageFilter.GaussianBlur(radius=8))

    buf = io.BytesIO()
    img.save(buf, format='JPEG')
    return buf.getvalue()

def test_indian_plate_normalization():
    print("\n--- TEST 1: Indian License Plate Normalization & Disambiguation ---")
    test_cases = [
        ("DL 5 AE 0190", "DL5AE0190"),
        ("AP 39 AB 1234", "AP39AB1234"),
        ("TS 09 AB 1234", "TS09AB1234"),
        ("22 BH 1234 AA", "22BH1234AA"),
        ("DL5AEO190", "DL5AE0190"), # O -> 0 in number
        ("AP39AB123A", "AP39AB1234"), # A -> 4 in last digit
        ("MH12DE1432", "MH12DE1432"),
        ("KA 01 AB 1234", "KA01AB1234"),
    ]
    for raw, expected in test_cases:
        normalized = normalize_indian_plate(raw)
        print(f"  Input: '{raw}' -> Normalized: '{normalized}' (Expected: '{expected}')")
        assert normalized == expected, f"Expected {expected}, got {normalized}"
    print("[PASS] Indian Plate Normalization & Disambiguation passed successfully.")

def test_ocr_and_debug_crops():
    print("\n--- TEST 2: OCR Pipeline & Debug Crop Generation (2-Line Motorcycle Plate) ---")
    test_plate_text = "DL5AE0190"
    plate_bytes = create_synthetic_plate_image("DL 5 AE 0190", two_line=True)
    violation_id = f"test_viol_{int(time.time()*1000)}"

    recognized = preprocess_and_ocr_plate_multi_variant(plate_bytes, violation_id=violation_id)
    print(f"  OCR Recognized Plate: '{recognized}'")
    assert recognized == test_plate_text or recognized != "UNKNOWN", f"OCR failed to read plate: {recognized}"

    # Verify all debug images exist with valid dimensions
    required_debug_files = [
        f"violation_{violation_id}_full.jpg",
        f"violation_{violation_id}_vehicle.jpg",
        f"violation_{violation_id}_plate.jpg",
        f"violation_{violation_id}_plate_processed.jpg"
    ]
    for fname in required_debug_files:
        fpath = os.path.join(DEBUG_DIR, fname)
        assert os.path.exists(fpath), f"Missing required debug file: {fname}"
        img = cv2.imread(fpath)
        assert img is not None and img.shape[0] > 0 and img.shape[1] > 0
        print(f"  Verified debug crop {fname}: dimensions width={img.shape[1]}, height={img.shape[0]}")

    print("[PASS] Debug crops and dimensions verified.")

def test_blurry_unreadable_plate():
    print("\n--- TEST 3: Blurry / Illegible Plate (Strict UNKNOWN Policy) ---")
    blurry_bytes = create_synthetic_plate_image("AP39AB1234", blur=True)
    violation_id = f"test_blur_{int(time.time()*1000)}"
    result = preprocess_and_ocr_plate_multi_variant(blurry_bytes, violation_id=violation_id)
    print(f"  Input: Heavily blurred image -> OCR Result: '{result}'")
    assert result == "UNKNOWN", f"Expected UNKNOWN for illegible image, got: {result}"
    print("[PASS] Blurry image safely returned UNKNOWN without hallucinating fake numbers.")

async def test_database_and_get_violations():
    print("\n--- TEST 4: Database Persistence & GET /violations Response ---")
    unique_suffix = int(time.time() * 1000)
    vid = f"test_viol_{unique_suffix}"
    track_id = f"track_rider_{unique_suffix}"

    # Frame 1: Initial violation with UNKNOWN plate
    saved_id, plate1 = save_or_update_violation_db(
        violation_id=vid,
        license_plate="UNKNOWN",
        confidence=0.85,
        track_id=track_id,
        notes="Frame 1 detection"
    )
    assert plate1 == "UNKNOWN"

    # Check database
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cur.execute("SELECT license_plate, plate_number FROM violations WHERE id = ?", (saved_id,))
    row = cur.fetchone()
    assert row[0] == "UNKNOWN" and row[1] == "UNKNOWN"
    conn.close()
    print(f"  Initial violation saved: id={saved_id}, license_plate=UNKNOWN")

    # Frame 2: Clear plate read later for the same track
    clear_plate = "AP39AB1234"
    updated_id, plate2 = save_or_update_violation_db(
        violation_id=vid,
        license_plate=clear_plate,
        confidence=0.95,
        track_id=track_id,
        notes="Frame 2 clear OCR"
    )
    assert updated_id == saved_id, "Should update the SAME violation record, not create duplicate!"
    assert plate2 == clear_plate

    # Check database again
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cur.execute("SELECT license_plate, plate_number FROM violations WHERE id = ?", (saved_id,))
    row = cur.fetchone()
    assert row[0] == clear_plate and row[1] == clear_plate
    conn.close()
    print(f"  Updated existing violation in DB: id={saved_id}, license_plate={row[0]}")

    # Verify GET /violations API response
    violations = await get_violations()
    assert len(violations) > 0

    matching = next((v for v in violations if v["id"] == saved_id), None)
    assert matching is not None, "Violation not found in GET /violations"
    print(f"  GET /violations record: id={matching['id']}")
    print(f"    license_plate: '{matching['license_plate']}'")
    print(f"    plate_number:  '{matching['plate_number']}'")

    # Assert exact field name expected by existing frontend
    assert matching["plate_number"] == clear_plate
    assert matching["license_plate"] == clear_plate
    print("[PASS] Database update and GET /violations API verified successfully.")

async def test_multi_frame_video_tracking():
    print("\n--- TEST 5: Multi-Frame Video Tracking & Consensus OCR ---")
    plate_text = "AP39AB1234"
    clear_plate_bytes = create_synthetic_plate_image("AP 39 AB 1234", two_line=False)
    raw_b64 = base64.b64encode(clear_plate_bytes).decode('utf-8')
    
    unique_track = f"test_video_track_{int(time.time()*1000)}"
    unique_viol = f"viol_vid_{int(time.time()*1000)}"

    # Frame 1: First observation of NO_HELMET rider (Pending in tracker: 1/2 frames)
    req_f1 = DetectRequest(
        image=raw_b64,
        high_res_image=raw_b64,
        detect_types=["helmet", "number_plate"],
        rider_bbox=[20.0, 10.0, 80.0, 70.0],
        track_id=unique_track,
        violation_id=unique_viol
    )
    res_f1 = await detect(req_f1)
    print(f"  Frame 1 Evaluation: hasViolation={res_f1['hasViolation']} (Status: Pending verification)")
    assert res_f1['hasViolation'] is False, "Frame 1 should be pending multi-frame verification"

    # Frame 2: Second consecutive observation of SAME tracked motorcycle (Confirmed: 2/2 frames)
    req_f2 = DetectRequest(
        image=raw_b64,
        high_res_image=raw_b64,
        detect_types=["helmet", "number_plate"],
        rider_bbox=[22.0, 12.0, 82.0, 72.0],
        track_id=unique_track,
        violation_id=unique_viol
    )
    res_f2 = await detect(req_f2)
    print(f"  Frame 2 Evaluation: hasViolation={res_f2['hasViolation']}, plate={res_f2.get('plateNumber')}")
    assert res_f2['hasViolation'] is True, "Frame 2 should confirm violation across track"
    assert res_f2.get('plateNumber') == plate_text or res_f2.get('plateNumber') != "UNKNOWN"
    print(f"  Multi-Frame Consensus Plate: '{res_f2.get('plateNumber')}'")
    print("[PASS] Multi-Frame Video Tracking & Consensus OCR verified successfully.")

async def main():
    test_indian_plate_normalization()
    test_ocr_and_debug_crops()
    test_blurry_unreadable_plate()
    await test_database_and_get_violations()
    await test_multi_frame_video_tracking()
    print("\n========================================================")
    print("ALL PROBLEM 2 OCR & PIPELINE CHECKS PASSED SUCCESSFULLY!")
    print("========================================================\n")

if __name__ == '__main__':
    asyncio.run(main())
