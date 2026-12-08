import sqlite3
import json
import sys
import datetime
import random
import os

def main():
    raw_input = ""
    if len(sys.argv) >= 2:
        raw_input = sys.argv[1]
    else:
        raw_input = sys.stdin.read()

    if not raw_input.strip():
        print(json.dumps({'is_subsequent': False, 'error': 'No payload provided'}))
        return

    try:
        payload = json.loads(raw_input)
    except Exception as e:
        print(json.dumps({'is_subsequent': False, 'error': str(e)}))
        return

    email = (payload.get('email') or '').strip().lower()
    org_id = payload.get('organization_id') or payload.get('org_id')

    db_path = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../../../LeadLens-Backend-Enterprise-version/master.db'))
    if not os.path.exists(db_path):
        # Fallback check
        alt_path = 'e:/Coding/Shoption/LeadLens-Backend-Enterprise-version/master.db'
        if os.path.exists(alt_path):
            db_path = alt_path
        else:
            print(json.dumps({'is_subsequent': False, 'error': 'Database not found'}))
            return

    conn = sqlite3.connect(db_path)
    c = conn.cursor()

    org = None
    if org_id:
        try:
            c.execute('SELECT id, org_name, org_code, verification_status, is_verified FROM organizations WHERE id = ?', (int(org_id),))
            org = c.fetchone()
        except:
            pass

    if not org and email:
        c.execute('''
            SELECT o.id, o.org_name, o.org_code, o.verification_status, o.is_verified 
            FROM organizations o
            JOIN user_directory u ON u.organization_id = o.id
            WHERE LOWER(u.email) = ?
        ''', (email,))
        org = c.fetchone()

    if not org and email:
        # Fallback to registration_requests
        c.execute('''
            SELECT o.id, o.org_name, o.org_code, o.verification_status, o.is_verified 
            FROM organizations o
            JOIN registration_requests r ON r.id = o.registration_request_id
            WHERE LOWER(r.email) = ?
        ''', (email,))
        org = c.fetchone()

    if not org:
        conn.close()
        print(json.dumps({'is_subsequent': False, 'reason': 'organization_not_found'}))
        return

    org_id, org_name, org_code, v_status, is_verified = org
    is_already_verified = bool(is_verified) or (str(v_status or '').lower() == 'verified')

    if not is_already_verified:
        conn.close()
        # Organization exists but is not yet verified -> must go for first-time verification
        print(json.dumps({
            'is_subsequent': False, 
            'reason': 'awaiting_initial_verification',
            'organization_id': org_id,
            'verification_status': v_status,
            'is_verified': False
        }))
        return

    # ORGANIZATION IS ALREADY VERIFIED!
    # Process subsequent purchase directly: activate immediately and bypass owner verification!
    now = datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S.%f')
    invoice_no = f"INV-{datetime.datetime.now().strftime('%Y%m')}-{random.randint(10000, 99999)}"
    amount = float(payload.get('amount') or 0.0)

    # 1. Record payment
    c.execute('''
        INSERT INTO payments (organization_id, subscription_id, amount, gateway, status, paid_at, invoice_no, created_at)
        VALUES (?, NULL, ?, 'mock', 'success', ?, ?, ?)
    ''', (org_id, amount, now, invoice_no, now))

    # 2. Add or update plan quotas
    items = payload.get('items') or []
    for item in items:
        p_id = item.get('plan_id')
        qty = int(item.get('quantity') or 1)
        if not p_id:
            continue
        c.execute('SELECT id, allocated_seats FROM organization_plan_quotas WHERE organization_id = ? AND plan_id = ?', (org_id, p_id))
        existing_quota = c.fetchone()
        if existing_quota:
            new_seats = existing_quota[1] + qty
            c.execute('UPDATE organization_plan_quotas SET allocated_seats = ?, updated_at = ? WHERE id = ?', (new_seats, now, existing_quota[0]))
        else:
            c.execute('INSERT INTO organization_plan_quotas (organization_id, plan_id, allocated_seats, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', (org_id, p_id, qty, now, now))

    conn.commit()
    conn.close()

    print(json.dumps({
        'is_subsequent': True,
        'organization_id': org_id,
        'org_code': org_code,
        'invoice_no': invoice_no,
        'amount_paid': amount,
        'status': 'success',
        'verification_status': 'verified',
        'is_verified': True,
        'plan_assignment_locked': False,
        'message': 'Purchase successful. Your additional plan has been activated immediately without requiring owner verification.'
    }))

if __name__ == '__main__':
    main()
