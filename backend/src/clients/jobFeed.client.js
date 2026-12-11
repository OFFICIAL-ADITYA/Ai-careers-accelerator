import crypto from 'node:crypto';
import axios from 'axios';
import { z } from 'zod';
import { AppError } from '../utils/AppError.js';

const DEFAULT_TIMEOUT_MS = 10000;
const MAX_LIMIT = 50;

const httpUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((val) => {
    try {
      const protocol = new URL(val).protocol;
      return protocol === 'http:' || protocol === 'https:';
    } catch {
      return false;
    }
  }, 'URL must use http or https protocol');

const normalizedListingSchema = z.object({
  externalId: z.string().trim().min(1).max(120),
  sourceType: z.literal('authorized_api'),
  isDemoData: z.literal(false),
  title: z.string().trim().min(2).max(150),
  companyName: z.string().trim().min(1).max(120),
  opportunityType: z.enum(['internship', 'full_time']),
  workMode: z.enum(['remote', 'hybrid', 'onsite']),
  location: z.string().trim().min(1).max(120),
  experienceLevel: z.enum(['fresher', '0_1_years', '1_3_years', '3_plus_years']),
  compensation: z
    .object({
      currency: z.string().trim().min(1).max(10),
      min: z.number().nonnegative().optional(),
      max: z.number().nonnegative().optional(),
      period: z.enum(['monthly', 'annual']),
    })
    .optional(),
  description: z.string().trim().min(10).max(10000),
  extractedSkills: z.array(z.string().trim().min(1)).default([]),
  applyUrl: httpUrlSchema,
  status: z.literal('active'),
  postedAt: z.string().optional(),
});

const adzunaResponseSchema = z.object({
  count: z.number().nonnegative().optional(),
  results: z.array(
    z.object({
      id: z.union([z.string(), z.number()]),
      title: z.string().min(1),
      description: z.string().default(''),
      redirect_url: z.string().min(1),
      created: z.string().optional(),
      contract_type: z.string().optional(),
      contract_time: z.string().optional(),
      salary_min: z.number().nullable().optional(),
      salary_max: z.number().nullable().optional(),
      company: z
        .object({
          display_name: z.string().optional(),
        })
        .optional(),
      location: z
        .object({
          display_name: z.string().optional(),
        })
        .optional(),
    })
  ),
});

const jsearchJobItemSchema = z.object({
  job_id: z.string().min(1),
  job_title: z.string().min(1),
  employer_name: z.string().nullable().optional(),
  job_employment_type: z.string().nullable().optional(),
  job_employment_types: z.array(z.string()).nullable().optional(),
  job_apply_link: z.string().min(1),
  job_description: z.string().nullable().default(''),
  job_is_remote: z.boolean().nullable().optional(),
  job_location: z.string().nullable().optional(),
  job_city: z.string().nullable().optional(),
  job_state: z.string().nullable().optional(),
  job_country: z.string().nullable().optional(),
  job_min_salary: z.number().nullable().optional(),
  job_max_salary: z.number().nullable().optional(),
  job_salary_currency: z.string().nullable().optional(),
  job_salary_period: z.string().nullable().optional(),
  job_required_skills: z.array(z.string()).nullable().optional(),
  job_posted_at_datetime_utc: z.string().nullable().optional(),
});

const jsearchResponseSchema = z.object({
  status: z.string().optional(),
  data: z.union([
    z.array(jsearchJobItemSchema),
    z.object({
      jobs: z.array(jsearchJobItemSchema),
      cursor: z.string().nullable().optional(),
    }),
  ]),
});

const customFeedItemSchema = z.object({
  externalId: z.union([z.string(), z.number()]).optional(),
  id: z.union([z.string(), z.number()]).optional(),
  title: z.string().min(1),
  companyName: z.string().min(1).optional(),
  company: z.string().min(1).optional(),
  opportunityType: z.enum(['internship', 'full_time']).optional(),
  workMode: z.enum(['remote', 'hybrid', 'onsite']).optional(),
  location: z.string().optional(),
  experienceLevel: z.enum(['fresher', '0_1_years', '1_3_years', '3_plus_years']).optional(),
  description: z.string().default(''),
  applyUrl: z.string().min(1),
  skills: z.array(z.string()).optional(),
  compensation: z
    .object({
      currency: z.string().optional(),
      min: z.number().optional(),
      max: z.number().optional(),
      period: z.enum(['monthly', 'annual']).optional(),
    })
    .optional(),
  postedAt: z.string().optional(),
});

const customFeedResponseSchema = z
  .object({
    total: z.number().nonnegative().optional(),
    hasNextPage: z.boolean().optional(),
    jobs: z.array(customFeedItemSchema).optional(),
    items: z.array(customFeedItemSchema).optional(),
    results: z.array(customFeedItemSchema).optional(),
  })
  .refine(
    (payload) =>
      Array.isArray(payload.jobs) || Array.isArray(payload.items) || Array.isArray(payload.results),
    'Custom feed response must contain jobs, items, or results array'
  );

function stripHtml(raw = '') {
  return String(raw)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 9500);
}

function inferOpportunityType({ rawType = '', title = '' } = {}) {
  const combined = `${rawType} ${title}`.toLowerCase();
  return /\bintern(ship)?\b/.test(combined) ? 'internship' : 'full_time';
}

function inferWorkMode({ isRemote = false, title = '', location = '', description = '' } = {}) {
  if (isRemote) {
    return 'remote';
  }
  const combined = `${title} ${location} ${description}`.toLowerCase();
  if (/\bremote\b/.test(combined)) {
    return 'remote';
  }
  if (/\bhybrid\b/.test(combined)) {
    return 'hybrid';
  }
  return 'onsite';
}

function inferExperienceLevel(text = '') {
  const lower = String(text).toLowerCase();
  if (/\b(3\+|4\+|5\+|senior|lead|staff|principal)\b/.test(lower)) {
    return '3_plus_years';
  }
  if (/\b(1[-–]3|2\+?\s*years?)\b/.test(lower)) {
    return '1_3_years';
  }
  if (/\b(0[-–]1|1\s*year|junior|entry)\b/.test(lower)) {
    return '0_1_years';
  }
  return 'fresher';
}

function resolveCurrencyForCountry(country = 'in') {
  const code = country.toLowerCase();
  if (code === 'in') return 'INR';
  if (code === 'gb' || code === 'uk') return 'GBP';
  if (code === 'eu' || code === 'de' || code === 'fr') return 'EUR';
  return 'USD';
}

function parseAdzunaCredentials(config) {
  const explicitAppId = config?.JOB_API_APP_ID ? String(config.JOB_API_APP_ID).trim() : '';
  const rawKey = config?.JOB_API_KEY ? String(config.JOB_API_KEY).trim() : '';

  if (explicitAppId && rawKey) {
    return { appId: explicitAppId, apiKey: rawKey };
  }

  const colonIdx = rawKey.indexOf(':');
  if (!explicitAppId && colonIdx > 0 && colonIdx < rawKey.length - 1) {
    return {
      appId: rawKey.slice(0, colonIdx).trim(),
      apiKey: rawKey.slice(colonIdx + 1).trim(),
    };
  }

  return { appId: '', apiKey: rawKey };
}

function normalizeAndValidateListings(candidates) {
  const valid = [];
  let skippedInvalidCount = 0;

  for (const item of candidates) {
    const parsed = normalizedListingSchema.safeParse(item);
    if (parsed.success) {
      valid.push(parsed.data);
    } else {
      skippedInvalidCount += 1;
    }
  }

  const seenExternalIds = new Set();
  const seenSignatures = new Set();
  const deduped = [];
  let deduplicatedCount = 0;

  for (const job of valid) {
    const extKey = job.externalId.toLowerCase();
    const sigKey = `${job.title.toLowerCase()}|${job.companyName.toLowerCase()}|${job.location.toLowerCase()}`;
    if (seenExternalIds.has(extKey) || seenSignatures.has(sigKey)) {
      deduplicatedCount += 1;
      continue;
    }
    seenExternalIds.add(extKey);
    seenSignatures.add(sigKey);
    deduped.push(job);
  }

  return { jobs: deduped, skippedInvalidCount, deduplicatedCount };
}

function mapFeedHttpError(error, provider) {
  if (error instanceof AppError) {
    return error;
  }

  const status = error?.response?.status;
  if (status === 401 || status === 403) {
    return new AppError(
      502,
      'EXTERNAL_JOB_FEED_UNAUTHORIZED',
      `Authorized job provider '${provider}' rejected the configured credentials`
    );
  }
  if (status === 429) {
    return new AppError(
      429,
      'EXTERNAL_JOB_FEED_RATE_LIMITED',
      `Authorized job provider '${provider}' rate limit exceeded`
    );
  }
  if (
    error?.code === 'ECONNABORTED' ||
    error?.code === 'ETIMEDOUT' ||
    error?.name === 'TimeoutError'
  ) {
    return new AppError(
      504,
      'EXTERNAL_JOB_FEED_TIMEOUT',
      `Authorized job provider '${provider}' request timed out`
    );
  }

  return new AppError(
    503,
    'EXTERNAL_JOB_FEED_UNAVAILABLE',
    `Authorized job provider '${provider}' is temporarily unavailable`
  );
}

/**
 * Authorized job feed client with real provider adapters (`adzuna`, `jsearch`, `custom_feed`),
 * strict response validation, pagination, normalization, timeouts, deduplication, and explicit
 * demo dataset fallback when no live feed credentials are configured.
 */
export function createJobFeedClient(config, logger, { adapter } = {}) {
  const provider = String(config?.JOB_API_PROVIDER || 'demo').toLowerCase();
  const rawKey = config?.JOB_API_KEY ? String(config.JOB_API_KEY).trim() : '';
  const baseUrl = config?.JOB_API_BASE_URL ? String(config.JOB_API_BASE_URL).trim() : '';
  const timeoutMs = Number(config?.JOB_API_TIMEOUT_MS || DEFAULT_TIMEOUT_MS);
  const adzunaCreds = parseAdzunaCredentials(config);

  const isLiveConfigured =
    (provider === 'adzuna' && Boolean(adzunaCreds.appId && adzunaCreds.apiKey)) ||
    (provider === 'jsearch' && Boolean(rawKey)) ||
    (provider === 'custom_feed' && Boolean(rawKey && baseUrl));

  const httpClient = axios.create({
    timeout: timeoutMs,
    ...(adapter ? { adapter } : {}),
  });

  async function fetchAdzuna({ page, limit, query, location, country, opportunityType }) {
    const countryCode = String(country || 'in').toLowerCase();
    const endpoint = baseUrl
      ? `${baseUrl.replace(/\/$/, '')}/${encodeURIComponent(countryCode)}/search/${page}`
      : `https://api.adzuna.com/v1/api/jobs/${encodeURIComponent(countryCode)}/search/${page}`;

    const searchWhat =
      [query, opportunityType === 'internship' ? 'intern' : ''].filter(Boolean).join(' ').trim() ||
      'software developer';

    const response = await httpClient.get(endpoint, {
      signal: AbortSignal.timeout(timeoutMs),
      params: {
        app_id: adzunaCreds.appId,
        app_key: adzunaCreds.apiKey,
        results_per_page: limit,
        what: searchWhat,
        ...(location ? { where: location } : {}),
      },
    });

    const parsed = adzunaResponseSchema.safeParse(response.data);
    if (!parsed.success) {
      throw new AppError(
        502,
        'EXTERNAL_JOB_FEED_INVALID_RESPONSE',
        'Adzuna returned an unexpected response payload'
      );
    }

    const currency = resolveCurrencyForCountry(countryCode);
    const candidates = parsed.data.results.map((item) => {
      const description = stripHtml(item.description) || `${item.title} opportunity`;
      const hasSalary = typeof item.salary_min === 'number' || typeof item.salary_max === 'number';

      return {
        externalId: `adzuna-${String(item.id)}`,
        sourceType: 'authorized_api',
        isDemoData: false,
        title: item.title,
        companyName: item.company?.display_name || 'Authorized Employer',
        opportunityType: inferOpportunityType({
          rawType: `${item.contract_type || ''} ${item.contract_time || ''}`,
          title: item.title,
        }),
        workMode: inferWorkMode({
          title: item.title,
          location: item.location?.display_name || '',
          description,
        }),
        location: item.location?.display_name || location || 'India',
        experienceLevel: inferExperienceLevel(`${item.title} ${description}`),
        ...(hasSalary
          ? {
              compensation: {
                currency,
                ...(typeof item.salary_min === 'number' && item.salary_min >= 0
                  ? { min: item.salary_min }
                  : {}),
                ...(typeof item.salary_max === 'number' && item.salary_max >= 0
                  ? { max: item.salary_max }
                  : {}),
                period: 'annual',
              },
            }
          : {}),
        description,
        extractedSkills: [],
        applyUrl: item.redirect_url,
        status: 'active',
        postedAt: item.created,
      };
    });

    const totalItems = parsed.data.count ?? candidates.length;
    return {
      ...normalizeAndValidateListings(candidates),
      totalItems,
      hasNextPage: page * limit < totalItems,
    };
  }

  async function fetchJSearch({
    page,
    limit,
    query,
    location,
    country = 'in',
    opportunityType,
    cursor,
  }) {
    const endpoint = baseUrl || 'https://jsearch.p.rapidapi.com/search-v2';
    const host = new URL(endpoint).host;
    const isV2 = endpoint.includes('/search-v2');
    const searchQuery = [
      query ||
        (opportunityType === 'internship'
          ? 'software engineering intern fresher'
          : 'software engineer'),
      location,
    ]
      .filter(Boolean)
      .join(' in ');

    const params = isV2
      ? {
          query: searchQuery,
          country: String(country || 'in').toLowerCase(),
          ...(cursor ? { cursor } : {}),
        }
      : {
          query: searchQuery,
          page: String(page),
          num_pages: '1',
          ...(country ? { country: String(country).toLowerCase() } : {}),
          ...(opportunityType === 'internship' ? { employment_types: 'INTERN' } : {}),
        };

    const response = await httpClient.get(endpoint, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        'X-RapidAPI-Key': rawKey,
        'X-RapidAPI-Host': host,
      },
      params,
    });

    const parsed = jsearchResponseSchema.safeParse(response.data);
    if (!parsed.success) {
      throw new AppError(
        502,
        'EXTERNAL_JOB_FEED_INVALID_RESPONSE',
        'JSearch returned an unexpected response payload'
      );
    }

    const rawJobs = Array.isArray(parsed.data.data) ? parsed.data.data : parsed.data.data.jobs;
    const nextCursor = Array.isArray(parsed.data.data) ? null : parsed.data.data.cursor || null;
    const sliced = rawJobs.slice(0, limit);
    const candidates = sliced.map((item) => {
      const loc = (
        item.job_location ||
        [item.job_city, item.job_state, item.job_country].filter(Boolean).join(', ') ||
        (item.job_is_remote ? 'Remote' : 'India')
      ).slice(0, 120);
      const description = stripHtml(item.job_description || '') || `${item.job_title} listing`;
      const hasSalary =
        typeof item.job_min_salary === 'number' || typeof item.job_max_salary === 'number';
      const rawPeriod = String(item.job_salary_period || '').toLowerCase();
      const normalizedExtId =
        item.job_id.length > 90
          ? `jsearch-${crypto.createHash('sha256').update(item.job_id).digest('hex').slice(0, 32)}`
          : `jsearch-${item.job_id}`;
      const employmentTypesText = [
        item.job_employment_type || '',
        ...(item.job_employment_types || []),
      ].join(' ');

      return {
        externalId: normalizedExtId,
        sourceType: 'authorized_api',
        isDemoData: false,
        title: item.job_title.trim().slice(0, 150),
        companyName: (item.employer_name || 'Authorized Employer').trim().slice(0, 120),
        opportunityType: inferOpportunityType({
          rawType: employmentTypesText,
          title: item.job_title,
        }),
        workMode: inferWorkMode({
          isRemote: Boolean(item.job_is_remote),
          title: item.job_title,
          location: loc,
          description,
        }),
        location: loc,
        experienceLevel: inferExperienceLevel(`${item.job_title} ${description}`),
        ...(hasSalary
          ? {
              compensation: {
                currency:
                  item.job_salary_currency ||
                  resolveCurrencyForCountry(item.job_country || country),
                ...(typeof item.job_min_salary === 'number' && item.job_min_salary >= 0
                  ? { min: item.job_min_salary }
                  : {}),
                ...(typeof item.job_max_salary === 'number' && item.job_max_salary >= 0
                  ? { max: item.job_max_salary }
                  : {}),
                period: rawPeriod.includes('month') ? 'monthly' : 'annual',
              },
            }
          : {}),
        description,
        extractedSkills: Array.isArray(item.job_required_skills)
          ? item.job_required_skills.filter(Boolean)
          : [],
        applyUrl: item.job_apply_link,
        status: 'active',
        postedAt: item.job_posted_at_datetime_utc || undefined,
      };
    });

    const normalized = normalizeAndValidateListings(candidates);
    return {
      ...normalized,
      totalItems: normalized.jobs.length,
      hasNextPage: Boolean(nextCursor) || rawJobs.length >= limit,
      nextCursor,
    };
  }

  async function fetchCustomFeed({ page, limit, query, location, opportunityType }) {
    const parsedUrl = httpUrlSchema.safeParse(baseUrl);
    if (!parsedUrl.success) {
      throw new AppError(
        400,
        'EXTERNAL_JOB_FEED_CONFIG_ERROR',
        'JOB_API_BASE_URL must be a valid http/https URL when JOB_API_PROVIDER=custom_feed'
      );
    }

    const response = await httpClient.get(parsedUrl.data, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        Authorization: `Bearer ${rawKey}`,
      },
      params: {
        page,
        limit,
        ...(query ? { q: query } : {}),
        ...(location ? { location } : {}),
        ...(opportunityType ? { opportunityType } : {}),
      },
    });

    const parsed = customFeedResponseSchema.safeParse(response.data);
    if (!parsed.success) {
      throw new AppError(
        502,
        'EXTERNAL_JOB_FEED_INVALID_RESPONSE',
        'Custom job feed returned an unexpected response payload'
      );
    }

    const rawItems = parsed.data.jobs || parsed.data.items || parsed.data.results || [];
    const candidates = rawItems.slice(0, limit).map((item, idx) => {
      const description = stripHtml(item.description) || `${item.title} opportunity`;
      return {
        externalId: `custom-${String(item.externalId || item.id || `${page}-${idx}-${item.title}`)}`,
        sourceType: 'authorized_api',
        isDemoData: false,
        title: item.title,
        companyName: item.companyName || item.company || 'Partner Employer',
        opportunityType: item.opportunityType || inferOpportunityType({ title: item.title }),
        workMode:
          item.workMode ||
          inferWorkMode({ title: item.title, location: item.location || '', description }),
        location: item.location || location || 'Remote',
        experienceLevel:
          item.experienceLevel || inferExperienceLevel(`${item.title} ${description}`),
        ...(item.compensation?.min !== undefined || item.compensation?.max !== undefined
          ? {
              compensation: {
                currency: item.compensation.currency || 'USD',
                ...(item.compensation.min !== undefined ? { min: item.compensation.min } : {}),
                ...(item.compensation.max !== undefined ? { max: item.compensation.max } : {}),
                period: item.compensation.period || 'annual',
              },
            }
          : {}),
        description,
        extractedSkills: Array.isArray(item.skills) ? item.skills.filter(Boolean) : [],
        applyUrl: item.applyUrl,
        status: 'active',
        postedAt: item.postedAt,
      };
    });

    const normalized = normalizeAndValidateListings(candidates);
    const totalItems = parsed.data.total ?? normalized.jobs.length;
    return {
      ...normalized,
      totalItems,
      hasNextPage:
        typeof parsed.data.hasNextPage === 'boolean'
          ? parsed.data.hasNextPage
          : page * limit < totalItems,
    };
  }

  return {
    getFeedMetadata() {
      return {
        provider: isLiveConfigured ? provider : 'demo',
        configuredProvider: provider,
        isDemoMode: !isLiveConfigured,
        liveAdapterSupported: ['adzuna', 'jsearch', 'custom_feed'],
        notice: isLiveConfigured
          ? `Live Authorized Provider Active (${provider})`
          : 'Demo Dataset Active — Configure JOB_API_PROVIDER + credentials for live listings',
      };
    },

    async fetchAuthorizedListings({
      page = 1,
      limit = 20,
      query = '',
      location = '',
      country = 'in',
      opportunityType,
      fallbackToDemoOnError = false,
    } = {}) {
      const safePage = Math.max(1, Number.parseInt(String(page), 10) || 1);
      const safeLimit = Math.min(MAX_LIMIT, Math.max(1, Number.parseInt(String(limit), 10) || 20));

      if (!isLiveConfigured) {
        logger?.info(
          { provider, hasApiKey: Boolean(rawKey) },
          'Job feed running in labeled demo mode; live listing fetch skipped'
        );
        return {
          provider: 'demo',
          isDemoMode: true,
          fallbackTriggered: false,
          jobs: [],
          skippedInvalidCount: 0,
          deduplicatedCount: 0,
          pagination: {
            page: safePage,
            limit: safeLimit,
            totalItems: 0,
            hasNextPage: false,
          },
        };
      }

      try {
        const params = {
          page: safePage,
          limit: safeLimit,
          query: String(query || '').trim(),
          location: String(location || '').trim(),
          country,
          opportunityType,
        };

        let result;
        if (provider === 'adzuna') {
          result = await fetchAdzuna(params);
        } else if (provider === 'jsearch') {
          result = await fetchJSearch(params);
        } else if (provider === 'custom_feed') {
          result = await fetchCustomFeed(params);
        } else {
          throw new AppError(400, 'UNSUPPORTED_JOB_PROVIDER', `Unsupported provider: ${provider}`);
        }

        return {
          provider,
          isDemoMode: false,
          fallbackTriggered: false,
          jobs: result.jobs,
          skippedInvalidCount: result.skippedInvalidCount,
          deduplicatedCount: result.deduplicatedCount,
          pagination: {
            page: safePage,
            limit: safeLimit,
            totalItems: result.totalItems,
            hasNextPage: result.hasNextPage,
          },
        };
      } catch (error) {
        const mappedError = mapFeedHttpError(error, provider);
        logger?.warn(
          {
            provider,
            code: mappedError.code,
            statusCode: mappedError.statusCode,
            fallbackToDemoOnError,
          },
          'Authorized job feed fetch failed'
        );

        if (fallbackToDemoOnError) {
          return {
            provider: 'demo',
            isDemoMode: true,
            fallbackTriggered: true,
            errorCode: mappedError.code,
            jobs: [],
            skippedInvalidCount: 0,
            deduplicatedCount: 0,
            pagination: {
              page: safePage,
              limit: safeLimit,
              totalItems: 0,
              hasNextPage: false,
            },
          };
        }

        throw mappedError;
      }
    },
  };
}
