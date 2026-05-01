"""
StepAcademy Davomat Tizimi — Pydantic Schemalar
Request/Response modellari
"""
from pydantic import BaseModel
from typing import Optional, List


# ─── Auth ───
class LoginRequest(BaseModel):
    login: str
    password: str


class UserInfo(BaseModel):
    id: int
    full_name: str
    role: str
    specialization: Optional[str] = None

    class Config:
        from_attributes = True


class LoginResponse(BaseModel):
    role: str
    token: str
    user: UserInfo


# ─── Workers ───
class WorkerCreate(BaseModel):
    full_name: str
    birth_date: Optional[str] = None  # DD/MM/YYYY
    specialization: Optional[str] = None
    login: str
    password: str


class WorkerResponse(BaseModel):
    id: int
    full_name: str
    specialization: Optional[str] = None
    birth_date: Optional[str] = None
    face_registered: bool = False
    login: str
    role: str = "worker"
    created_at: Optional[str] = None

    class Config:
        from_attributes = True


class MessageRequest(BaseModel):
    text: str


class MessageResponse(BaseModel):
    success: bool
    message: str


# ─── Attendance ───
class CheckLocationRequest(BaseModel):
    worker_id: int
    lat: float
    lng: float


class CheckLocationResponse(BaseModel):
    valid: bool
    distance_m: int


class AttendanceMarkRequest(BaseModel):
    worker_id: int


class AttendanceMarkResponse(BaseModel):
    success: bool
    time: str
    date: str


class AttendanceTodayItem(BaseModel):
    worker_id: int
    worker_name: str
    time: Optional[str] = None
    status: str  # present | absent


class AttendanceTodayResponse(BaseModel):
    date: str
    total_workers: int
    present: int
    absent: int
    percentage: float
    workers: List[AttendanceTodayItem]


# ─── Face Recognition ───
class FaceRegisterRequest(BaseModel):
    worker_id: int
    image_base64: str


class FaceVerifyRequest(BaseModel):
    worker_id: int
    frame_base64: str


class FaceVerifyResponse(BaseModel):
    match: bool
    confidence: float
    liveness: bool


class FaceStatusResponse(BaseModel):
    registered: bool


# ─── Settings ───
class LocationSettingsResponse(BaseModel):
    lat: float
    lng: float
    address: Optional[str] = None
    radius_m: int
    polygon: Optional[list] = None
    zone_mode: str = "circle"


class LocationSettingsUpdate(BaseModel):
    lat: float
    lng: float
    address: Optional[str] = None
    radius_m: int


class PolygonUpdate(BaseModel):
    polygon: List[dict]
    address: Optional[str] = None


# ─── Stats ───
class StatsResponse(BaseModel):
    total_workers: int
    present_today: int
    absent_today: int
    percentage: float
    date: str


class DailyStatsItem(BaseModel):
    worker_id: int
    worker_name: str
    time: Optional[str] = None
    status: str
