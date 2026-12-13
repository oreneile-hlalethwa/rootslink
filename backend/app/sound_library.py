"""Background sounds hosts can pick for their 4D Story.

How to add a sound:
1. Download it from Pixabay Sounds (free to use in apps).
2. Upload it to Cloudinary into the folder rootslink/sounds.
3. Copy its link (it starts with https://res.cloudinary.com/...) and add a line below.

The app always plays the first 2 minutes at most, however long the file is.
"""

SOUNDS: list[dict] = [
    # {"id": "fire", "name": "Fire crackling", "category": "Nature", "url": "https://res.cloudinary.com/<your-cloud>/video/upload/v1/rootslink/sounds/fire.mp3"},
    # {"id": "birds", "name": "Morning birds", "category": "Nature", "url": ""},
    # {"id": "rain", "name": "Light rain", "category": "Nature", "url": ""},
    # {"id": "river", "name": "River", "category": "Nature", "url": ""},
    # {"id": "village", "name": "Village morning", "category": "Village", "url": ""},
    # {"id": "market", "name": "Busy market", "category": "Village", "url": ""},
    # {"id": "drums", "name": "Drums", "category": "Music", "url": ""},
    # {"id": "choir", "name": "Choir", "category": "Music", "url": ""},
    # {"id": "mbira", "name": "Mbira", "category": "Music", "url": ""},
    # {"id": "kitchen", "name": "Kitchen sounds", "category": "Home", "url": ""},
]


def library() -> list[dict]:
    """Only the sounds that have a link filled in."""
    return [s for s in SOUNDS if s.get("url")]


def is_library_sound(url: str | None) -> bool:
    return bool(url) and any(s["url"] == url for s in library())