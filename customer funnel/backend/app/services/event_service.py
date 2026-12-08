from datetime import datetime, timedelta, UTC

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.event import Event
from app.models.project import Project
from app.models.user import User
from app.schemas.event import EventListResponse, EventTrackRequest


from sqlalchemy import cast, String

class EventService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def _ensure_user_record(self, external_user_id: str) -> User:
        user = (
            self.db.query(User)
            .filter(User.external_user_id == external_user_id)
            .one_or_none()
        )

        if user is None:
            user = User(external_user_id=external_user_id)
            self.db.add(user)
            self.db.flush()

        return user

    def track_event(self, payload: EventTrackRequest) -> Event:
        print("EVENT RECEIVED", payload.model_dump())

        project = (
            self.db.query(Project)
            .filter(Project.api_key == payload.api_key)
            .first()
        )

        if not project:
            raise HTTPException(
                status_code=404,
                detail="Invalid API Key"
            )

        if payload.user_id:
            self._ensure_user_record(payload.user_id)

        print(
            "TRACKED EVENT:",
            payload.user_id,
            payload.event_name,
            payload.timestamp,
        )

        event = Event(
            project_id=project.id,
            user_id=payload.user_id,
            anonymous_id=payload.anonymous_id,
            customer_name=payload.customer_name,
            customer_email=payload.customer_email,
            customer_phone=payload.customer_phone,
            event_name=payload.event_name,
            properties=payload.properties or {},
            created_at=payload.timestamp,
        )

        self.db.add(event)
        self.db.commit()
        self.db.refresh(event)

        print(
            "CREATED_AT_DEBUG",
            event.created_at,
            "TZINFO:",
            event.created_at.tzinfo,
            "TYPE:",
            type(event.created_at),
        )

        print(
            "EVENT STORED",
            {
                "id": event.id,
                "event_name": event.event_name,
                "project_id": event.project_id,
            },
        )

        return event

    def list_events(
        self,
        project_id: int,
        page: int = 1,
        page_size: int = 20,
        user_id: str | None = None,
        event_name: str | None = None,
        days: int = 30,
        search: str | None = None,
        user_type: str | None = None,
    ) -> EventListResponse:

        start_date = datetime.now(UTC) - timedelta(days=days)

        query = (
            self.db.query(Event)
            .filter(Event.project_id == project_id)
            .filter(Event.created_at >= start_date)
        )

        if user_id:
            query = query.filter(Event.user_id == user_id)

        if event_name:
            query = query.filter(Event.event_name == event_name)

        if user_type == "logged_in":
            query = query.filter(Event.user_id.isnot(None))
        elif user_type == "anonymous":
            query = query.filter(Event.user_id.is_(None))

        if search:
            pattern = f"%{search.strip()}%"
            query = query.filter(
                (Event.customer_name.ilike(pattern)) |
                (Event.customer_email.ilike(pattern)) |
                (Event.customer_phone.ilike(pattern)) |
                (Event.user_id.ilike(pattern)) |
                (Event.anonymous_id.ilike(pattern)) |
                (Event.event_name.ilike(pattern)) |
                (cast(Event.properties, String).ilike(pattern))
            )

        total = query.count()

        offset = (page - 1) * page_size

        events = (
            query.order_by(Event.created_at.desc())
            .offset(offset)
            .limit(page_size)
            .all()
        )

        total_pages = max(
            (total + page_size - 1) // page_size,
            1 if total else 0
        )

        return EventListResponse(
            data=events,
            page=page,
            page_size=page_size,
            total=total,
            total_pages=total_pages,
        )