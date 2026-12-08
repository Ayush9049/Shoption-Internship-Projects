import secrets
import sys
from app.core.database import SessionLocal
from app.models.project import Project

def regenerate_key(name: str = "GBRU Website"):
    db = SessionLocal()
    try:
        project = db.query(Project).filter(Project.name == name).first()
        if not project:
            print(f"[ERROR] Project '{name}' not found.")
            return None

        new_key = f"pk_live_{secrets.token_hex(16)}"
        project.api_key = new_key
        db.commit()
        db.refresh(project)

        print(f"[SUCCESS] Regenerated API Key for '{name}' (ID: {project.id}):")
        print(f"  New API Key: {project.api_key}")
        return project
    finally:
        db.close()

if __name__ == "__main__":
    project_name = sys.argv[1] if len(sys.argv) > 1 else "GBRU Website"
    regenerate_key(project_name)
