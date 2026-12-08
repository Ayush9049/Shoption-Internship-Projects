import io
import csv
from typing import List, Dict, Any, Tuple
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from app.shared.exceptions import ValidationError


def normalize_header(header: Any) -> str:
    """Normalizes spreadsheet header strings to snake_case."""
    if header is None:
        return ""
    h = str(header).strip().lower()
    for ch in [" ", "-", "/", "\\", "."]:
        h = h.replace(ch, "_")
    while "__" in h:
        h = h.replace("__", "_")
    return h.strip("_")


def clean_cell_value(val: Any) -> Any:
    """Cleans spreadsheet cell values, trimming strings and stripping trailing .0 from phone/id floats."""
    if val is None:
        return None
    if isinstance(val, float):
        if val.is_integer():
            return int(val)
        return val
    if isinstance(val, str):
        s = val.strip()
        return s if s else None
    return val


def parse_tabular_file(file_bytes: bytes, filename: str) -> List[Dict[str, Any]]:
    """
    Parses an uploaded .xlsx, .xls, or .csv file into a list of normalized row dictionaries.
    Each returned dictionary includes a special '__row_number__' key (1-based sheet row index).
    Completely blank rows are ignored.
    """
    if not file_bytes:
        raise ValidationError("Uploaded file is empty.")

    fn_lower = filename.lower()
    rows_data: List[Dict[str, Any]] = []

    if fn_lower.endswith(".csv"):
        # Handle UTF-8 with BOM (Excel standard on Windows), plain UTF-8, and fallback to Latin-1
        text_content = None
        for enc in ["utf-8-sig", "utf-8", "latin-1"]:
            try:
                text_content = file_bytes.decode(enc)
                break
            except UnicodeDecodeError:
                continue

        if text_content is None:
            raise ValidationError("Unable to decode CSV file. Please ensure it is saved with UTF-8 encoding.")

        reader = csv.reader(io.StringIO(text_content))
        raw_rows = list(reader)
        if not raw_rows:
            return []

        headers = [normalize_header(h) for h in raw_rows[0]]
        for row_idx, row in enumerate(raw_rows[1:], start=2):
            if not any(cell.strip() for cell in row if isinstance(cell, str)):
                continue  # skip empty row
            row_dict: Dict[str, Any] = {"__row_number__": row_idx}
            for col_idx, h in enumerate(headers):
                if not h:
                    continue
                val = row[col_idx] if col_idx < len(row) else None
                row_dict[h] = clean_cell_value(val)
            rows_data.append(row_dict)

    elif fn_lower.endswith((".xlsx", ".xls")):
        try:
            wb = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True)
            ws = wb.active
        except Exception as e:
            raise ValidationError(f"Invalid Excel file format: {str(e)}")

        all_rows = list(ws.iter_rows(values_only=True))
        if not all_rows:
            return []

        headers = [normalize_header(h) for h in all_rows[0]]
        for row_idx, row in enumerate(all_rows[1:], start=2):
            if not any(cell is not None and str(cell).strip() != "" for cell in row):
                continue  # skip empty row
            row_dict = {"__row_number__": row_idx}
            for col_idx, h in enumerate(headers):
                if not h:
                    continue
                val = row[col_idx] if col_idx < len(row) else None
                row_dict[h] = clean_cell_value(val)
            rows_data.append(row_dict)
    else:
        raise ValidationError("Unsupported file format. Please upload an Excel (.xlsx) or CSV (.csv) file.")

    return rows_data


def generate_styled_excel_template(
    headers: List[str],
    sample_rows: List[List[Any]],
    sheet_name: str = "Template",
) -> bytes:
    """
    Builds a beautifully styled downloadable Excel template file.
    Includes dark navy header row, subtle borders, and auto-adjusted column widths.
    """
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = sheet_name

    # Header styles
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    header_fill = PatternFill(start_color="1E3A8A", end_color="1E3A8A", fill_type="solid")  # Navy Blue
    header_align = Alignment(horizontal="center", vertical="center", wrap_text=True)

    # Data styles
    data_font = Font(name="Calibri", size=10, color="000000")
    data_align = Alignment(horizontal="left", vertical="center")
    thin_border = Border(
        left=Side(style="thin", color="CBD5E1"),
        right=Side(style="thin", color="CBD5E1"),
        top=Side(style="thin", color="CBD5E1"),
        bottom=Side(style="thin", color="CBD5E1"),
    )

    # Write headers
    ws.append(headers)
    ws.row_dimensions[1].height = 28
    for col_num in range(1, len(headers) + 1):
        cell = ws.cell(row=1, column=col_num)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = header_align
        cell.border = thin_border

    # Write sample rows
    for row_data in sample_rows:
        ws.append(row_data)
        current_row = ws.max_row
        ws.row_dimensions[current_row].height = 22
        for col_num in range(1, len(row_data) + 1):
            cell = ws.cell(row=current_row, column=col_num)
            cell.font = data_font
            cell.alignment = data_align
            cell.border = thin_border

    # Auto-fit column widths
    for col in ws.columns:
        col_letter = get_column_letter(col[0].column)
        max_len = 0
        for cell in col:
            val_str = str(cell.value or "")
            if len(val_str) > max_len:
                max_len = len(val_str)
        ws.column_dimensions[col_letter].width = max(max_len + 5, 16)

    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    return output.getvalue()
