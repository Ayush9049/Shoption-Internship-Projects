import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json(
        { detail: 'No file uploaded. Please select a .csv or .xlsx file.' },
        { status: 400 }
      );
    }

    const filename = (file.name || '').toLowerCase();
    if (!filename.endsWith('.csv') && !filename.endsWith('.xlsx') && !filename.endsWith('.xls')) {
      return NextResponse.json(
        { detail: 'Unsupported file format. Please upload a .csv or .xlsx file.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return NextResponse.json(
        { detail: 'The uploaded spreadsheet appears to be empty.' },
        { status: 400 }
      );
    }

    const worksheet = workbook.Sheets[firstSheetName];
    // Read raw rows so .xlsx files retain the actual unformatted numeric cell values
    const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet, {
      raw: true,
      defval: '',
    });

    if (!rawRows || rawRows.length === 0) {
      return NextResponse.json(
        { detail: 'No data rows found in the uploaded spreadsheet.' },
        { status: 400 }
      );
    }

    // Normalize column headers
    const rawKeys = Object.keys(rawRows[0] || {});
    const keyMap: Record<string, string> = {};
    for (const k of rawKeys) {
      keyMap[k.trim().toLowerCase()] = k;
    }

    // Detect Name column
    const nameCandidates = ['name', 'customer name', 'customer_name', 'full name', 'fullname'];
    let nameKey: string | null = null;
    for (const cand of nameCandidates) {
      if (keyMap[cand]) {
        nameKey = keyMap[cand];
        break;
      }
    }

    // Detect Phone column
    const phoneCandidates = [
      'phone',
      'phone_number',
      'phone number',
      'mobile',
      'mobile number',
      'mobile_number',
      'contact',
      'contact number',
    ];
    let phoneKey: string | null = null;
    for (const cand of phoneCandidates) {
      if (keyMap[cand]) {
        phoneKey = keyMap[cand];
        break;
      }
    }

    if (!phoneKey) {
      return NextResponse.json(
        {
          detail:
            "Could not find a 'phone' or 'mobile' column in the uploaded sheet. Please ensure one of the columns is named 'phone' or 'mobile'.",
        },
        { status: 400 }
      );
    }

    // Extra columns for template variables (excluding name and phone)
    const extraKeys = rawKeys.filter((k) => k !== nameKey && k !== phoneKey);

    const parsedContacts: Array<{
      name: string;
      phone: string;
      variables: string[];
    }> = [];
    const seenPhones = new Set<string>();

    for (const row of rawRows) {
      let rawPhone = String(row[phoneKey] || '').trim();
      if (!rawPhone || rawPhone.toLowerCase() === 'nan') continue;

      let rawName = nameKey ? String(row[nameKey] || '').trim() : '';
      if (!rawName || rawName.toLowerCase() === 'nan') {
        rawName = 'Customer';
      }

      // Handle scientific notation from Excel (e.g. 9.19877E+11 or 9.87654e+09)
      if (/[eE][+-]?\d+/.test(rawPhone)) {
        const numVal = Number(rawPhone);
        if (!isNaN(numVal) && isFinite(numVal)) {
          rawPhone = BigInt(Math.round(numVal)).toString();
        }
      }

      // Clean phone: keep digits only
      let cleanPhone = rawPhone.replace(/\D/g, '');

      // Strip leading 0 if longer than 10 digits
      if (cleanPhone.startsWith('0') && cleanPhone.length > 10) {
        cleanPhone = cleanPhone.slice(1);
      }

      // Prepend India country code 91 if exactly 10 digits
      if (cleanPhone.length === 10) {
        cleanPhone = '91' + cleanPhone;
      }

      // Must be at least 10 digits
      if (cleanPhone.length < 10) continue;

      // Deduplication check: key on phone + name so dummy/test contacts sharing numbers aren't dropped
      const dedupKey = `${cleanPhone}__${rawName.toLowerCase()}`;
      if (seenPhones.has(dedupKey)) continue;
      seenPhones.add(dedupKey);

      // Extract variables in extra column order
      const variables = extraKeys.map((k) => {
        const val = String(row[k] || '').trim();
        return val.toLowerCase() === 'nan' ? '' : val;
      });

      parsedContacts.push({
        name: rawName,
        phone: cleanPhone,
        variables,
      });
    }

    return NextResponse.json(parsedContacts);
  } catch (error: any) {
    console.error('Error parsing uploaded contacts file:', error);
    return NextResponse.json(
      { detail: error.message || 'Failed to process spreadsheet file' },
      { status: 500 }
    );
  }
}
