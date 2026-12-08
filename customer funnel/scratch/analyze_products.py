import psycopg2
import json

db_uri = "postgresql://shoptionadmin:DB%402026%21@shoption-call-trackdb.postgres.database.azure.com:5432/usereng_prod?sslmode=require"

conn = psycopg2.connect(db_uri)
cur = conn.cursor()

cur.execute("""
    SELECT id, event_name, properties, created_at
    FROM events
    ORDER BY created_at DESC;
""")
rows = cur.fetchall()
print(f"Total events in DB: {len(rows)}")

products_map = {}

def extract_products(props):
    if not isinstance(props, dict):
        return
    
    # Direct properties
    name = props.get("item_name") or props.get("product_name") or props.get("name") or props.get("title")
    code = props.get("item_code") or props.get("product_id") or props.get("item")
    price = props.get("price") or props.get("rate") or props.get("cart_total") or 0
    brand = props.get("brand") or "GBRU"
    
    if name or code:
        key = str(name or code).strip()
        if key not in products_map:
            products_map[key] = {
                "item_code": str(code or "N/A"),
                "item_name": str(name or f"Product #{code}"),
                "price": price,
                "brand": brand,
                "count": 1,
                "events": {props.get("event_name", "unknown"): 1}
            }
        else:
            products_map[key]["count"] += 1

    # Nested items
    items = props.get("items")
    if isinstance(items, list):
        for item in items:
            if isinstance(item, dict):
                sub_name = item.get("item_name") or item.get("product_name") or item.get("name")
                sub_code = item.get("item_code") or item.get("product_id") or item.get("item")
                sub_price = item.get("price") or item.get("rate") or 0
                if sub_name or sub_code:
                    key = str(sub_name or sub_code).strip()
                    if key not in products_map:
                        products_map[key] = {
                            "item_code": str(sub_code or "N/A"),
                            "item_name": str(sub_name or f"Product #{sub_code}"),
                            "price": sub_price,
                            "brand": brand,
                            "count": 1,
                            "events": {props.get("event_name", "unknown"): 1}
                        }
                    else:
                        products_map[key]["count"] += 1

for r in rows:
    props = r[2] or {}
    if isinstance(props, dict):
        props['event_name'] = r[1]
    extract_products(props)

print(f"\nUnique Products Extracted: {len(products_map)}")
print("-" * 80)
for k, v in list(products_map.items())[:25]:
    print(f"Key: '{k}' | Code: {v['item_code']} | Name: '{v['item_name']}' | Price: {v['price']} | Event Count: {v['count']}")

cur.close()
conn.close()
