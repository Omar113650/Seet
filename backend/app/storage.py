"""Stores rendered images and returns a public URL (Facebook & Instagram fetch images from that URL)."""

import hashlib
import os
import time
import uuid

import httpx

from .config import get_settings
from .db import SessionLocal
from .models import StoredMedia


def _upload_cloudinary(data: bytes, company_id: str, ext: str, content_type: str) -> str:
    s = get_settings()
    cloud = (os.environ.get("CLOUDINARY_CLOUD_NAME") or s.cloudinary_cloud_name).strip()
    api_key = (os.environ.get("CLOUDINARY_API_KEY") or s.cloudinary_api_key).strip()
    api_secret = (os.environ.get("CLOUDINARY_API_SECRET") or s.cloudinary_api_secret).strip()
    ts = str(int(time.time()))
    folder = f"seet/{company_id}"
    sig_str = f"folder={folder}&timestamp={ts}{api_secret}"
    sig = hashlib.sha1(sig_str.encode("utf-8")).hexdigest()
    resource_type = "video" if content_type.startswith("video/") or content_type.startswith("audio/") else "image"
    with httpx.Client(timeout=60) as c:
        resp = c.post(
            f"https://api.cloudinary.com/v1_1/{cloud}/{resource_type}/upload",
            data={"api_key": api_key, "timestamp": ts, "folder": folder, "signature": sig},
            files={"file": (f"{uuid.uuid4().hex}.{ext}", data, content_type)},
        )
        resp.raise_for_status()
        return str(resp.json()["secure_url"])


def _has_cloudinary() -> bool:
    s = get_settings()
    return bool(
        (os.environ.get("CLOUDINARY_CLOUD_NAME") or s.cloudinary_cloud_name).strip()
        and (os.environ.get("CLOUDINARY_API_KEY") or s.cloudinary_api_key).strip()
        and (os.environ.get("CLOUDINARY_API_SECRET") or s.cloudinary_api_secret).strip()
    )


def save_image(data: bytes, company_id: str, ext: str = "png", content_type: str = "image/png") -> str:
    s = get_settings()
    key = f"{company_id}/{uuid.uuid4().hex}.{ext}"

    if s.storage_backend == "s3":
        import boto3

        client = boto3.client("s3", endpoint_url=s.s3_endpoint_url or None,
                              aws_access_key_id=s.s3_access_key, aws_secret_access_key=s.s3_secret_key)
        client.put_object(Bucket=s.s3_bucket, Key=key, Body=data, ContentType=content_type)
        return f"{s.s3_public_base_url.rstrip('/')}/{key}"

    if _has_cloudinary():
        try:
            return _upload_cloudinary(data, company_id, ext, content_type)
        except Exception:
            pass  # fall through to persistent DB / local storage

    # On Vercel Serverless, /tmp is ephemeral across invocations -> persist in Postgres and serve via /api/media/
    if os.environ.get("VERCEL") or os.environ.get("AWS_LAMBDA_FUNCTION_NAME"):
        db = SessionLocal()
        try:
            row = StoredMedia(company_id=company_id, content_type=content_type, data=data)
            db.add(row)
            db.commit()
            media_id = row.id
        finally:
            db.close()
        return f"{s.public_base_url.rstrip('/')}/api/media/{media_id}.{ext}"

    path = os.path.join(s.upload_dir, key)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(data)
    return f"{s.public_base_url.rstrip('/')}/uploads/{key}"


def load_bytes(url: str, max_bytes: int = 40_000_000) -> bytes:
    """Reads back a file we stored (or any public URL). Local/DB files are read directly without HTTP roundtrip."""
    s = get_settings()
    if "/api/media/" in (url or ""):
        tail = url.split("/api/media/", 1)[1].split("?", 1)[0]
        media_id = tail.split(".", 1)[0]
        db = SessionLocal()
        try:
            row = db.get(StoredMedia, media_id)
            if row and row.data:
                return bytes(row.data)[:max_bytes]
        finally:
            db.close()
    local = f"{s.public_base_url.rstrip('/')}/uploads/"
    if url.startswith(local):
        root = os.path.realpath(s.upload_dir)
        path = os.path.realpath(os.path.join(root, url[len(local):]))
        if not path.startswith(root + os.sep):
            raise ValueError("bad path")
        with open(path, "rb") as f:
            return f.read(max_bytes)
    with httpx.Client(timeout=60, follow_redirects=True) as c:
        r = c.get(url)
        r.raise_for_status()
        return r.content[:max_bytes]
