import path from 'node:path';
import multer from 'multer';
import { Errors } from '../utils/AppError.js';

export const ALLOWED_RESUME_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx']);
const PDF_SIGNATURE = Buffer.from('%PDF-', 'ascii');
const ZIP_SIGNATURE = Buffer.from([0x50, 0x4b, 0x03, 0x04]);

/**
 * Verifies file buffer magic bytes against expected PDF or DOCX (OOXML ZIP) signatures.
 * Rejects disguised executables (`MZ`), scripts, or mismatched MIME payloads.
 */
export function validateResumeMagicBytes(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8) {
    return false;
  }

  if (mimeType === 'application/pdf') {
    return buffer.subarray(0, PDF_SIGNATURE.length).equals(PDF_SIGNATURE);
  }

  if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    if (!buffer.subarray(0, ZIP_SIGNATURE.length).equals(ZIP_SIGNATURE)) {
      return false;
    }
    const contentProbe = buffer.toString('latin1', 0, Math.min(buffer.length, 65536));
    return contentProbe.includes('[Content_Types].xml') || contentProbe.includes('word/');
  }

  return false;
}

/**
 * Builds Multer memory-upload + magic-byte validation middleware pair for resume uploads.
 */
export function createResumeUploadMiddleware(maxFileSizeMb = 5) {
  const maxBytes = maxFileSizeMb * 1024 * 1024;

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: maxBytes,
      files: 1,
    },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!ALLOWED_RESUME_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
        return cb(Errors.invalidFileType('Only PDF and DOCX resume files are supported'));
      }
      return cb(null, true);
    },
  });

  const validateUploadedMagicBytes = (req, _res, next) => {
    if (!req.file) {
      return next(
        Errors.validation('Resume file is required', [{ field: 'file', message: 'Missing file' }])
      );
    }
    if (!validateResumeMagicBytes(req.file.buffer, req.file.mimetype)) {
      return next(
        Errors.invalidFileType('File content signature does not match an authentic PDF or DOCX')
      );
    }
    return next();
  };

  return {
    singleFile: upload.single('file'),
    validateUploadedMagicBytes,
  };
}
