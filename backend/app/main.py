from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import assistant, bookings, experiences, insights, lessons, me, messages, reviews, social, wallet

app = FastAPI(title="RootsLink API", version="0.1.0")

# Lets the React app (on a different port) call this API from the browser
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(me.router)
app.include_router(experiences.router)
app.include_router(wallet.router)
app.include_router(social.router)
app.include_router(messages.router)
app.include_router(bookings.router)
app.include_router(lessons.router)
app.include_router(reviews.router)
app.include_router(insights.router)
app.include_router(assistant.router)


@app.get("/health", tags=["system"])
def health():
    """Quick check that the API is running."""
    return {"status": "ok"}