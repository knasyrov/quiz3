from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import Subject, Test, User
from schemas import SubjectCreate, SubjectUpdate
from auth import get_admin_user

router = APIRouter(prefix="/subjects", tags=["Дисциплины"])


def _to_dict(s: Subject, tests_count: int = 0) -> dict:
    return {
        "id": s.id,
        "name": s.name,
        "description": s.description,
        "icon": s.icon,
        "color": s.color,
        "tests_count": tests_count,
    }


@router.get("")
def list_subjects(db: Session = Depends(get_db)):
    subjects = db.query(Subject).order_by(Subject.name).all()
    result = []
    for s in subjects:
        count = db.query(Test).filter(Test.subject_id == s.id).count()
        result.append(_to_dict(s, count))
    return result


@router.get("/{subject_id}")
def get_subject(subject_id: int, db: Session = Depends(get_db)):
    s = db.query(Subject).filter(Subject.id == subject_id).first()
    if not s:
        raise HTTPException(404, "Дисциплина не найдена")
    count = db.query(Test).filter(Test.subject_id == s.id).count()
    return _to_dict(s, count)


@router.post("", status_code=201)
def create_subject(
    payload: SubjectCreate,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db),
):
    if db.query(Subject).filter(Subject.name == payload.name).first():
        raise HTTPException(400, "Дисциплина с таким названием уже существует")
    s = Subject(**payload.model_dump())
    db.add(s)
    db.commit()
    db.refresh(s)
    return _to_dict(s, 0)


@router.patch("/{subject_id}")
def update_subject(
    subject_id: int,
    payload: SubjectUpdate,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db),
):
    s = db.query(Subject).filter(Subject.id == subject_id).first()
    if not s:
        raise HTTPException(404, "Дисциплина не найдена")
    data = payload.model_dump(exclude_unset=True)
    if "name" in data:
        dup = db.query(Subject).filter(
            Subject.name == data["name"], Subject.id != subject_id
        ).first()
        if dup:
            raise HTTPException(400, "Дисциплина с таким названием уже существует")
    for k, v in data.items():
        setattr(s, k, v)
    db.commit()
    db.refresh(s)
    count = db.query(Test).filter(Test.subject_id == s.id).count()
    return _to_dict(s, count)


@router.delete("/{subject_id}")
def delete_subject(
    subject_id: int,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db),
):
    s = db.query(Subject).filter(Subject.id == subject_id).first()
    if not s:
        raise HTTPException(404, "Дисциплина не найдена")
    db.query(Test).filter(Test.subject_id == s.id).update({Test.subject_id: None})
    db.delete(s)
    db.commit()
    return {"ok": True}
