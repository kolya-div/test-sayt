"""
StepAcademy Davomat Tizimi — Database Modellari
"""
from sqlalchemy import Column, Integer, String, Float, Boolean, Text, DateTime, JSON
from sqlalchemy.sql import func
from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    full_name = Column(String(255), nullable=False)
    login = Column(String(100), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, default="worker")  # admin | worker
    specialization = Column(String(255), nullable=True)
    birth_date = Column(String(20), nullable=True)  # DD/MM/YYYY
    face_registered = Column(Boolean, default=False)
    created_at = Column(DateTime, server_default=func.now())


class Attendance(Base):
    __tablename__ = "attendance"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    worker_id = Column(Integer, nullable=False, index=True)
    worker_name = Column(String(255), nullable=True)
    date = Column(String(20), nullable=False)  # DD/MM/YYYY
    time = Column(String(10), nullable=False)  # HH:MM
    status = Column(String(20), default="present")  # present
    created_at = Column(DateTime, server_default=func.now())


class LocationSettings(Base):
    __tablename__ = "location_settings"

    id = Column(Integer, primary_key=True, index=True)
    lat = Column(Float, nullable=False, default=41.2995)
    lng = Column(Float, nullable=False, default=69.2401)
    address = Column(String(500), nullable=True, default="StepAcademy")
    radius_m = Column(Integer, nullable=False, default=100)
    polygon = Column(JSON, nullable=True)  # [{"lat": ..., "lng": ...}, ...]
    zone_mode = Column(String(20), default="circle")  # circle | polygon


class Message(Base):
    __tablename__ = "messages"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    worker_id = Column(Integer, nullable=False, index=True)
    text = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, server_default=func.now())
