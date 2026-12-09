"""Deterministic python-docx parser for `.docx` resumes with table and layout diagnostics."""

from __future__ import annotations

import io
import math

from docx import Document

from app.core.exceptions import ValidationServiceError
from app.services.parsers.base import (
    DocumentParser,
    LayoutMetrics,
    ParsedResume,
    count_bullets,
    detect_contact_flags,
    extract_sections,
)


class DocxDocumentParser(DocumentParser):
    """Extracts paragraphs, tables, sections, and layout metrics from DOCX bytes."""

    mime_type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

    def parse(self, data: bytes) -> ParsedResume:
        if not data or not data.startswith(b"PK\x03\x04"):
            raise ValidationServiceError(
                "Invalid DOCX ZIP archive signature", code="INVALID_FILE_TYPE"
            )

        try:
            doc = Document(io.BytesIO(data))
        except Exception as exc:
            raise ValidationServiceError(
                f"Failed to parse DOCX document: {type(exc).__name__}",
                code="INVALID_FILE_TYPE",
            ) from exc

        lines: list[str] = []
        for para in doc.paragraphs:
            text = para.text.strip()
            if text:
                lines.append(text)

        table_count = len(doc.tables)
        for table in doc.tables:
            for row in table.rows:
                row_cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                if row_cells:
                    lines.append(" | ".join(dict.fromkeys(row_cells)))

        raw_text = "\n".join(lines).strip()
        words = raw_text.split()
        estimated_pages = max(1, math.ceil(len(words) / 450)) if words else 1

        warnings: list[str] = []
        if table_count > 0:
            warnings.append(
                f"Detected {table_count} table(s); Word tables can distort text parsing in ATS."
            )
        if not raw_text:
            warnings.append("DOCX contains no extractable paragraph or table text.")

        layout_metrics = LayoutMetrics(
            pageCount=estimated_pages,
            isMultiColumn=False,
            isImageOnly=len(raw_text) < 25,
            textLength=len(raw_text),
            wordCount=len(words),
            bulletCount=count_bullets(raw_text),
            avgCharsPerPage=round(len(raw_text) / estimated_pages, 2),
            tableCount=table_count,
            readabilityWarnings=warnings,
        )

        return ParsedResume(
            rawText=raw_text,
            mimeType=self.mime_type,
            sections=extract_sections(raw_text),
            contactFlags=detect_contact_flags(raw_text),
            layoutMetrics=layout_metrics,
        )
