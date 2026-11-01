import swaggerJSDoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import type { Express } from 'express';

const options: swaggerJSDoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Boardgames Community & Business Platform API',
      version: '1.0.0',
      description:
        'REST API documentation for the comprehensive board game community, marketplace, and venue platform.',
    },
    servers: [
      {
        url: 'http://localhost:4000',
        description: 'Local Development Server',
      },
    ],
    tags: [
      { name: 'Health', description: 'API health and operational checks' },
      { name: 'Auth', description: 'Authentication and authorization endpoints' },
      { name: 'Users', description: 'User profiles and account management' },
      { name: 'Games', description: 'Central board game database and catalog' },
      { name: 'Collection', description: 'Player personal board game collections, favorites, and wishlist' },
      { name: 'Sessions', description: 'Player matchmaking, sessions, in-game chat, and live game states' },
      { name: 'Plugins', description: 'Community custom gaming plugins and interactive board game extensions' },
      { name: 'Admin', description: 'Administration panel, global review queue, and system moderation' },
      { name: 'Matches', description: 'Match logging, progress, and game history' },
      { name: 'Venues', description: 'Board game venues, company profiles, and table reservations' },
      { name: 'Tournaments', description: 'Tournament organization and bracket management' },
      { name: 'Marketplace', description: 'Community marketplace for buying and selling board games' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Provide your JWT access token in the format: Bearer <token>',
        },
      },
      schemas: {
        ErrorResponse: {
          type: 'object',
          properties: {
            error: {
              type: 'string',
              example: 'An unexpected error occurred on the server.',
            },
          },
        },
        ValidationErrorResponse: {
          type: 'object',
          properties: {
            error: {
              type: 'string',
              example: 'Invalid input payload.',
            },
            details: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  field: { type: 'string', example: 'email' },
                  message: { type: 'string', example: 'Invalid email address format.' },
                },
              },
            },
          },
        },
        UserRole: {
          type: 'string',
          enum: ['USER', 'BUSINESS_OWNER', 'BUSINESS_EMPLOYEE', 'ADMIN'],
          example: 'USER',
        },
        Role: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid', example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' },
            name: { type: 'string', example: 'USER' },
          },
        },
        User: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid', example: 'c3f1b4a2-9e32-4e4b-9e6b-123456789abc' },
            email: { type: 'string', format: 'email', example: 'player@boardgames.com' },
            username: { type: 'string', example: 'meeple_master' },
            role: { type: 'string', example: 'USER' },
            avatarUrl: { type: 'string', nullable: true, example: 'https://example.com/avatar.png' },
            bio: { type: 'string', nullable: true, example: 'Board game enthusiast and deck-building fan.' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        Game: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid', example: 'd290f1ee-6c54-4b01-90e6-d701748f0851' },
            title: { type: 'string', example: 'Catan' },
            description: {
              type: 'string',
              nullable: true,
              example: 'Picture yourself in the era of discoveries: after a long voyage, your ships have reached the coast of an uncharted island.',
            },
            minPlayers: { type: 'integer', example: 3 },
            maxPlayers: { type: 'integer', example: 4 },
            playTimeMinutes: { type: 'integer', nullable: true, example: 75 },
            minAge: { type: 'integer', nullable: true, example: 10 },
            category: { type: 'string', nullable: true, example: 'Strategy' },
            imageUrl: { type: 'string', nullable: true, example: 'https://example.com/catan.jpg' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
  },
  apis: ['./src/**/*.ts'],
};

export const swaggerSpec = swaggerJSDoc(options);

/**
 * Mounts Swagger UI and OpenAPI JSON endpoints onto the Express application.
 */
export function setupSwagger(app: Express): void {
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  app.get('/api-docs.json', (_req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
  });
}
