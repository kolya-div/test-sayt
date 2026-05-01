"""
StepAcademy Davomat Tizimi — Settings Router
Joylashuv sozlamalari
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import LocationSettings
from schemas import LocationSettingsResponse, LocationSettingsUpdate, PolygonUpdate
from utils.deps import get_admin_user
from models import User

router = APIRouter(prefix="/settings", tags=["Settings"])


def get_or_create_settings(db: Session) -> LocationSettings:
    """Joylashuv sozlamalarini olish yoki yaratish"""
    loc = db.query(LocationSettings).first()
    if not loc:
        loc = LocationSettings(
            lat=41.2995,
            lng=69.2401,
            address="StepAcademy",
            radius_m=100,
            zone_mode="circle"
        )
        db.add(loc)
        db.commit()
        db.refresh(loc)
    return loc


@router.get("/location", response_model=LocationSettingsResponse)
async def get_location(
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db)
):
    """Hozirgi joylashuv sozlamalarini olish"""
    loc = get_or_create_settings(db)
    return LocationSettingsResponse(
        lat=loc.lat,
        lng=loc.lng,
        address=loc.address,
        radius_m=loc.radius_m,
        polygon=loc.polygon,
        zone_mode=loc.zone_mode
    )


@router.put("/location", response_model=LocationSettingsResponse)
async def update_location(
    request: LocationSettingsUpdate,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db)
):
    """Doira rejimida joylashuvni yangilash"""
    loc = get_or_create_settings(db)
    loc.lat = request.lat
    loc.lng = request.lng
    loc.address = request.address or loc.address
    loc.radius_m = request.radius_m
    loc.zone_mode = "circle"
    loc.polygon = None
    db.commit()
    db.refresh(loc)

    return LocationSettingsResponse(
        lat=loc.lat,
        lng=loc.lng,
        address=loc.address,
        radius_m=loc.radius_m,
        polygon=loc.polygon,
        zone_mode=loc.zone_mode
    )


@router.put("/location/polygon", response_model=LocationSettingsResponse)
async def update_polygon(
    request: PolygonUpdate,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db)
):
    """Polygon rejimida joylashuvni yangilash"""
    if len(request.polygon) < 3:
        raise HTTPException(
            status_code=400,
            detail="Polygon kamida 3 nuqtadan iborat bo'lishi kerak"
        )

    loc = get_or_create_settings(db)
    loc.polygon = request.polygon
    loc.zone_mode = "polygon"
    loc.address = request.address or loc.address

    # Polygonning markazini hisoblash
    lats = [p["lat"] for p in request.polygon]
    lngs = [p["lng"] for p in request.polygon]
    loc.lat = sum(lats) / len(lats)
    loc.lng = sum(lngs) / len(lngs)

    db.commit()
    db.refresh(loc)

    return LocationSettingsResponse(
        lat=loc.lat,
        lng=loc.lng,
        address=loc.address,
        radius_m=loc.radius_m,
        polygon=loc.polygon,
        zone_mode=loc.zone_mode
    )
