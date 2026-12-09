import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createEmailClient } from '../src/clients/email.client.js';
import { createPythonAiClient } from '../src/clients/pythonAi.client.js';
import { createStorageClient } from '../src/config/storage.js';
import { errorHandler } from '../src/middleware/error.middleware.js';
import {
  createResumeUploadMiddleware,
  validateResumeMagicBytes,
} from '../src/middleware/upload.middleware.js';

describe('Upload Magic-Byte Validator, Storage, Python & Email Clients (TASK-013)', () => {
  it('validates authentic PDF and DOCX signatures and rejects disguised executables', () => {
    const validPdf = Buffer.from('%PDF-1.7\n%mock-content', 'ascii');
    const validDocx = Buffer.concat([
      Buffer.from([0x50, 0x4b, 0x03, 0x04]),
      Buffer.from('...[Content_Types].xml...word/document.xml', 'latin1'),
    ]);
    const disguisedExe = Buffer.from('MZ\x90\x00This is an executable renamed to .pdf', 'latin1');

    expect(validateResumeMagicBytes(validPdf, 'application/pdf')).toBe(true);
    expect(
      validateResumeMagicBytes(
        validDocx,
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      )
    ).toBe(true);
    expect(validateResumeMagicBytes(disguisedExe, 'application/pdf')).toBe(false);
  });

  it('rejects disguised .exe renamed to .pdf via Multer upload middleware', async () => {
    const app = express();
    const { singleFile, validateUploadedMagicBytes } = createResumeUploadMiddleware(1);
    app.post('/upload', singleFile, validateUploadedMagicBytes, (_req, res) => {
      res.status(200).json({ ok: true });
    });
    app.use(errorHandler);

    const exePayload = Buffer.from('MZ\x90\x00fake-pdf-content', 'latin1');
    const res = await request(app)
      .post('/upload')
      .attach('file', exePayload, { filename: 'resume.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_FILE_TYPE');
  });

  it('injects X-Internal-Token & X-Request-Id and retries transient 503 errors', async () => {
    let calls = 0;
    const adapter = vi.fn(async (config) => {
      calls += 1;
      expect(config.headers['X-Internal-Token']).toBe('secret_internal_token_32_characters_min');
      expect(config.headers['X-Request-Id']).toBe('req-abc-123');

      if (calls === 1) {
        const err = new Error('Temporary 503');
        err.response = { status: 503 };
        throw err;
      }
      return { status: 200, data: { rawText: 'parsed resume' }, headers: {}, config };
    });

    const client = createPythonAiClient({
      baseURL: 'http://python:8000',
      internalToken: 'secret_internal_token_32_characters_min',
      adapter,
    });

    const result = await client.parseResume(
      { fileBase64: 'abc', mimeType: 'application/pdf' },
      {
        requestId: 'req-abc-123',
      }
    );

    expect(calls).toBe(2);
    expect(result).toEqual({ rawText: 'parsed resume' });
  });

  it('maps persistent Python outages to 503 AI_PROVIDER_UNAVAILABLE', async () => {
    const adapter = vi.fn(async () => {
      const err = new Error('Down');
      err.code = 'ECONNREFUSED';
      throw err;
    });

    const client = createPythonAiClient({
      baseURL: 'http://python:8000',
      internalToken: 'secret_internal_token_32_characters_min',
      adapter,
    });

    await expect(client.analyzeResume({})).rejects.toMatchObject({
      statusCode: 503,
      code: 'AI_PROVIDER_UNAVAILABLE',
    });
  });

  it('uploads and deletes private objects via S3-compatible storage adapter', async () => {
    const send = vi.fn().mockResolvedValue({});
    const storage = createStorageClient(
      { STORAGE_BUCKET: 'careerpilot-resumes-test', STORAGE_PROVIDER: 'minio' },
      { s3Client: { send } }
    );

    const uploaded = await storage.uploadPrivateFile({
      key: 'resumes/u1/v1.pdf',
      body: Buffer.from('%PDF-1.7'),
      contentType: 'application/pdf',
    });
    await storage.deletePrivateFile('resumes/u1/v1.pdf');

    expect(uploaded).toEqual({ bucket: 'careerpilot-resumes-test', key: 'resumes/u1/v1.pdf' });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('dispatches console transactional email without throwing', async () => {
    const info = vi.fn();
    const emailClient = createEmailClient(
      { EMAIL_PROVIDER: 'console', EMAIL_FROM: 'no-reply@careerpilot.local' },
      { info }
    );

    const res = await emailClient.sendVerificationEmail({
      to: 'student@example.com',
      fullName: 'Aarav',
      verificationUrl: 'http://localhost:5173/verify?token=abc',
    });

    expect(res.provider).toBe('console');
    expect(info).toHaveBeenCalledTimes(1);
  });
});
