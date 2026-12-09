import swaggerUi from 'swagger-ui-express';

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'CareerPilot AI API Gateway',
    version: '1.0.0',
    description:
      'REST API contract for CareerPilot AI (MERN Gateway + stateless Python FastAPI AI microservice).',
  },
  servers: [{ url: '/api/v1', description: 'API v1 Base Path' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      SuccessEnvelope: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string' },
          data: { type: 'object' },
        },
      },
      ErrorEnvelope: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
            },
          },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        summary: 'System health & upstream connectivity check',
        responses: { 200: { description: 'OK' } },
      },
    },
    '/auth/register': {
      post: {
        summary: 'Register candidate account',
        responses: { 201: { description: 'Created' } },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Authenticate & issue JWT + refresh cookie',
        responses: { 200: { description: 'OK' } },
      },
    },
    '/auth/refresh': {
      post: {
        summary: 'Rotate HTTP-only refresh token',
        responses: { 200: { description: 'OK' } },
      },
    },
    '/users/me': {
      get: {
        summary: 'Fetch current user account & career profile',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'OK' } },
      },
    },
    '/users/me/dashboard': {
      get: {
        summary: 'Aggregated KPIs, Career Readiness Score, matched jobs & recent activity',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'OK' } },
      },
    },
    '/resumes/upload': {
      post: {
        summary: 'Upload PDF/DOCX resume for async ATS scoring',
        security: [{ bearerAuth: [] }],
        responses: { 202: { description: 'Accepted' } },
      },
    },
    '/resumes/compare': {
      get: {
        summary: 'Compare two analyzed resume versions side-by-side',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'OK' } },
      },
    },
    '/skills/gap-analysis': {
      post: {
        summary: 'Compute mandatory vs optional skill gaps for a target career role',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'OK' } },
      },
    },
    '/jobs/recommended': {
      get: {
        summary: 'Personalized job & internship recommendations',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'OK' } },
      },
    },
    '/interviews': {
      post: {
        summary: 'Start AI mock interview session',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Created' } },
      },
    },
    '/assessments/{id}/start': {
      post: {
        summary: 'Start timed assessment attempt (strips answer keys)',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Created' } },
      },
    },
    '/roadmaps/generate': {
      post: {
        summary: 'Queue async 30/60/90-day learning roadmap generation',
        security: [{ bearerAuth: [] }],
        responses: { 202: { description: 'Accepted' } },
      },
    },
    '/career-readiness': {
      get: {
        summary: 'Fetch Career Readiness Score & pillar statuses',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'OK' } },
      },
    },
    '/chat/conversations/{id}/messages': {
      post: {
        summary: 'Send prompt to consented AI Career Assistant',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Created' } },
      },
    },
    '/applications': {
      get: {
        summary: 'List tracked job applications (Kanban & List)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'OK' } },
      },
      post: {
        summary: 'Track new job application',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Created' } },
      },
    },
    '/feedback': {
      post: {
        summary: 'Submit product feedback or bug report',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Created' } },
      },
    },
    '/admin/analytics/overview': {
      get: {
        summary: 'Admin platform analytics & AI usage overview',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'OK' }, 403: { description: 'Forbidden' } },
      },
    },
  },
};

export function mountSwaggerDocs(app, config) {
  if (config?.NODE_ENV === 'production') {
    return;
  }
  app.get('/api/v1/docs.json', (_req, res) => {
    res.json(openApiSpec);
  });
  app.use('/api/v1/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
}
