from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from models import User, Attempt
from auth import get_current_user

router = APIRouter(prefix="/cabinet", tags=["Личный кабинет"])


@router.get("/profile")
def get_profile(user: User = Depends(get_current_user)):
    return {
        "email": user.email,
        "is_admin": user.is_admin,
        "registered_at": user.created_at,
    }


@router.get("/history")
def get_history(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    attempts = (
        db.query(Attempt)
        .filter(Attempt.user_id == user.id)
        .order_by(Attempt.completed_at.desc())
        .all()
    )
    return [
        {
            "attempt_id": a.id,
            "test_title": a.test.title,
            "score": a.score,
            "total": a.total,
            "percent": round(a.score / a.total * 100, 1) if a.total else 0,
            "completed_at": a.completed_at,
            "version_id": a.version_id,
        }
        for a in attempts
    ]
