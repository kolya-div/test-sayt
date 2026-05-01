"""
StepAcademy Davomat Tizimi — Geo Utilities
GPS masofalar va polygon tekshiruvi
"""
import math
from typing import List, Dict


def haversine_distance(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """
    Ikki koordinata orasidagi masofani metrda hisoblash (Haversine formula)
    """
    R = 6371000  # Yer radiusi metrda

    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lng2 - lng1)

    a = (math.sin(delta_phi / 2) ** 2 +
         math.cos(phi1) * math.cos(phi2) *
         math.sin(delta_lambda / 2) ** 2)
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))

    return R * c


def point_in_polygon(lat: float, lng: float, polygon: List[Dict]) -> bool:
    """
    Ray casting algoritmi bilan nuqta polygon ichida ekanligini tekshirish
    polygon: [{"lat": float, "lng": float}, ...]
    """
    if not polygon or len(polygon) < 3:
        return False

    n = len(polygon)
    inside = False

    j = n - 1
    for i in range(n):
        yi = polygon[i]["lat"]
        xi = polygon[i]["lng"]
        yj = polygon[j]["lat"]
        xj = polygon[j]["lng"]

        if ((yi > lat) != (yj > lat)) and (lng < (xj - xi) * (lat - yi) / (yj - yi) + xi):
            inside = not inside
        j = i

    return inside


def check_location(
    lat: float,
    lng: float,
    center_lat: float,
    center_lng: float,
    radius_m: int,
    zone_mode: str = "circle",
    polygon: list = None
) -> tuple:
    """
    Joylashuvni tekshirish
    Returns: (valid: bool, distance_m: int)
    """
    distance = haversine_distance(lat, lng, center_lat, center_lng)
    distance_m = int(round(distance))

    if zone_mode == "polygon" and polygon:
        valid = point_in_polygon(lat, lng, polygon)
        return valid, distance_m
    else:
        valid = distance_m <= radius_m
        return valid, distance_m
