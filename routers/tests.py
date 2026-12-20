from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from database import get_db
from models import Test, Attempt, User
from schemas import SubmitTestRequest
from auth import get_current_user
from versioning import questions_of

router = APIRouter(prefix="/tests", tags=["Тесты"])


def _test_brief(t: Test) -> dict:
    return {
        "id": t.id,
        "title": t.title,
        "description": t.description,
        "subject": (
            {"id": t.subject.id, "name": t.subject.name, "icon": t.subject.icon, "color": t.subject.color}
            if t.subject else None
        ),
        "version_number": t.current_version.version_number if t.current_version else 0,
    }


@router.get("")
def list_tests(
    subject_id: Optional[int] = Query(None, description="Фильтр по дисциплине"),
    db: Session = Depends(get_db),
):
    q = db.query(Test)
    if subject_id is not None:
        q = q.filter(Test.subject_id == subject_id)
    return [_test_brief(t) for t in q.all()]


@router.get("/{test_id}")
def get_test(test_id: int, db: Session = Depends(get_db)):
    test = db.query(Test).filter(Test.id == test_id).first()
    if not test:
        raise HTTPException(404, "Тест не найден")
    qs = questions_of(test)
    return {
        **_test_brief(test),
        "questions": [
            {"id": q.id, "text": q.text, "options": q.options}
            for q in qs
        ],
    }


@router.post("/submit")
def submit_test(
    payload: SubmitTestRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    test = db.query(Test).filter(Test.id == payload.test_id).first()
    if not test:
        raise HTTPException(404, "Тест не найден")
    qs = questions_of(test)
    correct_map = {q.id: q.correct_index for q in qs}
    score = 0
    answer_dict = {}
    for ans in payload.answers:
        answer_dict[str(ans.question_id)] = ans.selected_index
        if correct_map.get(ans.question_id) == ans.selected_index:
            score += 1
    attempt = Attempt(
        user_id=user.id,
        test_id=test.id,
        version_id=test.current_version_id,
        score=score,
        total=len(qs),
        answers=answer_dict,
    )
    db.add(attempt)
    db.commit()
    db.refresh(attempt)
    return {
        "attempt_id": attempt.id,
        "version_id": test.current_version_id,
        "score": score,
        "total": len(qs),
        "percent": round(score / len(qs) * 100, 1) if qs else 0,
    }
