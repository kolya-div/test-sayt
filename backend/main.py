"""
StepAcademy Davomat Tizimi — Main Application
FastAPI app, CORS, routers, static files
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
import os

from database import engine, Base, SessionLocal
from models import User, LocationSettings
from auth import hash_password
from config import settings

# Routerlar
from routers import (
    auth_router,
    workers_router,
    attendance_router,
    face_router,
    stats_router,
    settings_router
)

# FastAPI app
app = FastAPI(
    title="StepAcademy Davomat Tizimi",
    description="Akademiya davomat boshqaruv tizimi — yuz identifikatsiya va GPS bilan",
    version="2.0.0"
)

# CORS (ngrok va brauzer uchun)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routerlarni ulash
app.include_router(auth_router.router)
app.include_router(workers_router.router)
app.include_router(attendance_router.router)
app.include_router(face_router.router)
app.include_router(stats_router.router)
app.include_router(settings_router.router)

# Frontend static fayllar
frontend_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "frontend")
if os.path.exists(frontend_dir):
    app.mount("/css", StaticFiles(directory=os.path.join(frontend_dir, "css")), name="css")
    app.mount("/js", StaticFiles(directory=os.path.join(frontend_dir, "js")), name="js")
    if os.path.exists(os.path.join(frontend_dir, "assets")):
        app.mount("/assets", StaticFiles(directory=os.path.join(frontend_dir, "assets")), name="assets")


# Frontend sahifalar
@app.get("/")
async def serve_login():
    """Login sahifasi"""
    return FileResponse(os.path.join(frontend_dir, "login.html"))


@app.get("/dashboard")
async def serve_dashboard():
    """Admin dashboard"""
    return FileResponse(os.path.join(frontend_dir, "index.html"))


@app.get("/attendance")
async def serve_attendance():
    """Ishchi davomat sahifasi"""
    return FileResponse(os.path.join(frontend_dir, "attendance.html"))


@app.get("/map-editor")
async def serve_map_editor():
    """Xarita polygon editor"""
    return FileResponse(os.path.join(frontend_dir, "map-editor.html"))


# Startup event
@app.on_event("startup")
async def startup():
    """Dastur ishga tushganda DB yaratish va default admin qo'shish"""
    # Jadvallar yaratish
    Base.metadata.create_all(bind=engine)

    # Default admin yaratish
    db = SessionLocal()
    try:
        admin = db.query(User).filter(User.login == settings.ADMIN_LOGIN).first()
        if not admin:
            admin_user = User(
                full_name="Administrator",
                login=settings.ADMIN_LOGIN,
                password_hash=hash_password(settings.ADMIN_PASSWORD),
                role="admin",
                specialization="Tizim boshqaruvchisi"
            )
            db.add(admin_user)
            db.commit()
            print(f"Default admin yaratildi: {settings.ADMIN_LOGIN}")

        # Default joylashuv sozlamalari
        loc = db.query(LocationSettings).first()
        if not loc:
            loc = LocationSettings(
                lat=settings.OFFICE_LAT,
                lng=settings.OFFICE_LNG,
                address="StepAcademy",
                radius_m=settings.GPS_RADIUS_M,
                zone_mode=settings.ZONE_MODE
            )
            db.add(loc)
            db.commit()
            print("Default joylashuv sozlamalari yaratildi")

    finally:
        db.close()

    print("StepAcademy Davomat Tizimi ishga tushdi!")
    print(f"Frontend: http://localhost:8000")
    print(f"API Docs: http://localhost:8000/docs")


@app.get("/api/health")
async def health_check():
    """Tizim holati"""
    return {"status": "ok", "message": "StepAcademy tizimi faol"}
