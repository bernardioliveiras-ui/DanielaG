#!/usr/bin/env python3
"""Optimize selected backup images and create small-statement SQL batches for D1 BLOBs."""
from __future__ import annotations
import argparse
import gzip
import io
import json
import re
import sys
import zipfile
from pathlib import Path

CHUNK_BYTES = 28_000
MAX_BATCH_BYTES = 16 * 1024 * 1024

def optimize(path, raw):
    if path.lower().endswith(".svg"):
        try:
            raw = raw.decode("utf-16").encode("utf-8")
        except UnicodeDecodeError:
            pass
        return raw, "image/svg+xml", None, None
    try:
        from PIL import Image, ImageOps
        image = Image.open(io.BytesIO(raw))
        image = ImageOps.exif_transpose(image)
        if image.mode not in ("RGB", "RGBA"):
            image = image.convert("RGBA" if "transparency" in image.info else "RGB")
        image.thumbnail((1800, 1250), Image.Resampling.LANCZOS)
        if image.mode == "RGBA":
            background = Image.new("RGB", image.size, "white")
            background.paste(image, mask=image.getchannel("A"))
            image = background
        output = io.BytesIO()
        image.save(output, "WEBP", quality=80, method=5)
        data = output.getvalue()
        while len(data) > 1_800_000 and image.width > 480:
            image.thumbnail((int(image.width * .82), int(image.height * .82)), Image.Resampling.LANCZOS)
            output = io.BytesIO(); image.save(output, "WEBP", quality=74, method=5); data = output.getvalue()
        return data, "image/webp", image.width, image.height
    except Exception as error:
        raise RuntimeError(f"Não consegui processar {path}: {error}") from error

def q(value):
    return "'" + str(value).replace("'", "''") + "'"

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifest", default="db/media-manifest.json")
    parser.add_argument("--source", action="append", required=True, help="ZIP uploads do backup; repetir por arquivo")
    parser.add_argument("--out", default="db/media-batches")
    args = parser.parse_args()
    manifest = json.loads(Path(args.manifest).read_text(encoding="utf-8"))
    wanted = {item["source_path"]: item for item in manifest["media"]}
    found = {}
    archives = [zipfile.ZipFile(path) for path in args.source]
    try:
        for archive in archives:
            for name in archive.namelist():
                if name in wanted and name not in found:
                    found[name] = archive.read(name)
    finally:
        for archive in archives: archive.close()
    missing = sorted(set(wanted) - set(found))
    if missing:
        raise SystemExit(f"Faltam {len(missing)} arquivos do manifesto; primeiro: {missing[0]}")
    output = Path(args.out); output.mkdir(parents=True, exist_ok=True)
    for old in output.glob("batch-*.sql*"): old.unlink()
    batch_no = 1; batch_text = []; batch_size = 0; total_bytes = 0
    for source_path in sorted(wanted):
        item = wanted[source_path]; data, mime, width, height = optimize(source_path, found[source_path])
        key = item["media_key"]
        statements = [
            "INSERT OR REPLACE INTO media_assets(media_key,mime_type,byte_length,width,height) VALUES (" +
            ",".join([q(key), q(mime), str(len(data)), "NULL" if width is None else str(width), "NULL" if height is None else str(height)]) + ");"
        ]
        for part, start in enumerate(range(0, len(data), CHUNK_BYTES)):
            payload = data[start:start + CHUNK_BYTES]
            statements.append(f"INSERT OR REPLACE INTO media_chunks(media_key,part,data) VALUES ({q(key)},{part},X'{payload.hex()}');")
        for statement in statements:
            encoded = (statement + "\n").encode("ascii")
            if len(encoded) > 99_000:
                raise RuntimeError(f"Statement D1 grande demais: {source_path} ({len(encoded)} bytes)")
            if batch_size + len(encoded) > MAX_BATCH_BYTES and batch_text:
                name = output / f"batch-{batch_no:03d}.sql"
                name.write_bytes(b"".join(batch_text)); total_bytes += name.stat().st_size
                batch_no += 1; batch_text = []; batch_size = 0
            batch_text.append(encoded); batch_size += len(encoded)
    if batch_text:
        name = output / f"batch-{batch_no:03d}.sql"
        name.write_bytes(b"".join(batch_text)); total_bytes += name.stat().st_size
    print(f"Imagens processadas: {len(wanted)}")
    print(f"Lotes SQL: {batch_no}")
    print(f"SQL de mídia gerado: {total_bytes:,} bytes")

if __name__ == "__main__":
    main()
