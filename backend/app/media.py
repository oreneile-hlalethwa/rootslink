"""Checks for photo, video and sound links, so only files uploaded through RootsLink are accepted."""

from app.config import settings


def is_our_media(url: str | None, folder: str | None = None) -> bool:
    """True for a file in our own Cloudinary account (optionally in rootslink/<folder>/), never any other link."""
    if not url or not settings.cloudinary_cloud_name:
        return False
    if not url.startswith(f"https://res.cloudinary.com/{settings.cloudinary_cloud_name}/"):
        return False
    return f"/rootslink/{folder}/" in url if folder else "/rootslink/" in url