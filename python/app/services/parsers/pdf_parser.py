"""Deterministic PyMuPDF PDF parser with multi-column and scanned image-only detection."""

from __future__ import annotations

import pymupdf

from app.core.exceptions import ValidationServiceError
from app.services.parsers.base import (
    DocumentParser,
    LayoutMetrics,
    ParsedResume,
    count_bullets,
    detect_contact_flags,
    extract_sections,
)


def _blocks_overlap_vertically(a: tuple[float, float], b: tuple[float, float]) -> bool:
    top = max(a[0], b[0])
    bottom = min(a[1], b[1])
    min_height = min(max(1.0, a[1] - a[0]), max(1.0, b[1] - b[0]))
    return (bottom - top) > 0.25 * min_height


def _detect_page_multicolumn(blocks: list[tuple], page_width: float) -> bool:
    """Return True if non-header left and right text blocks occupy overlapping vertical rows."""
    if page_width <= 0:
        return False

    midpoint = page_width * 0.5
    left_blocks: list[tuple[float, float]] = []
    right_blocks: list[tuple[float, float]] = []

    for block in blocks:
        if len(block) < 7 or block[6] != 0:
            continue
        x0, y0, x1, y1, text = block[0], block[1], block[2], block[3], str(block[4]).strip()
        if len(text) < 12:
            continue
        block_width = x1 - x0
        if block_width > page_width * 0.62:
            continue
        if x1 <= midpoint + page_width * 0.03:
            left_blocks.append((y0, y1))
        elif x0 >= midpoint - page_width * 0.03:
            right_blocks.append((y0, y1))

    if not left_blocks or not right_blocks:
        return False

    overlap_pairs = sum(
        1 for lb in left_blocks if any(_blocks_overlap_vertically(lb, rb) for rb in right_blocks)
    )
    return overlap_pairs >= 1


class PdfDocumentParser(DocumentParser):
    """Extracts text, sections, contact flags, and ATS parseability metrics from PDF bytes."""

    mime_type = "application/pdf"

    def parse(self, data: bytes) -> ParsedResume:
        if not data or not data.startswith(b"%PDF-"):
            raise ValidationServiceError("Invalid PDF magic bytes", code="INVALID_FILE_TYPE")

        try:
            doc = pymupdf.open(stream=data, filetype="pdf")
        except Exception as exc:
            raise ValidationServiceError(
                f"Failed to open PDF document: {type(exc).__name__}",
                code="INVALID_FILE_TYPE",
            ) from exc

        try:
            page_count = max(1, len(doc))
            page_texts: list[str] = []
            is_multi_column = False
            image_count = 0
            text_pages_with_content = 0
            warnings: list[str] = []

            for page in doc:
                page_width = float(page.rect.width)
                blocks = page.get_text("blocks")
                text_blocks = [b for b in blocks if len(b) >= 7 and b[6] == 0 and str(b[4]).strip()]

                if _detect_page_multicolumn(blocks, page_width):
                    is_multi_column = True

                # Sort deterministically: column-first when multi-column, else top-to-bottom
                if is_multi_column:
                    left = sorted(
                        [b for b in text_blocks if (b[0] + b[2]) / 2 <= page_width * 0.52],
                        key=lambda b: (round(b[1], 1), round(b[0], 1)),
                    )
                    right = sorted(
                        [b for b in text_blocks if (b[0] + b[2]) / 2 > page_width * 0.52],
                        key=lambda b: (round(b[1], 1), round(b[0], 1)),
                    )
                    ordered = left + right
                else:
                    ordered = sorted(text_blocks, key=lambda b: (round(b[1], 1), round(b[0], 1)))

                joined = "\n".join(str(b[4]).strip() for b in ordered).strip()
                if len(joined) >= 25:
                    text_pages_with_content += 1
                page_texts.append(joined)
                image_count += len(page.get_images())

            raw_text = "\n\n".join(t for t in page_texts if t).strip()
            alnum_count = sum(1 for ch in raw_text if ch.isalnum())
            is_image_only = alnum_count < 40 and (image_count > 0 or page_count >= 1)
            if text_pages_with_content == 0 and alnum_count < 40:
                is_image_only = True

            if is_multi_column:
                warnings.append(
                    "Multi-column layout detected; legacy ATS may read columns out of order."
                )
            if is_image_only:
                warnings.append(
                    "PDF has minimal selectable text (scanned/image-only); ATS parsing will fail."
                )
            if page_count > 3:
                warnings.append(
                    f"Resume spans {page_count} pages; consider condensing to 1-2 pages."
                )

            words = raw_text.split()
            layout_metrics = LayoutMetrics(
                pageCount=page_count,
                isMultiColumn=is_multi_column,
                isImageOnly=is_image_only,
                textLength=len(raw_text),
                wordCount=len(words),
                bulletCount=count_bullets(raw_text),
                avgCharsPerPage=round(len(raw_text) / page_count, 2),
                tableCount=0,
                readabilityWarnings=warnings,
            )

            return ParsedResume(
                rawText=raw_text,
                mimeType=self.mime_type,
                sections=extract_sections(raw_text),
                contactFlags=detect_contact_flags(raw_text),
                layoutMetrics=layout_metrics,
            )
        finally:
            doc.close()
