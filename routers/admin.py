from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import Test, TestVersion, Question, User, Subject
from schemas import TestCreate, TestUpdate
from auth import get_admin_user
from versioning import create_version

router = APIRouter(prefix="/admin", tags=["Администрирование"])


@router.post("/tests")
def create_test(
    payload: TestCreate,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db),
):
    if not payload.questions:
        raise HTTPException(400, "Тест должен содержать хотя бы один вопрос")
    if payload.subject_id is not None:
        if not db.query(Subject).filter(Subject.id == payload.subject_id).first():
            raise HTTPException(400, "Указанная дисциплина не существует")
    for q in payload.questions:
        if q.correct_index < 0 or q.correct_index >= len(q.options):
            raise HTTPException(400, f"correct_index вне диапазона для вопроса: {q.text}")

    test = Test(
        title=payload.title,
        description=payload.description,
        subject_id=payload.subject_id,
    )
    db.add(test)
    db.flush()
    create_version(
        db, test,
        [{"text": q.text, "options": q.options, "correct_index": q.correct_index} for q in payload.questions],
        note="Начальная версия",
    )
    db.commit()
    db.refresh(test)
    return {
        "id": test.id,
        "title": test.title,
        "subject_id": test.subject_id,
        "questions_count": len(payload.questions),
        "version_number": test.current_version.version_number,
    }


@router.get("/tests")
def list_all_tests(
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db),
):
    tests = db.query(Test).all()
    return [
        {
            "id": t.id,
            "title": t.title,
            "description": t.description,
            "subject": t.subject.name if t.subject else None,
            "subject_id": t.subject_id,
            "questions_count": len(t.current_version.questions) if t.current_version else 0,
            "version_number": t.current_version.version_number if t.current_version else 0,
            "versions_count": len(t.versions),
            "created_at": t.created_at,
        }
        for t in tests
    ]


@router.get("/tests/{test_id}")
def get_test_for_edit(
    test_id: int,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db),
):
    test = db.query(Test).filter(Test.id == test_id).first()
    if not test:
        raise HTTPException(404, "Тест не найден")
    ver = test.current_version
    return {
        "id": test.id,
        "title": test.title,
        "description": test.description,
        "subject_id": test.subject_id,
        "version_id": ver.id if ver else None,
        "version_number": ver.version_number if ver else 0,
        "questions": [
            {"id": q.id, "text": q.text, "options": q.options, "correct_index": q.correct_index}
            for q in (ver.questions if ver else [])
        ],
    }


@router.put("/tests/{test_id}")
def update_test(
    test_id: int,
    payload: TestUpdate,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db),
):
    test = db.query(Test).filter(Test.id == test_id).first()
    if not test:
        raise HTTPException(404, "Тест не найден")
    if not payload.questions:
        raise HTTPException(400, "Тест должен содержать хотя бы один вопрос")
    if payload.subject_id is not None:
        if not db.query(Subject).filter(Subject.id == payload.subject_id).first():
            raise HTTPException(400, "Указанная дисциплина не существует")
    for q in payload.questions:
        if q.correct_index < 0 or q.correct_index >= len(q.options):
            raise HTTPException(400, f"correct_index вне диапазона для вопроса: {q.text}")

    test.title = payload.title
    test.description = payload.description
    test.subject_id = payload.subject_id

    ver = create_version(
        db, test,
        [{"text": q.text, "options": q.options, "correct_index": q.correct_index} for q in payload.questions],
        note=payload.note or "",
    )
    db.commit()
    db.refresh(test)
    return {
        "id": test.id,
        "title": test.title,
        "subject_id": test.subject_id,
        "questions_count": len(payload.questions),
        "version_number": ver.version_number,
    }


@router.get("/tests/{test_id}/versions")
def list_versions(
    test_id: int,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db),
):
    test = db.query(Test).filter(Test.id == test_id).first()
    if not test:
        raise HTTPException(404, "Тест не найден")
    return [
        {
            "id": v.id,
            "version_number": v.version_number,
            "note": v.note,
            "created_at": v.created_at,
            "questions_count": len(v.questions),
            "is_current": v.id == test.current_version_id,
        }
        for v in test.versions
    ]


@router.get("/versions/{version_id}")
def get_version(
    version_id: int,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db),
):
    v = db.query(TestVersion).filter(TestVersion.id == version_id).first()
    if not v:
        raise HTTPException(404, "Версия не найдена")
    return {
        "id": v.id,
        "test_id": v.test_id,
        "version_number": v.version_number,
        "note": v.note,
        "created_at": v.created_at,
        "questions": [
            {"id": q.id, "text": q.text, "options": q.options, "correct_index": q.correct_index}
            for q in v.questions
        ],
    }


@router.post("/tests/{test_id}/versions/{version_id}/restore")
def restore_version(
    test_id: int,
    version_id: int,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db),
):
    test = db.query(Test).filter(Test.id == test_id).first()
    if not test:
        raise HTTPException(404, "Тест не найден")
    v = db.query(TestVersion).filter(
        TestVersion.id == version_id, TestVersion.test_id == test_id
    ).first()
    if not v:
        raise HTTPException(404, "Версия не найдена")
    create_version(
        db, test,
        [{"text": q.text, "options": q.options, "correct_index": q.correct_index} for q in v.questions],
        note=f"Восстановлено из версии {v.version_number}",
    )
    db.commit()
    db.refresh(test)
    return {"ok": True, "version_number": test.current_version.version_number}


@router.delete("/tests/{test_id}")
def delete_test(
    test_id: int,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db),
):
    test = db.query(Test).filter(Test.id == test_id).first()
    if not test:
        raise HTTPException(404, "Тест не найден")
    test.current_version_id = None
    db.flush()
    db.delete(test)
    db.commit()
    return {"ok": True}


@router.post("/users/{user_id}/make-admin")
def make_admin(
    user_id: int,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(404, "Пользователь не найден")
    user.is_admin = True
    db.commit()
    return {"ok": True, "email": user.email}
