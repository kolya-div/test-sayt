"""
StepAcademy Davomat Tizimi — Workers Router
CRUD operations for workers (admin only)
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from database import get_db
from models import User, Message, Attendance
from schemas import WorkerCreate, WorkerResponse, MessageRequest, MessageResponse
from auth import hash_password
from utils.deps import get_admin_user, get_current_user
from datetime import datetime
import os
from config import settings

router = APIRouter(prefix="/workers", tags=["Workers"])


@router.get("", response_model=List[WorkerResponse])
async def get_workers(
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db)
):
    """Barcha ishchilar ro'yxati (admin only)"""
    workers = db.query(User).filter(User.role == "worker").all()
    result = []
    for w in workers:
        result.append(WorkerResponse(
            id=w.id,
            full_name=w.full_name,
            specialization=w.specialization,
            birth_date=w.birth_date,
            face_registered=w.face_registered,
            login=w.login,
            role=w.role,
            created_at=w.created_at.strftime("%d/%m/%Y %H:%M") if w.created_at else None
        ))
    return result


@router.post("", response_model=WorkerResponse)
async def create_worker(
    worker: WorkerCreate,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db)
):
    """Yangi ishchi qo'shish (admin only)"""
    # Login mavjudligini tekshirish
    existing = db.query(User).filter(User.login == worker.login).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Bu login allaqachon band"
        )

    new_worker = User(
        full_name=worker.full_name,
        login=worker.login,
        password_hash=hash_password(worker.password),
        role="worker",
        specialization=worker.specialization,
        birth_date=worker.birth_date,
        face_registered=False
    )
    db.add(new_worker)
    db.commit()
    db.refresh(new_worker)

    return WorkerResponse(
        id=new_worker.id,
        full_name=new_worker.full_name,
        specialization=new_worker.specialization,
        birth_date=new_worker.birth_date,
        face_registered=new_worker.face_registered,
        login=new_worker.login,
        role=new_worker.role,
        created_at=new_worker.created_at.strftime("%d/%m/%Y %H:%M") if new_worker.created_at else None
    )


@router.delete("/{worker_id}")
async def delete_worker(
    worker_id: int,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db)
):
    """Ishchini o'chirish (admin only)"""
    worker = db.query(User).filter(User.id == worker_id, User.role == "worker").first()
    if not worker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ishchi topilmadi"
        )

    # Yuz rasmini o'chirish
    face_path = os.path.join(settings.FACES_DIR, f"{worker_id}.jpg")
    if os.path.exists(face_path):
        os.remove(face_path)

    # Davomat yozuvlarini o'chirish
    db.query(Attendance).filter(Attendance.worker_id == worker_id).delete()
    # Xabarlarni o'chirish
    db.query(Message).filter(Message.worker_id == worker_id).delete()

    worker_name = worker.full_name
    db.delete(worker)
    db.commit()

    return {"success": True, "message": f"{worker_name} o'chirildi"}


@router.post("/{worker_id}/message", response_model=MessageResponse)
async def send_message(
    worker_id: int,
    request: MessageRequest,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db)
):
    """Ishchiga xabar yuborish (admin only)"""
    worker = db.query(User).filter(User.id == worker_id, User.role == "worker").first()
    if not worker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ishchi topilmadi"
        )

    message = Message(
        worker_id=worker_id,
        text=request.text
    )
    db.add(message)
    db.commit()

    return MessageResponse(
        success=True,
        message=f"{worker.full_name}ga xabar yuborildi"
    )
