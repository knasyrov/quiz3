from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from database import engine, Base
from routers import auth as auth_router
from routers import tests as tests_router
from routers import cabinet as cabinet_router
from routers import admin as admin_router
from routers import subjects as subjects_router
from routers import uploads as uploads_router

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Математический тест — 9 класс")

app.include_router(auth_router.router)
app.include_router(subjects_router.router)
app.include_router(tests_router.router)
app.include_router(cabinet_router.router)
app.include_router(admin_router.router)
app.include_router(uploads_router.router)

app.mount("/static", StaticFiles(directory="static"), name="static")


@app.get("/", include_in_schema=False)
def index():
    return FileResponse("static/index.html")


@app.get("/test/{test_id}", include_in_schema=False)
def test_page(test_id: int):
    return FileResponse("static/test.html")


@app.get("/admin", include_in_schema=False)
def admin_page():
    return FileResponse("static/admin.html")


@app.get("/admin/test/{test_id}", include_in_schema=False)
def admin_test_edit_page(test_id: int):
    return FileResponse("static/admin_test.html")


@app.get("/health", tags=["Служебные"])
def health():
    return {"status": "ok"}
