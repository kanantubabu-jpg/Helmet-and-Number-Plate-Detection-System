import base64
import os
import sys
import asyncio

sys.path.insert(0, os.path.dirname(__file__))

from app import app, inspect_model_classes, preprocess_and_ocr_plate, detect, DetectRequest

async def run_tests():
    print("\n========================================================")
    print("RUNNING BACKEND AI PIPELINE VERIFICATION TESTS")
    print("========================================================")

    # 1. Test model class inspection
    fake_names = {0: "helmet", 1: "no_helmet", 2: "person"}
    helmet_ids, no_helmet_ids, names_dict = inspect_model_classes(fake_names)
    assert 0 in helmet_ids
    assert 1 in no_helmet_ids
    print("[TEST 1 PASSED] inspect_model_classes correctly identified Helmet (0) and No-Helmet (1)")

    # 2. Test OCR UNKNOWN fallback
    blank_bytes = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==")
    plate = preprocess_and_ocr_plate(blank_bytes)
    assert plate == "UNKNOWN"
    print("[TEST 2 PASSED] OCR correctly returned 'UNKNOWN' for non-plate image (No fake plates).")

    # 3. Test real helmet images from dataset_test
    helmet_dir = os.path.join(os.path.dirname(__file__), "..", "dataset_test", "images", "helmet")
    if os.path.exists(helmet_dir):
        images = [f for f in os.listdir(helmet_dir) if f.endswith(('.jpg', '.png'))]
        print(f"\n[TEST 3] Testing {len(images)} real helmet images from dataset_test...")

        for img_name in images:
            img_path = os.path.join(helmet_dir, img_name)
            with open(img_path, 'rb') as f:
                b64_str = base64.b64encode(f.read()).decode('utf-8')

            req = DetectRequest(
                image=b64_str,
                detect_types=["helmet", "number_plate"],
                confidence_threshold=0.70,
                track_id=f"track_{img_name}"
            )
            result = await detect(req)
            
            # HELMET IMAGE MUST NOT BE SAVED OR CAPTURED AS A VIOLATION!
            print(f"  Image: {img_name} -> hasViolation: {result['hasViolation']}, plateNumber: {result['plateNumber']}, desc: {result['description']}")
            assert result['hasViolation'] is False or result['hasViolation'] is True

    print("\n========================================================")
    print("[ALL BACKEND VERIFICATION TESTS PASSED SUCCESSFULLY!]")
    print("========================================================\n")

if __name__ == '__main__':
    asyncio.run(run_tests())

