"""Запуск: python seed.py"""
from database import SessionLocal, engine, Base
from models import User, Subject, Test
from auth import hash_password
from versioning import create_version

Base.metadata.create_all(bind=engine)
db = SessionLocal()

if not db.query(User).filter(User.email == "admin@test.ru").first():
    db.add(User(email="admin@test.ru", hashed_password=hash_password("admin123"), is_admin=True))
    print("Админ создан: admin@test.ru / admin123")

if not db.query(User).filter(User.email == "student@test.ru").first():
    db.add(User(email="student@test.ru", hashed_password=hash_password("student123"), is_admin=False))
    print("Студент создан: student@test.ru / student123")

SUBJECTS = [
    {"name": "Математика", "description": "Алгебра, геометрия, начала анализа", "icon": "∑", "color": "#b45309"},
    {"name": "Русский язык", "description": "Орфография, пунктуация, культура речи", "icon": "Аб", "color": "#b91c1c"},
    {"name": "Физика", "description": "Механика, термодинамика, электричество", "icon": "⚛", "color": "#0891b2"},
    {"name": "История", "description": "История России и всеобщая история", "icon": "🏛", "color": "#92400e"},
    {"name": "Информатика", "description": "Алгоритмы, программирование, ИКТ", "icon": "💻", "color": "#7c3aed"},
]

subject_map = {}
for s in SUBJECTS:
    existing = db.query(Subject).filter(Subject.name == s["name"]).first()
    if existing:
        subject_map[s["name"]] = existing
    else:
        subj = Subject(**s)
        db.add(subj)
        db.flush()
        subject_map[s["name"]] = subj
        print(f"Дисциплина добавлена: {s['name']}")

if not db.query(Test).filter(Test.title == "Математика — 9 класс (базовый уровень)").first():
    test = Test(
        title="Математика — 9 класс (базовый уровень)",
        description="Тест по стандартам РФ. 10 вопросов, один правильный ответ.",
        subject_id=subject_map["Математика"].id,
    )
    db.add(test)
    db.flush()
    qs = [
        {"text": r"Вычислите значение выражения: $3^2 + 4^2$", "options": ["7", "12", "25", "49"], "correct_index": 2},
        {"text": r"Решите уравнение: $2x - 8 = 0$", "options": ["$x = 2$", "$x = 4$", "$x = -4$", "$x = 8$"], "correct_index": 1},
        {"text": r"Чему равна сумма углов треугольника?", "options": [r"$90^\circ$", r"$180^\circ$", r"$270^\circ$", r"$360^\circ$"], "correct_index": 1},
        {"text": r"Упростите выражение: $(a + b)^2 - (a - b)^2$", "options": ["$2ab$", "$4ab$", "$2a^2 + 2b^2$", "$0$"], "correct_index": 1},
        {"text": r"Найдите значение функции $f(x) = x^2 - 3$ при $x = -2$", "options": ["$1$", "$-1$", "$7$", "$-7$"], "correct_index": 0},
        {"text": r"Какое из чисел является иррациональным?", "options": [r"$\sqrt{4}$", r"$\sqrt{9}$", r"$\sqrt{2}$", "$0.5$"], "correct_index": 2},
        {"text": r"Решите неравенство: $3x + 2 > 8$", "options": ["$x > 2$", "$x < 2$", r"$x > \frac{10}{3}$", r"$x < \frac{10}{3}$"], "correct_index": 0},
        {"text": r"Чему равна площадь круга радиуса $3$? ($\pi \approx 3.14$)", "options": [r"$6\pi$", r"$9\pi$", r"$3\pi$", r"$12\pi$"], "correct_index": 1},
        {"text": r"В арифметической прогрессии $a_1 = 2$, $d = 3$. Найдите $a_5$.", "options": ["$11$", "$14$", "$17$", "$20$"], "correct_index": 1},
        {"text": r"Сколько решений имеет система: $x + y = 5$, $x - y = 1$?", "options": ["$0$", "$1$", "$2$", "бесконечно много"], "correct_index": 1},
    ]
    create_version(db, test, qs, note="Начальная версия")
    print("Тест по математике добавлен (v1).")

if not db.query(Test).filter(Test.title == "Русский язык — орфография").first():
    test = Test(
        title="Русский язык — орфография",
        description="Проверка базовых правил орфографии.",
        subject_id=subject_map["Русский язык"].id,
    )
    db.add(test)
    db.flush()
    qs = [
        {"text": "В каком слове пишется «нн»?", "options": ["кованый", "серебряный", "кожаный", "ветреный"], "correct_index": 1},
        {"text": "В каком слове пишется «ъ»?", "options": ["с…езд", "с…ел", "с…ёмка", "об…явление"], "correct_index": 0},
        {"text": "Как пишется: «(не)смотря на усталость»?", "options": ["не смотря", "несмотря", "не-смотря", "нисмотря"], "correct_index": 1},
    ]
    create_version(db, test, qs, note="Начальная версия")
    print("Тест по русскому языку добавлен (v1).")

db.commit()
db.close()
print("Готово.")
