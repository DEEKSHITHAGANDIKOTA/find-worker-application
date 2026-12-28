export const swaggerDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Find Worker – Hyperlocal Daily Wage Job Marketplace API',
    version: '1.0.0',
    description:
      'Production REST API featuring PostgreSQL tsvector GIN full-text search, Redis TTL caching, ACID row-locked shift hiring (SELECT ... FOR UPDATE), 4-digit OTP shift check-in, wage ledger, and Socket.IO alerts.',
  },
  servers: [{ url: '/api', description: 'API Base Path' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/health': { get: { summary: 'Health & cache telemetry', tags: ['System'], responses: { '200': { description: 'OK' } } } },
    '/auth/register': { post: { summary: 'Register Worker or Employer', tags: ['Auth'], responses: { '201': { description: 'Created' } } } },
    '/auth/login': { post: { summary: 'Login and issue JWT access + refresh tokens', tags: ['Auth'], responses: { '200': { description: 'Authenticated' } } } },
    '/auth/refresh': { post: { summary: 'Rotate refresh token', tags: ['Auth'], responses: { '200': { description: 'Refreshed' } } } },
    '/jobs': {
      get: { summary: 'Full-text & geo-radius job search (tsvector + GIN + Redis)', tags: ['Jobs'], responses: { '200': { description: 'Job search results' } } },
      post: { summary: 'Employer posts a new shift', tags: ['Jobs'], security: [{ bearerAuth: [] }], responses: { '201': { description: 'Created' } } },
    },
    '/workers': { get: { summary: 'Search skilled workers by trade, availability, wage, distance', tags: ['Workers'], responses: { '200': { description: 'Worker search results' } } } },
    '/bookings/applications/{id}/hire': {
      post: { summary: 'Concurrency-safe hiring using SELECT ... FOR UPDATE & OTP generation', tags: ['Bookings'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Hired' } } },
    },
    '/bookings/applications/{id}/checkin': {
      post: { summary: 'Verify 4-digit shift check-in OTP', tags: ['Bookings'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Checked in' } } },
    },
    '/bookings/applications/{id}/complete': {
      post: { summary: 'Complete shift and generate Wage Ledger entry', tags: ['Bookings'], security: [{ bearerAuth: [] }], responses: { '200': { description: 'Completed' } } },
    },
  },
};
