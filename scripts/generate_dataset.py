import argparse
import csv
import os
import random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont


def parse_args():
    parser = argparse.ArgumentParser(
        description="Generate a synthetic image dataset for helmet and no-plate detection."
    )
    parser.add_argument(
        "--output",
        default="dataset",
        help="Root output folder for dataset (default: dataset)."
    )
    parser.add_argument(
        "--total",
        type=int,
        default=8000,
        help="Total number of images to generate across both classes (max 8000)."
    )
    parser.add_argument(
        "--helmet",
        type=int,
        default=None,
        help="Number of helmet images to generate. If omitted, half of total."
    )
    parser.add_argument(
        "--no-plate",
        type=int,
        default=None,
        help="Number of no-plate images to generate. If omitted, total - helmet."
    )
    parser.add_argument(
        "--width",
        type=int,
        default=640,
        help="Image width in pixels."
    )
    parser.add_argument(
        "--height",
        type=int,
        default=480,
        help="Image height in pixels."
    )
    return parser.parse_args()


def random_color(min_val=40, max_val=220):
    return tuple(random.randint(min_val, max_val) for _ in range(3))


def draw_helmet_scene(draw: ImageDraw.Draw, width: int, height: int):
    # draw a stylized rider with helmet silhouette and text label
    bg = random_color(50, 180)
    draw.rectangle([(0, 0), (width, height)], fill=bg)

    # Draw road and horizon
    horizon = int(height * 0.6)
    road_color = (40, 40, 40)
    draw.rectangle([(0, horizon), (width, height)], fill=road_color)
    draw.line([(0, horizon), (width, horizon)], fill=(220, 220, 220), width=2)

    # Draw helmet circle
    helmet_center = (int(width * 0.5), int(height * 0.35))
    helmet_radius = int(width * 0.08)
    draw.ellipse(
        [
            (helmet_center[0] - helmet_radius, helmet_center[1] - helmet_radius),
            (helmet_center[0] + helmet_radius, helmet_center[1] + helmet_radius),
        ],
        fill=(235, 60, 60),
        outline=(20, 20, 20),
        width=3,
    )

    # Draw helmet visor
    visor_box = [
        (helmet_center[0] - helmet_radius * 0.8, helmet_center[1] - helmet_radius * 0.1),
        (helmet_center[0] + helmet_radius * 0.8, helmet_center[1] + helmet_radius * 0.4),
    ]
    draw.rectangle(visor_box, fill=(25, 25, 100))

    # Draw motorcycle body
    bike_color = random_color(60, 180)
    body = [
        (helmet_center[0] - 120, horizon - 40),
        (helmet_center[0] + 120, horizon - 10),
    ]
    draw.rectangle([(body[0][0], body[0][1]), (body[1][0], body[1][1])], fill=bike_color)
    draw.ellipse([(body[0][0] + 20, horizon - 20), (body[0][0] + 80, horizon + 40)], fill=(20, 20, 20))
    draw.ellipse([(body[1][0] - 80, horizon - 20), (body[1][0] - 20, horizon + 40)], fill=(20, 20, 20))

    # Add label text
    return


def draw_no_plate_scene(draw: ImageDraw.Draw, width: int, height: int):
    bg = random_color(40, 160)
    draw.rectangle([(0, 0), (width, height)], fill=bg)

    # Draw a vehicle silhouette
    vehicle_width = int(width * 0.75)
    vehicle_height = int(height * 0.25)
    top = int(height * 0.55)
    left = int((width - vehicle_width) / 2)
    draw.rectangle(
        [(left, top), (left + vehicle_width, top + vehicle_height)],
        fill=(60, 60, 60),
        outline=(20, 20, 20),
        width=3,
    )

    # Draw wheels
    wheel_radius = int(width * 0.08)
    draw.ellipse(
        [(left + 40, top + vehicle_height - 10), (left + 40 + wheel_radius * 2, top + vehicle_height + wheel_radius * 2)],
        fill=(15, 15, 15),
    )
    draw.ellipse(
        [(left + vehicle_width - 40 - wheel_radius * 2, top + vehicle_height - 10), (left + vehicle_width - 40, top + vehicle_height + wheel_radius * 2)],
        fill=(15, 15, 15),
    )

    # Draw a license plate area with a red X
    plate_width = int(width * 0.2)
    plate_height = int(height * 0.08)
    plate_left = left + int(vehicle_width * 0.55)
    plate_top = top + int(vehicle_height * 0.38)
    draw.rectangle(
        [(plate_left, plate_top), (plate_left + plate_width, plate_top + plate_height)],
        fill=(230, 230, 230),
        outline=(30, 30, 30),
        width=2,
    )
    draw.line([(plate_left, plate_top), (plate_left + plate_width, plate_top + plate_height)], fill=(200, 20, 20), width=8)
    draw.line([(plate_left + plate_width, plate_top), (plate_left, plate_top + plate_height)], fill=(200, 20, 20), width=8)

    # Add label text
    return


def ensure_font():
    try:
        return ImageFont.truetype("arial.ttf", 24)
    except OSError:
        return ImageFont.load_default()


def create_image(path: Path, width: int, height: int, label: str):
    image = Image.new("RGB", (width, height), random_color(30, 180))
    draw = ImageDraw.Draw(image)
    if label == "helmet":
        draw_helmet_scene(draw, width, height)
    else:
        draw_no_plate_scene(draw, width, height)

    font = ensure_font()
    text = label.replace("_", " ").upper()
    try:
        text_width, text_height = font.getsize(text)
    except AttributeError:
        bbox = draw.textbbox((0, 0), text, font=font)
        text_width, text_height = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.rectangle(
        [(10, height - text_height - 16), (10 + text_width + 16, height - 10)],
        fill=(0, 0, 0, 160),
    )
    draw.text((18, height - text_height - 12), text, fill=(255, 255, 255), font=font)
    image.save(path, format="JPEG", quality=85)


def main():
    args = parse_args()
    total = min(args.total, 8000)

    if args.helmet is None and args.no_plate is None:
        helmet_count = total // 2
        no_plate_count = total - helmet_count
    elif args.helmet is None:
        no_plate_count = min(args.no_plate, total)
        helmet_count = total - no_plate_count
    elif args.no_plate is None:
        helmet_count = min(args.helmet, total)
        no_plate_count = total - helmet_count
    else:
        helmet_count = args.helmet
        no_plate_count = args.no_plate
        if helmet_count + no_plate_count > total:
            raise ValueError("helmet + no_plate must be less than or equal to total")

    output_root = Path(args.output)
    images_root = output_root / "images"
    helmet_dir = images_root / "helmet"
    no_plate_dir = images_root / "no_plate"
    output_root.mkdir(parents=True, exist_ok=True)
    helmet_dir.mkdir(parents=True, exist_ok=True)
    no_plate_dir.mkdir(parents=True, exist_ok=True)

    csv_path = output_root / "annotations.csv"
    with csv_path.open("w", newline="", encoding="utf-8") as csvfile:
        writer = csv.writer(csvfile)
        writer.writerow(["image_path", "label"])

        print(f"Generating {helmet_count} helmet images...")
        for idx in range(1, helmet_count + 1):
            file_name = f"helmet_{idx:04d}.jpg"
            path = helmet_dir / file_name
            create_image(path, args.width, args.height, "helmet")
            writer.writerow([str(Path("images") / "helmet" / file_name), "helmet"])

        print(f"Generating {no_plate_count} no-plate images...")
        for idx in range(1, no_plate_count + 1):
            file_name = f"no_plate_{idx:04d}.jpg"
            path = no_plate_dir / file_name
            create_image(path, args.width, args.height, "no_plate")
            writer.writerow([str(Path("images") / "no_plate" / file_name), "no_plate"])

    print(f"Dataset generated in: {output_root.resolve()}")
    print(f"Total images: {helmet_count + no_plate_count}")
    print(f"Annotations file: {csv_path}")


if __name__ == "__main__":
    main()
