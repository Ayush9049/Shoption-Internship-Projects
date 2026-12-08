from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.analytics import router as analytics_router
from app.api.events import router as events_router
from app.api.projects import router as projects_router
from app.core.config import settings
from app.core.database import Base, engine
from app.models import event, user, project
from app.utils.seed import seed_live_project_data
from app.api import auth

from app.api.products import router as products_router

app = FastAPI(title=settings.app_name, version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # for now (debug mode)
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(events_router)
app.include_router(analytics_router)
app.include_router(projects_router)
app.include_router(products_router)
app.include_router(auth.router)


@app.api_route("/", methods=["GET", "HEAD"])
def root() -> dict[str, str]:
    return {"status": "ok"}


@app.on_event("startup")
def on_startup() -> None:
    if settings.app_env == "development" and settings.auto_create_tables:
        Base.metadata.create_all(bind=engine)
        from app.core.database import SessionLocal
        with SessionLocal() as db:
            seed_live_project_data(db)


@app.api_route("/health", methods=["GET", "HEAD"])
def health():
    return {"status": "ok"}


@app.get("/test")
def test():
    return {"ok": True}


@app.get("/debug/verify")
def debug_verify(token: str):
    from app.services.jwt_service import verify_token
    try:
        payload = verify_token(token)
        return {"success": True, "payload": payload}
    except Exception as e:
        return {"success": False, "error": str(e)}


@app.get("/debug/roundtrip")
def debug_roundtrip():
    from app.services.jwt_service import create_access_token, verify_token
    token = create_access_token(user_id="test", email="test@test.com", role="admin")
    try:
        payload = verify_token(token)
        return {"created_token": token, "success": True, "payload": payload}
    except Exception as e:
        return {"created_token": token, "success": False, "error": str(e)}
