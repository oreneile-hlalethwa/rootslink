from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Reads settings from backend/.env so secrets never live in the code."""

    database_url: str
    supabase_url: str
    supabase_jwt_secret: str = ""
    frontend_url: str = "http://localhost:5173"

    # Cloudinary (photos and videos). The secret stays here; the browser only gets a one-time signature.
    cloudinary_cloud_name: str = ""
    cloudinary_api_key: str = ""
    cloudinary_api_secret: str = ""

    # Rootsie, the AI helper. The key stays on the server; the app never sees it.
    anthropic_api_key: str = ""
    rootsie_model: str = "claude-haiku-5-5"
    rootsie_daily_limit: int = 30  # messages per user per day

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def sqlalchemy_url(self) -> str:
        # Supabase gives "postgresql://...", SQLAlchemy needs to know to use the psycopg driver
        url = self.database_url
        if url.startswith("postgres://"):
            url = "postgresql://" + url[len("postgres://"):]
        if url.startswith("postgresql://"):
            url = "postgresql+psycopg://" + url[len("postgresql://"):]
        return url


settings = Settings()