import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../db.js';
import type { RegisterInput, LoginInput } from '../schemas/auth.schema.js';

const JWT_SECRET = process.env.JWT_SECRET || 'default-secret-change-me';

/**
 * Handles user registration.
 * Finds or creates the requested role, creates user in DB, and generates a JWT.
 */
export async function register(req: Request<{}, {}, RegisterInput>, res: Response): Promise<void> {
  const { email, username, password, role = 'USER' } = req.body;

  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [{ email }, { username }],
    },
  });

  if (existingUser) {
    if (existingUser.email === email) {
      res.status(409).json({ error: 'A user with this email address already exists.' });
      return;
    }
    res.status(409).json({ error: 'A user with this username already exists.' });
    return;
  }

  // Find or create the role in the dedicated roles table
  const roleRecord = await prisma.role.upsert({
    where: { name: role },
    update: {},
    create: {
      name: role,
    },
  });

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: {
      email,
      username,
      passwordHash,
      roleId: roleRecord.id,
    },
    select: {
      id: true,
      email: true,
      username: true,
      avatarUrl: true,
      bio: true,
      createdAt: true,
      updatedAt: true,
      role: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role.name },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  res.status(201).json({
    message: 'User registered successfully.',
    user: {
      ...user,
      role: user.role.name,
    },
    token,
  });
}

/**
 * Handles user authentication (login).
 * Validates credentials against DB and generates a JWT token.
 */
export async function login(req: Request<{}, {}, LoginInput>, res: Response): Promise<void> {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      role: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  if (!user) {
    res.status(401).json({ error: 'Invalid email address or password.' });
    return;
  }

  const isValidPassword = await bcrypt.compare(password, user.passwordHash);
  if (!isValidPassword) {
    res.status(401).json({ error: 'Invalid email address or password.' });
    return;
  }

  if (user.isBanned) {
    res.status(403).json({
      error: 'Your account has been suspended by an administrator.',
      reason: user.banReason || 'Violation of community guidelines.',
    });
    return;
  }

  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role.name },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  res.json({
    message: 'Login successful.',
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      role: user.role.name,
      avatarUrl: user.avatarUrl,
      bio: user.bio,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
    token,
  });
}

/**
 * Retrieves the profile of the currently authenticated user.
 */
export async function getMe(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthorized access.' });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: {
      id: true,
      email: true,
      username: true,
      avatarUrl: true,
      bio: true,
      createdAt: true,
      updatedAt: true,
      role: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  if (!user) {
    res.status(404).json({ error: 'User profile not found.' });
    return;
  }

  res.json({
    user: {
      ...user,
      role: user.role.name,
    },
  });
}
