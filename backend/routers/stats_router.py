"""
StepAcademy Davomat Tizimi — Stats Router
Statistika va Excel eksport
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from datetime import datetime
from io import BytesIO
from database import get_db
from models import User, Attendance
from schemas import StatsResponse, DailyStatsItem
from utils.deps import get_admin_user

router = APIRouter(prefix="/stats", tags=["Statistics"])


def get_today_str() -> str:
    return datetime.now().strftime("%d/%m/%Y")


@router.get("", response_model=StatsResponse)
async def get_stats(
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db)
):
    """Umumiy statistika"""
    today = get_today_str()
    total = db.query(User).filter(User.role == "worker").count()
    present = db.query(Attendance).filter(Attendance.date == today).count()
    absent = total - present
    pct = round((present / total * 100), 1) if total > 0 else 0

    return StatsResponse(
        total_workers=total,
        present_today=present,
        absent_today=absent,
        percentage=pct,
        date=today
    )


@router.get("/excel")
async def get_excel(
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db)
):
    """Excel fayl yuklab olish"""
    try:
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
    except ImportError:
        raise HTTPException(status_code=500, detail="openpyxl o'rnatilmagan")

    wb = Workbook()
    ws = wb.active
    ws.title = "Davomat"

    # Stillar
    header_font = Font(bold=True, color="FFFFFF", size=12)
    header_fill = PatternFill(start_color="6C63FF", end_color="6C63FF", fill_type="solid")
    thin_border = Border(
        left=Side(style="thin"), right=Side(style="thin"),
        top=Side(style="thin"), bottom=Side(style="thin")
    )

    # Sarlavha
    headers = ["#", "Ism", "Mutaxassislik", "Sana", "Vaqt", "Holat"]
    for col, h in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col, value=h)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal="center")
        cell.border = thin_border

    # Ma'lumotlar
    records = db.query(Attendance).order_by(Attendance.date.desc(), Attendance.time).all()
    workers = {w.id: w for w in db.query(User).filter(User.role == "worker").all()}

    for i, rec in enumerate(records, 2):
        w = workers.get(rec.worker_id)
        ws.cell(row=i, column=1, value=i - 1).border = thin_border
        ws.cell(row=i, column=2, value=rec.worker_name or (w.full_name if w else "")).border = thin_border
        ws.cell(row=i, column=3, value=w.specialization if w else "").border = thin_border
        ws.cell(row=i, column=4, value=rec.date).border = thin_border
        ws.cell(row=i, column=5, value=rec.time).border = thin_border
        ws.cell(row=i, column=6, value="Keldi" if rec.status == "present" else "Kelmadi").border = thin_border

    # Ustun kengligi
    ws.column_dimensions["A"].width = 5
    ws.column_dimensions["B"].width = 25
    ws.column_dimensions["C"].width = 20
    ws.column_dimensions["D"].width = 15
    ws.column_dimensions["E"].width = 10
    ws.column_dimensions["F"].width = 12

    output = BytesIO()
    wb.save(output)
    output.seek(0)

    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename=davomat_{get_today_str().replace('/', '-')}.xlsx"}
    )


@router.get("/daily")
async def get_daily_stats(
    date: str = Query(..., description="Sana DD/MM/YYYY formatida"),
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db)
):
    """Muayyan kun statistikasi"""
    workers = db.query(User).filter(User.role == "worker").all()
    records = db.query(Attendance).filter(Attendance.date == date).all()
    present_ids = {r.worker_id: r.time for r in records}

    result = []
    for w in workers:
        result.append(DailyStatsItem(
            worker_id=w.id,
            worker_name=w.full_name,
            time=present_ids.get(w.id),
            status="present" if w.id in present_ids else "absent"
        ))

    total = len(workers)
    present = len(present_ids)

    return {
        "date": date,
        "total_workers": total,
        "present": present,
        "absent": total - present,
        "percentage": round((present / total * 100), 1) if total > 0 else 0,
        "workers": result
    }
