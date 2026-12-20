from datetime import datetime
from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional


class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class SubjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: str = ""
    icon: str = "📘"
    color: str = "#b45309"


class SubjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    icon: Optional[str] = None
    color: Optional[str] = None


class SubjectOut(BaseModel):
    id: int
    name: str
    description: str
    icon: str
    color: str
    tests_count: int = 0

    class Config:
        from_attributes = True


class QuestionCreate(BaseModel):
    text: str
    options: List[str]
    correct_index: int


class TestCreate(BaseModel):
    title: str
    description: str = ""
    subject_id: Optional[int] = None
    questions: List[QuestionCreate]


class QuestionUpdateWithId(BaseModel):
    id: Optional[int] = None
    text: str
    options: List[str]
    correct_index: int


class TestUpdate(BaseModel):
    title: str
    description: str = ""
    subject_id: Optional[int] = None
    questions: List[QuestionUpdateWithId]
    note: str = ""


class TestVersionOut(BaseModel):
    id: int
    version_number: int
    note: str
    created_at: datetime
    questions_count: int = 0

    class Config:
        from_attributes = True


class SubmitAnswer(BaseModel):
    question_id: int
    selected_index: int


class SubmitTestRequest(BaseModel):
    test_id: int
    answers: List[SubmitAnswer]
