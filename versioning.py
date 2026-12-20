from datetime import datetime
from sqlalchemy.orm import Session
from models import Test, TestVersion, Question


def create_version(db: Session, test: Test, questions_data: list[dict], note: str = "") -> TestVersion:
    """Создаёт новую версию теста со снимком вопросов. Возвращает её."""
    last_num = (
        db.query(TestVersion.version_number)
        .filter(TestVersion.test_id == test.id)
        .order_by(TestVersion.version_number.desc())
        .first()
    )
    next_num = (last_num[0] if last_num else 0) + 1
    ver = TestVersion(test_id=test.id, version_number=next_num, note=note or "")
    db.add(ver)
    db.flush()
    for q in questions_data:
        db.add(Question(
            version_id=ver.id,
            text=q["text"],
            options=q["options"],
            correct_index=q["correct_index"],
        ))
    test.current_version_id = ver.id
    db.flush()
    return ver


def questions_of(test: Test):
    """Вопросы текущей версии теста."""
    return test.current_version.questions if test.current_version else []
