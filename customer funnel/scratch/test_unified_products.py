import psycopg2
import json

db_uri = "postgresql://shoptionadmin:DB%402026%21@shoption-call-trackdb.postgres.database.azure.com:5432/usereng_prod?sslmode=require"

conn = psycopg2.connect(db_uri)
cur = conn.cursor()

cur.execute("""
    SELECT id, user_id, anonymous_id, customer_name, customer_email, customer_phone, event_name, properties, created_at
    FROM events
    ORDER BY created_at DESC;
""")
rows = cur.fetchall()

# Step 1: Build item_code -> canonical item_name map
code_to_name = {}
code_to_details = {}

for r in rows:
    props = r[7] or {}
    if not isinstance(props, dict):
        continue
    
    code = str(props.get("item_code") or props.get("product_id") or props.get("item") or "").strip()
    name = str(props.get("item_name") or props.get("product_name") or props.get("name") or props.get("title") or "").strip()
    price = props.get("price") or props.get("rate") or props.get("cart_total") or 0
    brand = props.get("brand") or "GBRU"
    
    if code and name and not name.startswith("Product #"):
        if code not in code_to_name:
            code_to_name[code] = name
            code_to_details[code] = {
                "price": price,
                "brand": brand,
                "item_group": props.get("item_group") or "Agricultural Machinery"
            }
            
    # Check nested items
    items = props.get("items")
    if isinstance(items, list):
        for sub in items:
            if isinstance(sub, dict):
                sub_code = str(sub.get("item_code") or sub.get("product_id") or sub.get("item") or "").strip()
                sub_name = str(sub.get("item_name") or sub.get("product_name") or sub.get("name") or "").strip()
                if sub_code and sub_name and not sub_name.startswith("Product #"):
                    if sub_code not in code_to_name:
                        code_to_name[sub_code] = sub_name

print(f"Mapped {len(code_to_name)} item codes to canonical names.")
print("Sample mappings:")
for k in list(code_to_name.keys())[:15]:
    print(f" Code: {k} -> Name: '{code_to_name[k]}'")

# Step 2: Group events into products using unified canonical key
products_map = {}

for r in rows:
    props = r[7] or {}
    if not isinstance(props, dict):
        continue
    
    code = str(props.get("item_code") or props.get("product_id") or props.get("item") or "").strip()
    name = str(props.get("item_name") or props.get("product_name") or props.get("name") or props.get("title") or "").strip()
    
    # Resolve canonical name
    canonical_name = name
    if code and code in code_to_name:
        canonical_name = code_to_name[code]
    elif not canonical_name and code:
        canonical_name = f"Product #{code}"
        
    # Check nested items if top-level has no product info
    nested_products = []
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

    target_products = []
    if canonical_name:
        target_products.append((code or "N/A", canonical_name))
    else:
        target_products.extend(nested_products)
        
    for p_code, p_name in target_products:
        if not p_name:
            continue
        key = p_name.lower().strip()
        if key not in products_map:
            products_map[key] = {
                "item_code": p_code,
                "item_name": p_name,
                "price": props.get("price") or props.get("rate") or 0,
                "brand": props.get("brand") or "GBRU",
                "item_group": props.get("item_group") or "Agricultural Machinery",
                "total_events": 0,
                "events": {}
            }
        products_map[key]["total_events"] += 1
        ev_name = r[6]
        products_map[key]["events"][ev_name] = products_map[key]["events"].get(ev_name, 0) + 1

print(f"\nTotal Unified Products: {len(products_map)}")
print("-" * 80)
# Top 15 products by event count
sorted_products = sorted(products_map.values(), key=lambda x: x["total_events"], reverse=True)
for p in sorted_products[:15]:
    print(f"Code: {p['item_code']:<10} | Name: {p['item_name']:<65} | Events: {p['total_events']} | Breakdown: {p['events']}")

cur.close()
conn.close()
