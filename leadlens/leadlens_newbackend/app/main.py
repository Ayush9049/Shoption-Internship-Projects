import logging
import os
import sys
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.database import MasterBase, master_engine, tenant_db_manager
from app.modules.auth.router import router as auth_router
import app.modules.autodialer.models
import app.modules.auth.models
from app.modules.hierarchy.router import router as hierarchy_router
from app.modules.owner_portal.router import router as owner_router
from app.modules.registration.router import router as registration_router
from app.modules.setup.router import router as setup_router
from app.modules.tenant_users.onboarding import router as onboarding_router, candidate_api_router
import app.modules.payment_flow.models
import app.modules.coupons.models
import app.modules.referrals.models
from app.modules.payment_flow.router import router as payment_flow_router
from app.modules.coupons.router import router as coupons_router
from app.modules.referrals.router import router as referrals_router
from app.modules.call_sync.router import router as call_sync_router
from app.modules.payment_flow.service import seed_plans_and_pricing, seed_public_plans_if_needed
from app.shared.exceptions import DomainException, domain_exception_handler

# Configure logging format
logging.basicConfig(
    level=logging.INFO if not settings.DEBUG else logging.DEBUG,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logging.getLogger("aiosqlite").setLevel(logging.WARNING)
logger = logging.getLogger("leadlens")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Application lifecycle context manager.
    Handles startup table creation (for local dev) and shutdown cleanup.
    """
    logger.info("Initializing LeadLens Master Database schema...")
    async with master_engine.begin() as conn:
        await conn.run_sync(MasterBase.metadata.create_all)

        # Automatic schema column migration for Master database tables (e.g. newly added columns in SQLite/Dev)
        from sqlalchemy import text
        is_master_sqlite = "sqlite" in str(master_engine.url).lower()
        master_columns_to_add = [
            ("plans", "gst_rate_id", "INTEGER", "INTEGER"),
            ("plans", "tag", "VARCHAR(100)", "VARCHAR(100)"),
            ("plans", "short_description", "VARCHAR(255)", "VARCHAR(255)"),
            ("plans", "icon", "VARCHAR(255)", "VARCHAR(255)"),
            ("plans", "status", "VARCHAR(50) DEFAULT 'published'", "VARCHAR(50) DEFAULT 'published'"),
            ("plans", "currency", "VARCHAR(10) DEFAULT 'INR'", "VARCHAR(10) DEFAULT 'INR'"),
            ("plans", "updated_at", "TIMESTAMP", "TIMESTAMP"),
            ("organizations", "verification_status", "VARCHAR(50) DEFAULT 'verified'", "VARCHAR(50) DEFAULT 'verified'"),
            ("organizations", "plan_assignment_locked", "BOOLEAN DEFAULT FALSE", "BOOLEAN DEFAULT 0"),
            ("organizations", "is_verified", "BOOLEAN DEFAULT TRUE", "BOOLEAN DEFAULT 1"),
            ("organizations", "verified_at", "TIMESTAMP", "TIMESTAMP"),
            ("organizations", "verified_by", "INTEGER", "INTEGER"),
            ("organizations", "rejection_reason", "TEXT", "TEXT"),
            ("organizations", "rejected_at", "TIMESTAMP", "TIMESTAMP"),
            ("organizations", "rejected_by", "INTEGER", "INTEGER"),
            ("user_directory", "password_set", "BOOLEAN DEFAULT TRUE", "BOOLEAN DEFAULT 1"),
        ]
        for table, col, pg_type, sqlite_type in master_columns_to_add:
            ddl = (
                f"ALTER TABLE {table} ADD COLUMN {col} {sqlite_type};"
                if is_master_sqlite
                else f"ALTER TABLE {table} ADD COLUMN IF NOT EXISTS {col} {pg_type};"
            )
            try:
                await conn.execute(text(ddl))
            except Exception:
                pass

    logger.info("Master Database initialization complete.")

    # Seed initial owner user if table is empty
    from sqlalchemy import select, func
    from app.core.database import AsyncMasterSessionLocal
    from app.core.security import hash_password
    from app.modules.owner_portal.models import OwnerUser, OwnerRole

    async with AsyncMasterSessionLocal() as session:
        result = await session.execute(select(func.count(OwnerUser.id)))
        count = result.scalar() or 0
        if count == 0:
            logger.info("Seeding initial Owner User (owner@leadlens.io)...")
            initial_owner = OwnerUser(
                name="System Owner",
                email="owner@leadlens.io",
                password_hash=hash_password("password123"),
                role=OwnerRole.OWNER,
            )
            session.add(initial_owner)
            await session.commit()
            logger.info("Initial Owner User created successfully.")

        # Seed plans and pricing catalog in Master DB
        logger.info("Seeding plans and pricing catalog...")
        await seed_plans_and_pricing(session)
        await seed_public_plans_if_needed(session)
        logger.info("Plans and pricing catalog seeding complete.")

        # Automatic schema migration for tenant databases (e.g. nullable session_id for manual calls)
        if not os.environ.get("TESTING") and "pytest" not in sys.modules:
            try:
                from app.modules.organizations.models import TenantDatabase, ProvisioningStatus
                from sqlalchemy import text
                t_stmt = select(TenantDatabase).where(TenantDatabase.provisioning_status == ProvisioningStatus.READY)
                t_result = await session.execute(t_stmt)
                ready_tenant_dbs = list(t_result.scalars().all())

                for t_db in ready_tenant_dbs:
                    try:
                        sm = tenant_db_manager.get_tenant_sessionmaker(t_db.db_server, t_db.db_name)
                        engine = sm.kw.get("bind")

                        from app.core.database import TenantBase
                        import app.modules.tenant_users.models  # noqa: F401
                        import app.modules.hierarchy.models  # noqa: F401
                        import app.modules.call_sync.models  # noqa: F401
                        import app.modules.autodialer.models  # noqa: F401
                        import app.modules.master_settings.models  # noqa: F401
                        import app.modules.whatsapp.models  # noqa: F401

                        # Ensure all TenantBase tables exist in tenant DB
                        if engine:
                            try:
                                async with engine.begin() as conn:
                                    await conn.run_sync(TenantBase.metadata.create_all)
                            except Exception as create_err:
                                logger.debug(f"TenantBase.metadata.create_all for {t_db.db_name}: {create_err}")

                        is_sqlite = engine and "sqlite" in str(engine.url).lower()

                        # Columns to ensure in existing tenant tables
                        columns_to_add = [
                            ("users", "company_phone", "VARCHAR(50)", "VARCHAR(50)"),
                            ("users", "personal_phone", "VARCHAR(50)", "VARCHAR(50)"),
                            ("users", "custom_watch_users_enabled", "BOOLEAN DEFAULT FALSE", "BOOLEAN DEFAULT 0"),
                            ("call_logs", "disposition", "VARCHAR(50)", "VARCHAR(50)"),
                            ("call_logs", "notes", "TEXT", "TEXT"),
                            ("crm_campaigns", "auto_dial_delay_seconds", "INTEGER DEFAULT 5", "INTEGER DEFAULT 5"),
                            ("crm_campaigns", "wrap_up_timeout_seconds", "INTEGER DEFAULT 30", "INTEGER DEFAULT 30"),
                            ("crm_campaigns", "allow_manual_skip", "BOOLEAN DEFAULT TRUE", "BOOLEAN DEFAULT 1"),
                            ("autodialer_master_settings", "auto_dial_delay_seconds", "INTEGER DEFAULT 5", "INTEGER DEFAULT 5"),
                            ("autodialer_master_settings", "wrap_up_timeout_seconds", "INTEGER DEFAULT 30", "INTEGER DEFAULT 30"),
                            ("autodialer_master_settings", "allow_manual_skip", "BOOLEAN DEFAULT TRUE", "BOOLEAN DEFAULT 1"),
                            ("whatsapp_campaigns", "delivered_count", "INTEGER DEFAULT 0", "INTEGER DEFAULT 0"),
                            ("whatsapp_campaigns", "read_count", "INTEGER DEFAULT 0", "INTEGER DEFAULT 0"),
                            ("whatsapp_recipients", "delivered_at", "TIMESTAMP", "TIMESTAMP"),
                            ("whatsapp_recipients", "read_at", "TIMESTAMP", "TIMESTAMP"),
                        ]

                        for table, col, pg_type, sqlite_type in columns_to_add:
                            if is_sqlite:
                                ddl = f"ALTER TABLE {table} ADD COLUMN {col} {sqlite_type};"
                            else:
                                ddl = f"ALTER TABLE {table} ADD COLUMN IF NOT EXISTS {col} {pg_type};"
                            try:
                                async with engine.begin() as conn:
                                    await conn.execute(text(ddl))
                            except Exception:
                                # Ignored if column already exists (e.g. SQLite duplicate column) or table not present
                                pass

                        # Optional: nullable session_id if table exists
                        try:
                            async with engine.begin() as conn:
                                if not is_sqlite:
                                    await conn.execute(text("ALTER TABLE IF EXISTS crm_call_logs ALTER COLUMN session_id DROP NOT NULL;"))
                        except Exception:
                            pass

                        logger.info(f"Verified schema migrations on tenant DB: {t_db.db_name}")

                    except Exception as t_err:
                        logger.debug(f"Schema check for {t_db.db_name}: {t_err}")
            except Exception as mig_err:
                logger.warning(f"Tenant schema startup migration warning: {mig_err}")


    # Start automated WhatsApp campaign background worker
    import asyncio
    stop_scheduler = asyncio.Event()

    async def whatsapp_scheduler_worker():
        from sqlalchemy import select
        from app.core.database import AsyncMasterSessionLocal, tenant_db_manager
        from app.modules.organizations.models import TenantDatabase, ProvisioningStatus
        from app.modules.whatsapp.service import check_and_run_due_campaigns, poll_and_sync_tenant_receipts

        cycle_count = 0
        while not stop_scheduler.is_set():
            cycle_count += 1
            try:
                ready_dbs = []
                async with AsyncMasterSessionLocal() as master_session:
                    stmt = select(TenantDatabase.db_server, TenantDatabase.db_name).where(TenantDatabase.provisioning_status == ProvisioningStatus.READY)
                    result = await master_session.execute(stmt)
                    ready_dbs = list(result.all())

                for db_server, db_name in ready_dbs:
                    try:
                        sessionmaker = tenant_db_manager.get_tenant_sessionmaker(db_server, db_name)
                        async with sessionmaker() as t_session:
                            count = await check_and_run_due_campaigns(t_session)
                            if count > 0:
                                logger.info(f"WhatsApp scheduler executed {count} due campaign(s) for Org DB {db_name}.")
                            
                            # Periodically poll delivery and read receipts from tenant-configured URL (every 2 cycles = ~30s)
                            if cycle_count % 2 == 1:
                                try:
                                    await poll_and_sync_tenant_receipts(t_session)
                                except Exception as p_err:
                                    logger.debug(f"Receipt polling debug for {db_name}: {p_err}")
                    except Exception as db_err:
                        logger.error(f"Error checking WhatsApp campaigns for {db_name}: {db_err}")
            except Exception as e:
                logger.error(f"WhatsApp scheduler worker loop error: {e}")
            try:
                await asyncio.wait_for(stop_scheduler.wait(), timeout=15.0)
            except asyncio.TimeoutError:
                pass

    worker_task = None
    if not os.environ.get("TESTING") and "pytest" not in sys.modules:
        worker_task = asyncio.create_task(whatsapp_scheduler_worker())
        logger.info("Automated WhatsApp schedule worker launched (15s polling).")
    else:
        logger.info("Skipping WhatsApp scheduler background worker in test environment.")

    yield

    logger.info("Shutting down LeadLens application...")
    stop_scheduler.set()
    if worker_task:
        worker_task.cancel()
        try:
            await worker_task
        except (asyncio.CancelledError, Exception):
            pass

    await tenant_db_manager.close_all()
    await master_engine.dispose()
    logger.info("Cleanup completed cleanly.")


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="LeadLens Bridge-Model Multi-Tenant Backend API",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

from app.modules.session.router import router as session_router
from app.modules.dashboard.router import router as dashboard_router
from app.modules.autodialer.router import router as autodialer_router
from app.modules.master_settings.router import router as master_settings_router
from app.modules.crm_stages.router import router as crm_stages_router
from app.modules.employee_insights.router import router as employee_insights_router
from app.modules.calling_analytics.router import router as calling_analytics_router
from app.modules.whatsapp import models as _whatsapp_models
from app.modules.whatsapp.router import router as whatsapp_router
from app.shared.exceptions import (
    DomainException,
    domain_exception_handler,
    http_exception_handler,
    validation_exception_handler,
)
from starlette.exceptions import HTTPException as StarletteHTTPException
from fastapi.exceptions import RequestValidationError

# Configure CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register custom exception handlers
app.add_exception_handler(DomainException, domain_exception_handler)
app.add_exception_handler(StarletteHTTPException, http_exception_handler)
app.add_exception_handler(RequestValidationError, validation_exception_handler)

# Include module routers
app.include_router(registration_router)
app.include_router(owner_router)
app.include_router(auth_router)
app.include_router(setup_router)
app.include_router(hierarchy_router)
app.include_router(onboarding_router)
app.include_router(candidate_api_router)
app.include_router(payment_flow_router)
app.include_router(call_sync_router)
app.include_router(session_router)
app.include_router(dashboard_router)
app.include_router(autodialer_router)
app.include_router(master_settings_router)
app.include_router(crm_stages_router)
app.include_router(employee_insights_router)
app.include_router(calling_analytics_router)
app.include_router(whatsapp_router)
app.include_router(coupons_router)
app.include_router(referrals_router)

from app.modules.tenant_users.onboarding import search_users_route
app.add_api_route(
    "/users",
    search_users_route,
    methods=["GET"],
    tags=["Tenant User Onboarding"],
    include_in_schema=False,
)

# Mount /api/v1/whatsapp/webhook aliases for Meta Cloud API callbacks
from app.modules.whatsapp.router import (
    meta_webhook_verification_endpoint,
    meta_webhook_receipts_endpoint,
)
app.add_api_route(
    "/api/v1/whatsapp/webhook/{org_identifier}",
    meta_webhook_verification_endpoint,
    methods=["GET"],
    tags=["WhatsApp Webhook"],
)
app.add_api_route(
    "/api/v1/whatsapp/webhook",
    meta_webhook_verification_endpoint,
    methods=["GET"],
    tags=["WhatsApp Webhook"],
)
app.add_api_route(
    "/api/v1/whatsapp/webhook/{org_identifier}",
    meta_webhook_receipts_endpoint,
    methods=["POST"],
    tags=["WhatsApp Webhook"],
)
app.add_api_route(
    "/api/v1/whatsapp/webhook",
    meta_webhook_receipts_endpoint,
    methods=["POST"],
    tags=["WhatsApp Webhook"],
)

# Mount static files directories if local directory exists
import os
from fastapi.staticfiles import StaticFiles

if os.path.exists("uploads/recordings"):
    app.mount("/recordings", StaticFiles(directory="uploads/recordings"), name="recordings")

os.makedirs("uploads/plan-icons", exist_ok=True)
if os.path.exists("uploads"):
    app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")


@app.get("/health", tags=["System"])
async def health_check():
    """Health check endpoint for container probes."""
    return {"status": "ok", "app": settings.APP_NAME}
