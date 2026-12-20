import os
import uuid
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from auth import get_admin_user
from models import User

router = APIRouter(prefix="/uploads", tags=["Загрузка файлов"])

UPLOAD_DIR = os.path.join("static", "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

ALLOWED = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/gif": ".gif",
    "image/webp": ".webp",
}
MAX_SIZE = 5 * 1024 * 1024  # 5 МБ


@router.post("/image")
async def upload_image(
    file: UploadFile = File(...),
    admin: User = Depends(get_admin_user),
):
    if file.content_type not in ALLOWED:
        raise HTTPException(415, "Только JPEG, PNG, GIF или WebP")
    content = await file.read()
    if len(content) > MAX_SIZE:
        raise HTTPException(413, "Файл больше 5 МБ")
    ext = ALLOWED[file.content_type]
    name = f"{uuid.uuid4().hex}{ext}"
    path = os.path.join(UPLOAD_DIR, name)
    with open(path, "wb") as f:
        f.write(content)
    return {"url": f"/static/uploads/{name}"}
