#!/usr/bin/env python3
"""Build local, text-free CFS background variants from the original CFS backdrops.

Each source backdrop is kept intact. The exact palette value recorded for each
design/color pair is applied as a whole-image color grade, rather than only as a
UI accent. The generated images contain no labels, names, or logos and remain
separate from editable overlay elements.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

from PIL import Image, ImageEnhance, ImageOps

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "assets/data/cfs-design-library.json"
ASSET_ROOT = ROOT / "assets/img/cfs-design-library"


def hex_rgb(value: str) -> tuple[int, int, int]:
    value = value.removeprefix("#")
    if len(value) != 6:
        raise ValueError(f"Invalid palette color: {value!r}")
    return tuple(int(value[index:index + 2], 16) for index in (0, 2, 4))


def make_variant(source: Image.Image, accent: tuple[int, int, int]) -> Image.Image:
    """Color grade the entire original backdrop while retaining its texture."""
    base = source.convert("RGB")
    luma = ImageOps.grayscale(base)
    # Keep highlights close to white and shadows close to black so this is a
    # palette grade of the complete source image, not a dark tint overlay.
    # The earlier 48% blend left too much of blue/teal source hues in variants
    # such as Gold and Lila. A stronger, luminance-shaped grade makes the
    # selected palette visible across highlights and midtones while retaining
    # the original composition and detail.
    high = tuple(round(channel * 0.72 + 255 * 0.28) for channel in accent)
    low = tuple(round(channel * 0.08 + 2) for channel in accent)
    palette_grade = ImageOps.colorize(luma, black=low, white=high, mid=accent, blackpoint=0, whitepoint=255, midpoint=128)
    graded = Image.blend(base, palette_grade, 0.78)
    return ImageEnhance.Color(graded).enhance(1.08)


def main() -> None:
    data = json.loads(CATALOG.read_text(encoding="utf-8"))
    if data.get("counts") != {"designs": 31, "variants": 496}:
        raise SystemExit("Catalog counts are not 31 designs / 496 variants.")
    seen: set[str] = set()
    total_bytes = 0
    for design in data["designs_list"]:
        original_path = ROOT / design["background"].lstrip("/")
        if not original_path.is_file():
            raise SystemExit(f"Original background is missing: {original_path}")
        with Image.open(original_path) as image:
            original = image.convert("RGB")
        if original.width < 1600 or original.height < 900:
            raise SystemExit(f"Original background is too small: {original_path}")
        for variant in design["variants"]:
            background_rel = f"/assets/img/cfs-design-library/backgrounds/{design['id']}/{variant['id']}.webp"
            preview_rel = f"/assets/img/cfs-design-library/previews/{design['id']}/{variant['id']}.jpg"
            background_path = ROOT / background_rel.lstrip("/")
            preview_path = ROOT / preview_rel.lstrip("/")
            background_path.parent.mkdir(parents=True, exist_ok=True)
            preview_path.parent.mkdir(parents=True, exist_ok=True)
            rendered = make_variant(original, hex_rgb(variant["accent"]))
            rendered.save(background_path, "WEBP", quality=81, method=4)
            thumb = rendered.copy()
            thumb.thumbnail((480, 270), Image.Resampling.LANCZOS)
            thumb.save(preview_path, "JPEG", quality=78, optimize=True, progressive=True)
            digest = hashlib.sha256(background_path.read_bytes()).hexdigest()
            if digest in seen:
                raise SystemExit(f"Duplicate background output: {design['id']}/{variant['id']}")
            seen.add(digest)
            variant["background"] = background_rel
            variant["background_sha256"] = digest
            variant["background_bytes"] = background_path.stat().st_size
            variant["background_width"] = rendered.width
            variant["background_height"] = rendered.height
            variant["preview"] = preview_rel
            total_bytes += background_path.stat().st_size + preview_path.stat().st_size
    if len(seen) != 496:
        raise SystemExit(f"Expected 496 distinct full backgrounds, generated {len(seen)}.")
    CATALOG.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"designs": 31, "variants": len(seen), "distinct_backgrounds": len(seen), "combined_bytes": total_bytes}, separators=(",", ":")))


if __name__ == "__main__":
    main()
