from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.commutes import router as commutes_router
from app.api.v1.locations import router as locations_router
from app.api.v1.pmpml import router as pmpml_router
from app.api.v1.routes import router as routes_router
from app.core.config import get_settings
from app.db.database import Base, engine
from app.models import location as _location_models  # noqa: F401
from app.models import pmpml as _pmpml_models  # noqa: F401
from app.models import transport as _transport_models  # noqa: F401


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(locations_router)
app.include_router(routes_router)
app.include_router(commutes_router)
app.include_router(pmpml_router)


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": settings.app_name, "version": settings.app_version}
