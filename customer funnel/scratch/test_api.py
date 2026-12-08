from app.core.database import SessionLocal
from app.api.products import search_products, get_product_events

db = SessionLocal()

print("--- Testing search_products (empty query) ---")
res = search_products(q="", project_id=1, db=db)
data = res["message"]["data"]["data"]
total = res["message"]["data"]["total_count"]
print(f"Total Unified Products Found: {total}")
for p in data[:5]:
    print(f" - [{p['item_code']}] {p['item_name']} (Total Events: {p['total_funnel_events']}, Price: {p['price']})")

print("\n--- Testing search_products (query = 'solar') ---")
res_solar = search_products(q="solar", project_id=1, db=db)
solar_data = res_solar["message"]["data"]["data"]
print(f"Matching products for 'solar': {len(solar_data)}")
for p in solar_data[:5]:
    print(f" - [{p['item_code']}] {p['item_name']}")

if solar_data:
    first_p = solar_data[0]
    print(f"\n--- Testing get_product_events for [{first_p['item_code']}] {first_p['item_name']} ---")
    ev_res = get_product_events(item_code=first_p['item_code'], item_name=first_p['item_name'], project_id=1, db=db)
    print(f"Fetched {ev_res['total']} events for product.")
    if ev_res['data']:
        first_ev = ev_res['data'][0]
        print(f"Sample Event: ID={first_ev['id']}, Event='{first_ev['event_name']}', Customer='{first_ev['customer_name']}'")

db.close()
