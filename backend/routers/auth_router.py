"""
StepAcademy Davomat Tizimi — Auth Router
POST /auth/login
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from database import get_db
from models import User
from schemas import LoginRequest, LoginResponse, UserInfo
from auth import verify_password, create_access_token

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/login", response_model=LoginResponse)
async def login(request: LoginRequest, db: Session = Depends(get_db)):
    """Foydalanuvchi login — JWT token olish"""
    user = db.query(User).filter(User.login == request.login).first()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Login yoki parol noto'g'ri"
        )

    if not verify_password(request.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Login yoki parol noto'g'ri"
        )

    token = create_access_token(data={
        "user_id": user.id,
        "login": user.login,
        "role": user.role
    })

    return LoginResponse(
        role=user.role,
        token=token,
        user=UserInfo(
            id=user.id,
            full_name=user.full_name,
            role=user.role,
            specialization=user.specialization
        )
    )
