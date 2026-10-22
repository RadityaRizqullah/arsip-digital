"""
XLSX text extractor using openpyxl.
Reads all sheet cell values and concatenates non-empty ones.
"""

import io
import openpyxl


def extract_xlsx(file_bytes: bytes) -> dict:
    """
    Extract text from an XLSX byte blob.

    Returns:
        {
            "text": str,
            "sheet_count": int,
            "needs_ocr": False,
        }
    """
    wb = openpyxl.load_workbook(io.BytesIO(file_bytes), read_only=True, data_only=True)
    sheet_count = len(wb.sheetnames)
    rows_text: list[str] = []

    for sheetname in wb.sheetnames:
        ws = wb[sheetname]
        rows_text.append(f"=== Sheet: {sheetname} ===")
        for row in ws.iter_rows(values_only=True):
            cells = [str(c).strip() for c in row if c is not None and str(c).strip()]
            if cells:
                rows_text.append(" | ".join(cells))

    wb.close()

    return {
        "text": "\n".join(rows_text),
        "sheet_count": sheet_count,
        "needs_ocr": False,
    }
