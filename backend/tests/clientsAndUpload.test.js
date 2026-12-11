import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createEmailClient } from '../src/clients/email.client.js';
import { createJobFeedClient } from '../src/clients/jobFeed.client.js';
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

  it('does not retry timed-out requests or duplicate LLM generation calls on 503', async () => {
    let timeoutCalls = 0;
    const timeoutAdapter = vi.fn(async () => {
      timeoutCalls += 1;
      const err = new Error('timeout of 45000ms exceeded');
      err.code = 'ECONNABORTED';
      throw err;
    });

    const timeoutClient = createPythonAiClient({
      baseURL: 'http://python:8000',
      internalToken: 'secret_internal_token_32_characters_min',
      adapter: timeoutAdapter,
    });

    await expect(timeoutClient.parseResume({})).rejects.toMatchObject({
      statusCode: 503,
      code: 'AI_PROVIDER_UNAVAILABLE',
    });
    expect(timeoutCalls).toBe(1);

    let llmCalls = 0;
    const llm503Adapter = vi.fn(async () => {
      llmCalls += 1;
      const err = new Error('Temporary 503');
      err.response = { status: 503 };
      throw err;
    });

    const llmClient = createPythonAiClient({
      baseURL: 'http://python:8000',
      internalToken: 'secret_internal_token_32_characters_min',
      adapter: llm503Adapter,
    });

    await expect(llmClient.generateInterview({})).rejects.toMatchObject({
      statusCode: 503,
      code: 'AI_PROVIDER_UNAVAILABLE',
    });
    expect(llmCalls).toBe(1);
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

  it('returns demo metadata and empty live feed when JOB_API_PROVIDER=demo', async () => {
    const client = createJobFeedClient(
      { JOB_API_PROVIDER: 'demo' },
      { info: vi.fn(), warn: vi.fn() }
    );
    const meta = client.getFeedMetadata();
    const res = await client.fetchAuthorizedListings({ page: 1, limit: 10 });

    expect(meta.isDemoMode).toBe(true);
    expect(res.isDemoMode).toBe(true);
    expect(res.jobs).toEqual([]);
  });

  it('normalizes, validates, deduplicates, and paginates Adzuna authorized listings', async () => {
    const adapter = vi.fn(async (config) => {
      expect(config.url).toContain('/in/search/2');
      expect(config.params.app_id).toBe('app-123');
      expect(config.params.app_key).toBe('key-456');
      expect(config.params.results_per_page).toBe(10);

      return {
        status: 200,
        headers: {},
        config,
        data: {
          count: 25,
          results: [
            {
              id: 101,
              title: 'Software Engineering Intern',
              description: '<p>Work on React and Node.js APIs remotely.</p>',
              redirect_url: 'https://employer.example.com/jobs/101',
              contract_type: 'internship',
              salary_min: 300000,
              salary_max: 450000,
              company: { display_name: 'Acme Tech' },
              location: { display_name: 'Remote, India' },
            },
            {
              id: 101,
              title: 'Software Engineering Intern',
              description: '<p>Duplicate listing by externalId.</p>',
              redirect_url: 'https://employer.example.com/jobs/101',
              company: { display_name: 'Acme Tech' },
              location: { display_name: 'Remote, India' },
            },
            {
              id: 102,
              title: 'Bad URL Listing',
              description: 'Invalid javascript url must be skipped safely.',
              redirect_url: 'javascript:alert(1)',
              company: { display_name: 'Bad Co' },
            },
          ],
        },
      };
    });

    const client = createJobFeedClient(
      {
        JOB_API_PROVIDER: 'adzuna',
        JOB_API_APP_ID: 'app-123',
        JOB_API_KEY: 'key-456',
      },
      { info: vi.fn(), warn: vi.fn() },
      { adapter }
    );

    expect(client.getFeedMetadata().isDemoMode).toBe(false);

    const res = await client.fetchAuthorizedListings({ page: 2, limit: 10, query: 'node' });
    expect(res.provider).toBe('adzuna');
    expect(res.isDemoMode).toBe(false);
    expect(res.jobs).toHaveLength(1);
    expect(res.deduplicatedCount).toBe(1);
    expect(res.skippedInvalidCount).toBe(1);
    expect(res.pagination).toEqual({
      page: 2,
      limit: 10,
      totalItems: 25,
      hasNextPage: true,
    });
    expect(res.jobs[0]).toMatchObject({
      externalId: 'adzuna-101',
      sourceType: 'authorized_api',
      isDemoData: false,
      opportunityType: 'internship',
      workMode: 'remote',
      companyName: 'Acme Tech',
      applyUrl: 'https://employer.example.com/jobs/101',
    });
  });

  it('normalizes JSearch /search-v2 listings with long job_id hashing and nullable fields', async () => {
    const longId = 'a'.repeat(300);
    const adapter = vi.fn(async (config) => {
      expect(config.url).toContain('/search-v2');
      expect(config.headers['X-RapidAPI-Key']).toBe('rapid-key');
      expect(config.params.country).toBe('in');
      return {
        status: 200,
        headers: {},
        config,
        data: {
          status: 'OK',
          data: {
            cursor: 'next-cursor-123',
            jobs: [
              {
                job_id: longId,
                job_title: 'Software Developer – Intern',
                employer_name: 'MilegiJob.com',
                job_employment_type: null,
                job_employment_types: [],
                job_apply_link: 'https://in.linkedin.com/jobs/view/intern-1',
                job_description: 'Internship building Node.js and React applications.',
                job_is_remote: false,
                job_location: 'Gurugram, Haryana, IN',
                job_country: 'IN',
              },
            ],
          },
        },
      };
    });

    const client = createJobFeedClient(
      { JOB_API_PROVIDER: 'jsearch', JOB_API_KEY: 'rapid-key' },
      { info: vi.fn(), warn: vi.fn() },
      { adapter }
    );
    const okRes = await client.fetchAuthorizedListings({
      query: 'software intern',
      country: 'in',
      limit: 5,
    });
    expect(okRes.jobs).toHaveLength(1);
    expect(okRes.jobs[0].externalId.length).toBeLessThanOrEqual(120);
    expect(okRes.jobs[0].opportunityType).toBe('internship');
    expect(okRes.jobs[0].isDemoData).toBe(false);
    expect(okRes.pagination.hasNextPage).toBe(true);
  });

  it('normalizes JSearch listings and supports explicit demo fallback on upstream error', async () => {
    const adapter = vi.fn(async (config) => {
      expect(config.headers['X-RapidAPI-Key']).toBe('rapid-key');
      return {
        status: 200,
        headers: {},
        config,
        data: {
          status: 'OK',
          data: [
            {
              job_id: 'js-99',
              job_title: 'Backend Developer',
              employer_name: 'Skyline Labs',
              job_employment_type: 'FULLTIME',
              job_apply_link: 'https://skyline.example.org/careers/js-99',
              job_description: 'Build Express APIs with MongoDB and Docker.',
              job_is_remote: false,
              job_city: 'Bengaluru',
              job_country: 'IN',
              job_required_skills: ['Node.js', 'MongoDB'],
            },
          ],
        },
      };
    });

    const client = createJobFeedClient(
      { JOB_API_PROVIDER: 'jsearch', JOB_API_KEY: 'rapid-key' },
      { info: vi.fn(), warn: vi.fn() },
      { adapter }
    );
    const okRes = await client.fetchAuthorizedListings({ page: 1, limit: 5 });
    expect(okRes.jobs).toHaveLength(1);
    expect(okRes.jobs[0].extractedSkills).toEqual(['Node.js', 'MongoDB']);

    const failingClient = createJobFeedClient(
      {
        JOB_API_PROVIDER: 'custom_feed',
        JOB_API_KEY: 'tok',
        JOB_API_BASE_URL: 'https://feed.example.com/jobs',
      },
      { info: vi.fn(), warn: vi.fn() },
      {
        adapter: async () => {
          const err = new Error('Unauthorized');
          err.response = { status: 401 };
          throw err;
        },
      }
    );

    await expect(failingClient.fetchAuthorizedListings()).rejects.toMatchObject({
      statusCode: 502,
      code: 'EXTERNAL_JOB_FEED_UNAUTHORIZED',
    });

    const fallbackRes = await failingClient.fetchAuthorizedListings({
      fallbackToDemoOnError: true,
    });
    expect(fallbackRes.isDemoMode).toBe(true);
    expect(fallbackRes.fallbackTriggered).toBe(true);
    expect(fallbackRes.errorCode).toBe('EXTERNAL_JOB_FEED_UNAUTHORIZED');
  });
});
