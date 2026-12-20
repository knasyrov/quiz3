from datetime import datetime
from sqlalchemy import String, Integer, ForeignKey, DateTime, Boolean, JSON, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from database import Base


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String, unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String)
    is_admin: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    attempts: Mapped[list["Attempt"]] = relationship(back_populates="user")


class Subject(Base):
    __tablename__ = "subjects"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String, unique=True, index=True)
    description: Mapped[str] = mapped_column(String, default="")
    icon: Mapped[str] = mapped_column(String, default="📘")
    color: Mapped[str] = mapped_column(String, default="#b45309")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    tests: Mapped[list["Test"]] = relationship(back_populates="subject")


class Test(Base):
    __tablename__ = "tests"
    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String)
    description: Mapped[str] = mapped_column(String, default="")
    subject_id: Mapped[int | None] = mapped_column(ForeignKey("subjects.id"), nullable=True)
    current_version_id: Mapped[int | None] = mapped_column(
        ForeignKey("test_versions.id", use_alter=True, name="fk_test_current_version"),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    subject: Mapped["Subject | None"] = relationship(back_populates="tests")
    versions: Mapped[list["TestVersion"]] = relationship(
        back_populates="test",
        foreign_keys="TestVersion.test_id",
        cascade="all, delete-orphan",
        order_by="TestVersion.version_number",
    )
    current_version: Mapped["TestVersion | None"] = relationship(
        foreign_keys=[current_version_id], post_update=True
    )
    attempts: Mapped[list["Attempt"]] = relationship(
        back_populates="test", cascade="all, delete-orphan"
    )


class TestVersion(Base):
    __tablename__ = "test_versions"
    id: Mapped[int] = mapped_column(primary_key=True)
    test_id: Mapped[int] = mapped_column(ForeignKey("tests.id"))
    version_number: Mapped[int] = mapped_column(Integer)
    note: Mapped[str] = mapped_column(String, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    test: Mapped["Test"] = relationship(back_populates="versions", foreign_keys=[test_id])
    questions: Mapped[list["Question"]] = relationship(
        back_populates="version", cascade="all, delete-orphan"
    )
    attempts: Mapped[list["Attempt"]] = relationship(back_populates="version")


class Question(Base):
    __tablename__ = "questions"
    id: Mapped[int] = mapped_column(primary_key=True)
    version_id: Mapped[int] = mapped_column(ForeignKey("test_versions.id"))
    text: Mapped[str] = mapped_column(Text)
    options: Mapped[list] = mapped_column(JSON)
    correct_index: Mapped[int] = mapped_column(Integer)
    version: Mapped["TestVersion"] = relationship(back_populates="questions")


class Attempt(Base):
    __tablename__ = "attempts"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    test_id: Mapped[int] = mapped_column(ForeignKey("tests.id"))
    version_id: Mapped[int | None] = mapped_column(ForeignKey("test_versions.id"), nullable=True)
    score: Mapped[int] = mapped_column(Integer)
    total: Mapped[int] = mapped_column(Integer)
    answers: Mapped[dict] = mapped_column(JSON)
    completed_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    user: Mapped["User"] = relationship(back_populates="attempts")
    test: Mapped["Test"] = relationship(back_populates="attempts")
    version: Mapped["TestVersion | None"] = relationship(back_populates="attempts")
