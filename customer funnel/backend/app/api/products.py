from typing import Any
from fastapi import APIRouter, Query, Body, Depends
from sqlalchemy.orm import Session
from sqlalchemy import cast, String

from app.core.database import get_db
from app.models.event import Event

router = APIRouter(prefix="/api/products", tags=["products"])


def _build_unified_products(events: list[Event]) -> list[dict[str, Any]]:
    # Step 1: Map item_code -> canonical item_name
    code_to_name: dict[str, str] = {}
    code_to_details: dict[str, dict[str, Any]] = {}

    for ev in events:
        props = ev.properties or {}
        if not isinstance(props, dict):
            continue

        code = str(props.get("item_code") or props.get("product_id") or props.get("item") or "").strip()
        name = str(props.get("item_name") or props.get("product_name") or props.get("name") or props.get("title") or "").strip()
        price = props.get("price") or props.get("rate") or props.get("cart_total") or 0
        brand = props.get("brand") or "GBRU"
        item_group = props.get("item_group") or "Agricultural Machinery"

        if code and name and not name.startswith("Product #"):
            if code not in code_to_name:
                code_to_name[code] = name
                code_to_details[code] = {
                    "price": price,
                    "brand": brand,
                    "item_group": item_group,
                    "image": props.get("custom_image_1") or props.get("image") or "/files/mini_tiller_7hp.png"
                }

        items = props.get("items")
        if isinstance(items, list):
            for sub in items:
                if isinstance(sub, dict):
                    sub_code = str(sub.get("item_code") or sub.get("product_id") or sub.get("item") or "").strip()
                    sub_name = str(sub.get("item_name") or sub.get("product_name") or sub.get("name") or "").strip()
                    if sub_code and sub_name and not sub_name.startswith("Product #"):
                        if sub_code not in code_to_name:
                            code_to_name[sub_code] = sub_name

    # Step 2: Aggregate into products_map
    products_map: dict[str, dict[str, Any]] = {}

    for ev in events:
        props = ev.properties or {}
        if not isinstance(props, dict):
            continue

        code = str(props.get("item_code") or props.get("product_id") or props.get("item") or "").strip()
        name = str(props.get("item_name") or props.get("product_name") or props.get("name") or props.get("title") or "").strip()

        canonical_name = name
        if code and code in code_to_name:
            canonical_name = code_to_name[code]
        elif not canonical_name and code:
            canonical_name = f"Product #{code}"

        nested_products: list[tuple[str, str]] = []
        if not canonical_name:
            items = props.get("items")
            if isinstance(items, list):
                for sub in items:
                    if isinstance(sub, dict):
                        sub_code = str(sub.get("item_code") or sub.get("product_id") or sub.get("item") or "").strip()
                        sub_name = str(sub.get("item_name") or sub.get("product_name") or sub.get("name") or "").strip()
                        if sub_code and sub_code in code_to_name:
                            nested_products.append((sub_code, code_to_name[sub_code]))
                        elif sub_name or sub_code:
                            nested_products.append((sub_code or "N/A", sub_name or f"Product #{sub_code}"))

        target_products: list[tuple[str, str]] = []
        if canonical_name:
            target_products.append((code or "N/A", canonical_name))
        else:
            target_products.extend(nested_products)

        for p_code, p_name in target_products:
            if not p_name:
                continue
            key = p_name.lower().strip()
            details = code_to_details.get(p_code, {})
            price = props.get("price") or props.get("rate") or details.get("price") or 0
            brand = props.get("brand") or details.get("brand") or "GBRU"
            item_group = props.get("item_group") or details.get("item_group") or "Agricultural Machinery"
            image = props.get("custom_image_1") or props.get("image") or details.get("image") or "/files/mini_tiller_7hp.png"

            if key not in products_map:
                products_map[key] = {
                    "item_code": p_code,
                    "item_name": p_name,
                    "custom_image_1": image,
                    "price": price,
                    "item_group": item_group,
                    "brand": brand,
                    "total_funnel_events": 1,
                }
            else:
                products_map[key]["total_funnel_events"] += 1

    return list(products_map.values())


@router.get("")
def search_products(
    q: str = Query(default=""),
    project_id: int = Query(default=1),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    events = db.query(Event).filter(Event.project_id == project_id).all()
    all_products = _build_unified_products(events)

    query_str = q.strip().lower()
    if query_str:
        matched = [
            p for p in all_products
            if query_str in p["item_name"].lower()
            or query_str in p["item_code"].lower()
            or query_str in p["item_group"].lower()
            or query_str in p["brand"].lower()
        ]
    else:
        matched = sorted(all_products, key=lambda x: x["total_funnel_events"], reverse=True)

    if not matched:
        return {
            "message": {
                "status": True,
                "message": "No product found in funnel entries",
                "data": {
                    "data": [],
                    "total_count": 0
                }
            }
        }

    return {
        "message": {
            "status": True,
            "data": {
                "data": matched,
                "total_count": len(matched)
            }
        }
    }


@router.get("/events")
def get_product_events(
    item_code: str = Query(default=""),
    item_name: str = Query(default=""),
    project_id: int = Query(default=1),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    query = db.query(Event).filter(Event.project_id == project_id)

    code_clean = item_code.strip()
    name_clean = item_name.strip()

    if code_clean or name_clean:
        conditions = []
        if code_clean and code_clean != "N/A":
            conditions.append(cast(Event.properties, String).ilike(f"%{code_clean}%"))
        if name_clean:
            conditions.append(cast(Event.properties, String).ilike(f"%{name_clean}%"))
        
        if conditions:
            from sqlalchemy import or_
            query = query.filter(or_(*conditions))

    events = query.order_by(Event.created_at.desc()).limit(2000).all()

    return {
        "data": [
            {
                "id": ev.id,
                "project_id": ev.project_id,
                "user_id": ev.user_id,
                "anonymous_id": ev.anonymous_id,
                "customer_name": ev.customer_name,
                "customer_email": ev.customer_email,
                "customer_phone": ev.customer_phone,
                "event_name": ev.event_name,
                "properties": ev.properties,
                "created_at": ev.created_at.isoformat() if ev.created_at else None,
            }
            for ev in events
        ],
        "total": len(events),
    }


@router.post("/details")
def get_product_details(
    payload: dict[str, Any] = Body(...),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    item_name = str(payload.get("item_name") or payload.get("item_code") or "GBRU Industrial Mini Tiller 7HP").strip()

    pattern = f"%{item_name}%"
    event = (
        db.query(Event)
        .filter(cast(Event.properties, String).ilike(pattern))
        .order_by(Event.created_at.desc())
        .first()
    )

    props = (event.properties if event else {}) or {}

    actual_item_name = props.get("item_name") or props.get("product_name") or item_name
    item_code = props.get("item_code") or props.get("product_id") or "24529"
    price = props.get("price") or props.get("cart_value") or 28500
    brand = props.get("brand") or "GBRU"
    item_group = props.get("item_group") or "Agricultural Machinery"

    return {
        "message": {
            "status": True,
            "message": "Item details fetched successfully",
            "data": {
                "item_code": item_code,
                "item_name": actual_item_name,
                "item_group": item_group,
                "brand": brand,
                "stock_uom": "Nos",
                "moq": 1,
                "mrp": price + 6500 if isinstance(price, (int, float)) else 35000,
                "price": price,
                "full_payment_amount": price,
                "booking_payment_amount": 3000,
                "cod_value": price,
                "in_stock": True,
                "stock_qty": 15,
                "image": props.get("custom_image_1") or props.get("image") or "/files/mini_tiller_7hp.png",
                "image_urls": [props.get("custom_image_1") or props.get("image") or "/files/mini_tiller_7hp.png"],
                "video_url": "https://www.youtube.com/watch?v=example",
                "website_description": f"<p>{actual_item_name} recorded in funnel activities.</p>",
                "specifications": [
                    {"title": "Engine Power", "value": "7 HP"},
                    {"title": "Fuel Type", "value": "Petrol"}
                ],
                "features": [
                    "Recorded in live funnel activity stream"
                ],
                "warranty_details": "1 Year Manufacturer Warranty"
            }
        }
    }

