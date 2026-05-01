"""
StepAcademy Davomat Tizimi — Attendance Router
GPS tekshiruv, davomat belgilash, bugungi holat
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import datetime
from database import get_db
from models import User, Attendance, LocationSettings
from schemas import (
    CheckLocationRequest, CheckLocationResponse,
    AttendanceMarkRequest, AttendanceMarkResponse,
    AttendanceTodayResponse, AttendanceTodayItem
)
from utils.deps import get_current_user, get_admin_user
from utils.geo import check_location
from config import settings as app_settings

router = APIRouter(prefix="/attendance", tags=["Attendance"])


def get_today_str() -> str:
    """Bugungi sanani DD/MM/YYYY formatida olish"""
    return datetime.now().strftime("%d/%m/%Y")


def get_now_time() -> str:
    """Hozirgi vaqtni HH:MM formatida olish"""
    return datetime.now().strftime("%H:%M")


@router.post("/check-location", response_model=CheckLocationResponse)
async def check_worker_location(
    request: CheckLocationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """GPS koordinatani tekshirish"""
    # Joylashuv sozlamalarini olish
    loc = db.query(LocationSettings).first()
    if loc:
        center_lat = loc.lat
        center_lng = loc.lng
        radius_m = loc.radius_m
        zone_mode = loc.zone_mode
        polygon = loc.polygon
    else:
        center_lat = app_settings.OFFICE_LAT
        center_lng = app_settings.OFFICE_LNG
        radius_m = app_settings.GPS_RADIUS_M
        zone_mode = app_settings.ZONE_MODE
        polygon = None

    valid, distance_m = check_location(
        lat=request.lat,
        lng=request.lng,
        center_lat=center_lat,
        center_lng=center_lng,
        radius_m=radius_m,
        zone_mode=zone_mode,
        polygon=polygon
    )

    return CheckLocationResponse(valid=valid, distance_m=distance_m)


@router.post("/mark", response_model=AttendanceMarkResponse)
async def mark_attendance(
    request: AttendanceMarkRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Davomat belgilash"""
    # Ishchini tekshirish
    worker = db.query(User).filter(User.id == request.worker_id).first()
    if not worker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ishchi topilmadi"
        )

    today = get_today_str()
    now_time = get_now_time()

    # Bugun allaqachon belgilangan emasligini tekshirish
    existing = db.query(Attendance).filter(
        Attendance.worker_id == request.worker_id,
        Attendance.date == today
    ).first()

    if existing:
        return AttendanceMarkResponse(
            success=True,
            time=existing.time,
            date=today
        )

    # Yangi davomat yozuvi
    attendance = Attendance(
        worker_id=request.worker_id,
        worker_name=worker.full_name,
        date=today,
        time=now_time,
        status="present"
    )
    db.add(attendance)
    db.commit()

    return AttendanceMarkResponse(
        success=True,
        time=now_time,
        date=today
    )


@router.get("/today", response_model=AttendanceTodayResponse)
async def get_today_attendance(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Bugungi davomat holati"""
    today = get_today_str()

    # Barcha ishchilar
    all_workers = db.query(User).filter(User.role == "worker").all()
    total = len(all_workers)

    # Bugungi davomat
    today_records = db.query(Attendance).filter(Attendance.date == today).all()
    present_ids = {r.worker_id for r in today_records}
    present_times = {r.worker_id: r.time for r in today_records}

    workers_list = []
    for w in all_workers:
        if w.id in present_ids:
            workers_list.append(AttendanceTodayItem(
                worker_id=w.id,
                worker_name=w.full_name,
                time=present_times.get(w.id),
                status="present"
            ))
        else:
            workers_list.append(AttendanceTodayItem(
                worker_id=w.id,
                worker_name=w.full_name,
                time=None,
                status="absent"
            ))

    present_count = len(present_ids)
    absent_count = total - present_count
    percentage = round((present_count / total * 100), 1) if total > 0 else 0

    return AttendanceTodayResponse(
        date=today,
        total_workers=total,
        present=present_count,
        absent=absent_count,
        percentage=percentage,
        workers=workers_list
    )


@router.post("/reset")
async def reset_attendance(
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db)
):
    """Kunlik davomatni tozalash (admin only)"""
    today = get_today_str()
    deleted = db.query(Attendance).filter(Attendance.date == today).delete()
    db.commit()

    return {
        "success": True,
        "message": f"Yangi kun boshlandi: {today}. {deleted} ta yozuv tozalandi."
    }
