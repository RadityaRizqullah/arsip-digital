"""
DOCX text extractor using python-docx.
"""

import io
from docx import Document


def extract_docx(file_bytes: bytes) -> dict:
    """
    Extract text from a DOCX byte blob.

    Returns:
        {
            "text": str,
            "paragraph_count": int,
            "needs_ocr": False,  # DOCX always has embedded text
        }
    """
    doc = Document(io.BytesIO(file_bytes))
    paragraphs = [p.text.strip() for p in doc.paragraphs if p.text.strip()]

    for table in doc.tables:
        for row in table.rows:
            for cell in row.cells:
                cell_text = cell.text.strip()
                if cell_text and cell_text not in paragraphs:
                    paragraphs.append(cell_text)

    full_text = "\n".join(paragraphs)

    return {
        "text": full_text,
        "paragraph_count": len(paragraphs),
        "needs_ocr": False,
    }
