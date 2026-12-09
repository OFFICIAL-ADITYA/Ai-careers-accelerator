import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { createEmailClient } from './clients/email.client.js';
import { createJobFeedClient } from './clients/jobFeed.client.js';
import { createPythonAiClient } from './clients/pythonAi.client.js';
import { getDatabaseHealth } from './config/db.js';
import { createHttpLogger, createLogger } from './config/logger.js';
import { createStorageClient } from './config/storage.js';
import { mountSwaggerDocs } from './config/swagger.js';
import { createAuthMiddleware } from './middleware/auth.middleware.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import { createAuthLimiters } from './middleware/rateLimit.middleware.js';
import { nosqlGuardMiddleware } from './middleware/nosqlGuard.middleware.js';
import { requestIdMiddleware } from './middleware/requestId.middleware.js';
import { createAdminController } from './modules/admin/admin.controller.js';
import { createAdminRouter } from './modules/admin/admin.routes.js';
import { createAdminService } from './modules/admin/admin.service.js';
import { createApplicationsController } from './modules/applications/applications.controller.js';
import { createApplicationsRouter } from './modules/applications/applications.routes.js';
import { createApplicationsService } from './modules/applications/applications.service.js';
import { createAssessmentsController } from './modules/assessments/assessments.controller.js';
import { createAssessmentsRouter } from './modules/assessments/assessments.routes.js';
import { createAssessmentsService } from './modules/assessments/assessments.service.js';
import { createAuthController } from './modules/auth/auth.controller.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createAuthService } from './modules/auth/auth.service.js';
import { createChatController } from './modules/chat/chat.controller.js';
import { createChatRouter } from './modules/chat/chat.routes.js';
import { createChatService } from './modules/chat/chat.service.js';
import { createFeedbackController } from './modules/feedback/feedback.controller.js';
import { createFeedbackRouter } from './modules/feedback/feedback.routes.js';
import { createInterviewsController } from './modules/interviews/interviews.controller.js';
import { createInterviewsRouter } from './modules/interviews/interviews.routes.js';
import { createInterviewsService } from './modules/interviews/interviews.service.js';
import { createJobsController } from './modules/jobs/jobs.controller.js';
import { createJobsRouter } from './modules/jobs/jobs.routes.js';
import { createJobsService } from './modules/jobs/jobs.service.js';
import { createReadinessController } from './modules/readiness/readiness.controller.js';
import { createReadinessRouter } from './modules/readiness/readiness.routes.js';
import { createResumesController } from './modules/resumes/resumes.controller.js';
import { createResumesRouter } from './modules/resumes/resumes.routes.js';
import { createResumesService } from './modules/resumes/resumes.service.js';
import { createRoadmapsController } from './modules/roadmaps/roadmaps.controller.js';
import { createRoadmapsRouter } from './modules/roadmaps/roadmaps.routes.js';
import { createRoadmapsService } from './modules/roadmaps/roadmaps.service.js';
import { createSkillsController } from './modules/skills/skills.controller.js';
import { createSkillsRouter } from './modules/skills/skills.routes.js';
import { createSkillsService } from './modules/skills/skills.service.js';
import { createUsersController } from './modules/users/users.controller.js';
import { createUsersRouter } from './modules/users/users.routes.js';
import { createUsersService } from './modules/users/users.service.js';
import { AppError } from './utils/AppError.js';
import { asyncHandler } from './utils/asyncHandler.js';
import { sendSuccess } from './utils/response.js';

/**
 * Builds the hardened Express API Gateway application.
 * @param {object} config Validated environment configuration from `parseEnv` / `loadEnv`
 * @param {object} [deps]
 */
export function createApp(config, deps = {}) {
  const app = express();
  const logger = deps.logger || createLogger({ level: config.LOG_LEVEL, env: config.NODE_ENV });
  const checkDb = deps.checkDbHealth || getDatabaseHealth;

  if (config.TRUST_PROXY) {
    app.set('trust proxy', 1);
  }

  app.disable('x-powered-by');
  app.use(requestIdMiddleware);
  app.use(helmet());

  const allowedOrigins = new Set(config.CORS_ALLOWED_ORIGINS_LIST);
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) {
          return callback(null, true);
        }
        return callback(new AppError(403, 'CORS_NOT_ALLOWED', 'Origin not allowed by CORS policy'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'X-Request-Id',
        'X-Requested-With',
        'Idempotency-Key',
      ],
    })
  );

  app.use(createHttpLogger(logger));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(nosqlGuardMiddleware);

  app.get(
    '/api/v1/health',
    asyncHandler(async (_req, res) => {
      const mongodbStatus = checkDb();
      const pythonHealth = deps.pythonClient
        ? await deps.pythonClient.checkHealth()
        : { status: 'not_configured', modelsLoaded: null };

      const overallStatus =
        mongodbStatus === 'connected' && pythonHealth.status !== 'unreachable' ? 'ok' : 'degraded';

      return sendSuccess(res, {
        data: {
          status: overallStatus,
          mongodb: mongodbStatus,
          pythonAi: pythonHealth.status,
        },
      });
    })
  );

  if (deps.mountApiV1 !== false) {
    const emailClient = deps.emailClient || createEmailClient(config, logger);
    const storageClient = deps.storageClient || createStorageClient(config);
    const pythonClient =
      deps.pythonClient ||
      createPythonAiClient({
        baseURL: config.PYTHON_SERVICE_URL,
        internalToken: config.PYTHON_SERVICE_TOKEN,
        timeoutMs: config.PYTHON_REQUEST_TIMEOUT_MS,
      });
    const limiters = createAuthLimiters(config, {
      skip: deps.skipRateLimits ? () => true : undefined,
    });
    const authenticate = createAuthMiddleware(config);

    const authService = createAuthService({ config, emailClient, logger });
    const authController = createAuthController({ authService, config });
    app.use('/api/v1/auth', createAuthRouter({ controller: authController, limiters }));

    const usersService = createUsersService({ storageClient, logger });
    const usersController = createUsersController({ usersService, config });
    app.use(
      '/api/v1/users',
      createUsersRouter({
        controller: usersController,
        authenticate,
        standardLimiter: limiters.standardApi,
      })
    );

    const resumesService = createResumesService({
      storageClient,
      pythonClient,
      logger,
      ...(deps.resumesServiceOptions || {}),
    });
    const resumesController = createResumesController({ resumesService });
    app.locals.resumesService = resumesService;
    app.use(
      '/api/v1/resumes',
      createResumesRouter({
        controller: resumesController,
        authenticate,
        limiters,
        maxFileSizeMb: config.MAX_FILE_SIZE_MB,
      })
    );

    const skillsService = createSkillsService({ pythonClient });
    const skillsController = createSkillsController({ skillsService });
    app.use(
      '/api/v1/skills',
      createSkillsRouter({
        controller: skillsController,
        authenticate,
        limiters,
      })
    );

    const jobFeedClient = deps.jobFeedClient || createJobFeedClient(config, logger);
    const jobsService = createJobsService({ pythonClient, jobFeedClient });
    const jobsController = createJobsController({ jobsService });
    app.use(
      '/api/v1/jobs',
      createJobsRouter({ controller: jobsController, authenticate, limiters })
    );

    const interviewsService = createInterviewsService({ pythonClient, config });
    const interviewsController = createInterviewsController({ interviewsService });
    app.use(
      '/api/v1/interviews',
      createInterviewsRouter({ controller: interviewsController, authenticate, limiters })
    );

    const assessmentsService = createAssessmentsService({ pythonClient });
    const assessmentsController = createAssessmentsController({ assessmentsService });
    app.use(
      '/api/v1/assessments',
      createAssessmentsRouter({ controller: assessmentsController, authenticate, limiters })
    );

    const roadmapsService = createRoadmapsService({ pythonClient, logger });
    const roadmapsController = createRoadmapsController({ roadmapsService });
    app.locals.roadmapsService = roadmapsService;
    app.use(
      '/api/v1/roadmaps',
      createRoadmapsRouter({ controller: roadmapsController, authenticate, limiters })
    );

    const readinessController = createReadinessController();
    app.use(
      '/api/v1/career-readiness',
      createReadinessRouter({
        controller: readinessController,
        authenticate,
        standardLimiter: limiters.standardApi,
      })
    );

    const applicationsService = createApplicationsService();
    const applicationsController = createApplicationsController({ applicationsService });
    app.use(
      '/api/v1/applications',
      createApplicationsRouter({
        controller: applicationsController,
        authenticate,
        standardLimiter: limiters.standardApi,
      })
    );

    const chatService = createChatService({ pythonClient, config });
    const chatController = createChatController({ chatService });
    app.use(
      '/api/v1/chat',
      createChatRouter({ controller: chatController, authenticate, limiters })
    );

    const feedbackController = createFeedbackController();
    app.use(
      '/api/v1/feedback',
      createFeedbackRouter({
        controller: feedbackController,
        authenticate,
        standardLimiter: limiters.standardApi,
      })
    );

    const adminService = createAdminService();
    const adminController = createAdminController({ adminService });
    app.use(
      '/api/v1/admin',
      createAdminRouter({
        controller: adminController,
        authenticate,
        standardLimiter: limiters.standardApi,
      })
    );

    mountSwaggerDocs(app, config);
  }

  if (typeof deps.mountRoutes === 'function') {
    deps.mountRoutes(app);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
