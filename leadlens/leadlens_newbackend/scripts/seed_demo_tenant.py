"""
Seed script to create a Demo Tenant organization, database, Super Admin, Candidate, and Call Logs.
Allows instant testing via Postman.
"""
import asyncio
from datetime import datetime, timezone, timedelta
from sqlalchemy import select, text
from app.core.config import settings
from app.core.database import AsyncMasterSessionLocal, tenant_db_manager
from app.core.security import hash_password
from app.modules.registration.models import RegistrationRequest, RegistrationStatus
from app.modules.organizations.models import Organization, OrganizationStatus, TenantDatabase, ProvisioningStatus
from app.modules.organizations.service import get_database_provisioner
from app.modules.hierarchy.models import Designation, DesignationPermission, Permission, PermissionScope
from app.modules.tenant_users.models import User, UserRole, TenantUserStatus
from app.modules.call_sync.models import CallLog


async def seed_demo():
    print("Connecting to Master Database...")
    async with AsyncMasterSessionLocal() as master_session:
        # Check if demo org already exists
        stmt = select(Organization).where(Organization.org_code == "DEMO101")
        res = await master_session.execute(stmt)
        existing_org = res.scalar_one_or_none()

        if existing_org:
            print(f"Organization DEMO101 already exists (ID: {existing_org.id}).")
            org = existing_org
        else:
            print("Creating RegistrationRequest in Master DB...")
            reg_req = RegistrationRequest(
                org_name="LeadLens Demo Enterprise",
                legal_name="LeadLens Demo Pvt Ltd",
                business_type="Private Limited",
                industry="Software",
                gst_number="27ABCDE1234F1Z5",
                contact_name="Demo Super Admin",
                email="admin@demo.com",
                phone="+919876500000",
                status=RegistrationStatus.APPROVED,
            )
            master_session.add(reg_req)
            await master_session.flush()

            print("Creating DEMO101 organization in Master DB...")
            org = Organization(
                org_name=reg_req.org_name,
                legal_name=reg_req.legal_name,
                business_type=reg_req.business_type,
                industry=reg_req.industry,
                gst_number=reg_req.gst_number,
                org_code="DEMO101",
                webhook_secret="demo-secret-key-12345",
                status=OrganizationStatus.ACTIVE,
                registration_request_id=reg_req.id,
            )
            master_session.add(org)
            await master_session.flush()

            # Provision physical database
            provisioner = get_database_provisioner()
            print(f"Provisioning tenant database for org {org.id} ({org.org_code})...")
            db_server, db_name = await provisioner.provision_tenant_db(org.id, org.org_code)

            tenant_db_rec = TenantDatabase(
                organization_id=org.id,
                db_server=db_server,
                db_name=db_name,
                provisioning_status=ProvisioningStatus.READY,
            )
            master_session.add(tenant_db_rec)
            await master_session.commit()
            print(f"Database {db_name} provisioned and recorded successfully.")

        # Connect to tenant database to seed Super Admin, Candidate, and Call Logs
        tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(org.id, master_session)
        async with tenant_session:
            # Check or create Super Admin designation
            desig_stmt = select(Designation).where(Designation.title == "Super Admin")
            desig_res = await tenant_session.execute(desig_stmt)
            super_desig = desig_res.scalar_one_or_none()
            if not super_desig:
                super_desig = Designation(title="Super Admin", level=1)
                tenant_session.add(super_desig)
                await tenant_session.flush()

                # Grant all permissions to Super Admin
                perms = (await tenant_session.execute(select(Permission))).scalars().all()
                for p in perms:
                    tenant_session.add(
                        DesignationPermission(
                            designation_id=super_desig.id,
                            permission_key=p.key,
                            scope=PermissionScope.ALL,
                        )
                    )
                await tenant_session.flush()

            # Employee designation
            emp_desig_stmt = select(Designation).where(Designation.title == "Sales Executive")
            emp_desig_res = await tenant_session.execute(emp_desig_stmt)
            emp_desig = emp_desig_res.scalar_one_or_none()
            if not emp_desig:
                emp_desig = Designation(title="Sales Executive", level=5)
                tenant_session.add(emp_desig)
                await tenant_session.flush()

            # Super Admin User
            admin_stmt = select(User).where(User.email == "admin@demo.com")
            admin_res = await tenant_session.execute(admin_stmt)
            admin_user = admin_res.scalar_one_or_none()
            if not admin_user:
                print("Seeding Super Admin user: admin@demo.com / Admin@123456 ...")
                admin_user = User(
                    full_name="Demo Super Admin",
                    email="admin@demo.com",
                    phone="+919876500000",
                    password_hash=hash_password("Admin@123456"),
                    role=UserRole.SUPER_ADMIN,
                    status=TenantUserStatus.ACTIVE,
                    must_change_password=False,
                    designation_id=super_desig.id,
                    master_duration_hours=0,
                )
                tenant_session.add(admin_user)
                await tenant_session.flush()
            else:
                admin_user.password_hash = hash_password("Admin@123456")
                admin_user.status = TenantUserStatus.ACTIVE
                admin_user.must_change_password = False
                await tenant_session.flush()

            # Candidate User with master_duration_hours = 20
            cand_stmt = select(User).where(User.email == "candidate@demo.com")
            cand_res = await tenant_session.execute(cand_stmt)
            cand_user = cand_res.scalar_one_or_none()
            if not cand_user:
                print("Seeding Candidate user: candidate@demo.com with master_duration_hours=20 ...")
                cand_user = User(
                    full_name="John Candidate",
                    email="candidate@demo.com",
                    phone="+919876543210",
                    password_hash=hash_password("Candidate@123456"),
                    role=UserRole.EMPLOYEE,
                    status=TenantUserStatus.ACTIVE,
                    must_change_password=False,
                    designation_id=emp_desig.id,
                    reports_to_user_id=admin_user.id,
                    master_duration_hours=20,
                )
                tenant_session.add(cand_user)
                await tenant_session.flush()
            else:
                cand_user.master_duration_hours = 20
                await tenant_session.flush()

            # Check existing call logs
            log_stmt = select(CallLog).where(CallLog.user_id == cand_user.id)
            existing_logs = (await tenant_session.execute(log_stmt)).scalars().all()
            if not existing_logs:
                print("Seeding realistic sample call logs for candidate...")
                now = datetime.now(timezone.utc)
                calls = [
                    CallLog(
                        user_id=cand_user.id,
                        system_call_id="call-demo-001",
                        phone_number="+919820011221",
                        direction="outgoing",
                        status="completed",
                        duration_seconds=7200,  # 2.0 hours
                        call_timestamp=now - timedelta(days=2, hours=3),
                        call_source="manual",
                    ),
                    CallLog(
                        user_id=cand_user.id,
                        system_call_id="call-demo-002",
                        phone_number="+919820033445",
                        direction="incoming",
                        status="completed",
                        duration_seconds=5400,  # 1.5 hours
                        call_timestamp=now - timedelta(days=1, hours=5),
                        call_source="manual",
                    ),
                    CallLog(
                        user_id=cand_user.id,
                        system_call_id="call-demo-003",
                        phone_number="+919820055667",
                        direction="outgoing",
                        status="dropped",
                        duration_seconds=1800,  # 0.5 hours
                        call_timestamp=now - timedelta(hours=2),
                        call_source="manual",
                    ),
                    CallLog(
                        user_id=cand_user.id,
                        system_call_id="call-demo-004",
                        phone_number="+919820077889",
                        direction="outgoing",
                        status="no_answer",
                        duration_seconds=0,
                        call_timestamp=now - timedelta(minutes=45),
                        call_source="manual",
                    ),
                ]
                tenant_session.add_all(calls)
                await tenant_session.flush()

            await tenant_session.commit()
            print("\n" + "="*50)
            print("DEMO DATA SEEDED SUCCESSFULLY!")
            print(f"Organization Code : {org.org_code}")
            print(f"Super Admin Email : admin@demo.com")
            print(f"Super Admin Pwd   : Admin@123456")
            print(f"Candidate User ID : {cand_user.id}")
            print(f"Candidate Email   : candidate@demo.com")
            print(f"Master Duration   : 20 hours")
            print(f"Total Call Logs   : 4 calls (Talking time: 4.0 hours)")
            print("="*50 + "\n")


if __name__ == "__main__":
    asyncio.run(seed_demo())
