import secrets
import sys
from app.core.database import SessionLocal
from app.models.project import Project

def create_project(name: str = "gbru v2"):
    db = SessionLocal()
    try:
        existing = db.query(Project).filter(Project.name == name).first()
        if existing:
            print(f"[EXISTS] Project '{name}' found in database:")
            print(f"  ID: {existing.id}")
            print(f"  Name: {existing.name}")
            print(f"  API Key: {existing.api_key}")
            print("\nFrontend .env setting:")
            print(f"VITE_ANALYTICS_API_KEY={existing.api_key}")
            return existing

        api_key = f"pk_live_{secrets.token_hex(16)}"
        new_project = Project(name=name, api_key=api_key)
        db.add(new_project)
        db.commit()
        db.refresh(new_project)

        print(f"[SUCCESS] Created project '{name}'!")
        print(f"  ID: {new_project.id}")
        print(f"  Name: {new_project.name}")
        print(f"  API Key: {new_project.api_key}")
        print("\nFrontend .env setting:")
        print(f"VITE_ANALYTICS_API_KEY={new_project.api_key}")
        return new_project
    finally:
        db.close()

if __name__ == "__main__":
    project_name = sys.argv[1] if len(sys.argv) > 1 else "gbru v2"
    create_project(project_name)
