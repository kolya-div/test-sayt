"""
StepAcademy Davomat Tizimi — Konfiguratsiya
Environment variables va sozlamalar
"""
import os
from dotenv import load_dotenv

load_dotenv()


class Settings:
    # Server
    BASE_URL: str = os.getenv("BASE_URL", "http://localhost:8000")

    # Admin credentials
    ADMIN_LOGIN: str = os.getenv("ADMIN_LOGIN", "admin")
    ADMIN_PASSWORD: str = os.getenv("ADMIN_PASSWORD", "admin123")

    # JWT
    SECRET_KEY: str = os.getenv("SECRET_KEY", "stepacademy-secret-key-2025-very-secure")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_HOURS: int = 24

    # Office location (circle mode)
    OFFICE_LAT: float = float(os.getenv("OFFICE_LAT", "41.2995"))
    OFFICE_LNG: float = float(os.getenv("OFFICE_LNG", "69.2401"))
    GPS_RADIUS_M: int = int(os.getenv("GPS_RADIUS_M", "100"))

    # Zone mode
    ZONE_MODE: str = os.getenv("ZONE_MODE", "circle")  # circle | polygon

    # Face recognition
    FACE_CONFIDENCE: float = float(os.getenv("FACE_CONFIDENCE", "0.85"))
    FACE_STREAM_INTERVAL: int = int(os.getenv("FACE_STREAM_INTERVAL", "500"))
    FACE_MAX_RETRIES: int = int(os.getenv("FACE_MAX_RETRIES", "3"))

    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./stepacademy.db")

    # Faces directory
    FACES_DIR: str = os.path.join(os.path.dirname(os.path.abspath(__file__)), "faces")


settings = Settings()

# Ensure faces directory exists
os.makedirs(settings.FACES_DIR, exist_ok=True)
