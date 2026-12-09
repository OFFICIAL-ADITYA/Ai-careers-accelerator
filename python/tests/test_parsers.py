"""Tests for deterministic PDF & DOCX document parsers and layout diagnostics (TASK-021)."""

from __future__ import annotations

import io

import pymupdf
import pytest
from docx import Document

from app.core.exceptions import ValidationServiceError
from app.services.parsers.base import parse_resume_bytes


def _build_single_column_pdf() -> bytes:
    doc = pymupdf.open()
    page = doc.new_page(width=595, height=842)
    lines = [
        "Aarav Sharma",
        "aarav.sharma@example.com | +91 9876543210 | linkedin.com/in/aarav | github.com/aarav",
        "",
        "Summary",
        "Full-stack software developer experienced in Node.js, React, and MongoDB.",
        "",
        "Skills",
        "JavaScript, TypeScript, React, Node.js, Express.js, MongoDB, Docker",
        "",
        "Experience",
        "- Built REST APIs with Express.js and MongoDB serving 25k monthly users.",
        "- Reduced page load times by 40% via Vite code-splitting.",
        "",
        "Projects",
        "- CareerPilot AI: Built an AI career preparation tracker with React and FastAPI.",
        "",
        "Education",
        "B.Tech in Computer Science, 2025",
    ]
    page.insert_textbox(pymupdf.Rect(40, 40, 550, 780), "\n".join(lines), fontsize=11)
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


def _build_two_column_pdf() -> bytes:
    doc = pymupdf.open()
    page = doc.new_page(width=600, height=800)
    page.insert_textbox(
        pymupdf.Rect(30, 80, 260, 400),
        "Skills\nPython, FastAPI, Docker, PostgreSQL, Kubernetes, GitHub Actions",
        fontsize=11,
    )
    page.insert_textbox(
        pymupdf.Rect(320, 80, 570, 400),
        "Experience\n- Engineered backend microservices handling 500 req/s cleanly.",
        fontsize=11,
    )
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


def _build_scanned_image_only_pdf() -> bytes:
    doc = pymupdf.open()
    page = doc.new_page(width=400, height=400)
    # Create a tiny solid gray image pixmap and embed it with zero selectable text
    pixmap = pymupdf.Pixmap(pymupdf.csGRAY, pymupdf.IRect(0, 0, 50, 50), 0)
    pixmap.clear_with(200)
    page.insert_image(pymupdf.Rect(50, 50, 250, 250), pixmap=pixmap)
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


def _build_docx_resume() -> bytes:
    doc = Document()
    doc.add_paragraph("Priya Nair")
    doc.add_paragraph("priya.nair@example.com | github.com/priyanair")
    doc.add_paragraph("Summary")
    doc.add_paragraph("Backend developer focused on resilient APIs and clean architecture.")
    doc.add_paragraph("Skills")
    doc.add_paragraph("Python, FastAPI, SQL, Docker, AWS")
    doc.add_paragraph("Experience")
    doc.add_paragraph("- Automated CI/CD workflows reducing deployment time by 50%.")

    table = doc.add_table(rows=1, cols=2)
    table.rows[0].cells[0].text = "Education"
    table.rows[0].cells[1].text = "B.E. Software Engineering, 2024"

    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def test_single_column_pdf_extracts_sections_and_contact_flags() -> None:
    """Verify 1-column PDF yields sections, bullets, contact flags, and zero column warnings."""
    parsed = parse_resume_bytes(_build_single_column_pdf(), "application/pdf")
    assert parsed.layoutMetrics.isMultiColumn is False
    assert parsed.layoutMetrics.isImageOnly is False
    assert parsed.layoutMetrics.bulletCount == 3
    assert parsed.contactFlags.hasEmail is True
    assert parsed.contactFlags.hasPhone is True
    assert parsed.contactFlags.hasLinkedin is True
    assert parsed.contactFlags.hasGithub is True
    assert "React" in parsed.sections.skills
    assert "Express.js" in parsed.sections.experience
    assert parsed.sections.missingRecommendedSections == []


def test_two_column_and_scanned_pdfs_emit_layout_diagnostics() -> None:
    """Verify multi-column PDF and image-only PDF are detected accurately."""
    two_col = parse_resume_bytes(_build_two_column_pdf(), "application/pdf")
    assert two_col.layoutMetrics.isMultiColumn is True
    assert any("Multi-column" in w for w in two_col.layoutMetrics.readabilityWarnings)

    scanned = parse_resume_bytes(_build_scanned_image_only_pdf(), "application/pdf")
    assert scanned.layoutMetrics.isImageOnly is True
    assert any("image-only" in w for w in scanned.layoutMetrics.readabilityWarnings)


def test_docx_parser_extracts_paragraphs_tables_and_sections() -> None:
    """Verify DOCX parser extracts text, table counts, contact flags, and sections."""
    docx_mime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    parsed = parse_resume_bytes(_build_docx_resume(), docx_mime)
    assert parsed.layoutMetrics.tableCount == 1
    assert parsed.contactFlags.hasEmail is True
    assert parsed.contactFlags.hasGithub is True
    assert "FastAPI" in parsed.sections.skills
    assert any("table" in w.lower() for w in parsed.layoutMetrics.readabilityWarnings)


def test_invalid_magic_bytes_rejected() -> None:
    """Verify non-PDF/non-DOCX bytes raise ValidationServiceError cleanly."""
    with pytest.raises(ValidationServiceError):
        parse_resume_bytes(b"MZ_NOT_A_REAL_PDF_EXECUTABLE", "application/pdf")

    with pytest.raises(ValidationServiceError):
        parse_resume_bytes(
            b"NOT_A_ZIP_DOCX",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        )
