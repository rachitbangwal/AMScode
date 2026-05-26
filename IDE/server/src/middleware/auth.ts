import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

// ─── JWT Secret Validation ──────────────────────────────────
// The server MUST NOT start with a missing or default JWT secret.
const _jwtSecret = process.env.JWT_SECRET;
const _jwtRefreshSecret = process.env.JWT_REFRESH_SECRET;

if (!_jwtSecret || _jwtSecret === 'change-me-to-a-strong-random-secret-key-at-least-32-chars') {
  console.error(
    '\n FATAL: JWT_SECRET is not configured or is still the default placeholder.\n' +
    '   Set a strong, random JWT_SECRET in your .env file.\n' +
    '   Example: JWT_SECRET=$(openssl rand -base64 48)\n'
  );
  process.exit(1);
}

if (!_jwtRefreshSecret || _jwtRefreshSecret === 'change-me-to-another-strong-random-secret-key') {
  console.error(
    '\n FATAL: JWT_REFRESH_SECRET is not configured or is still the default placeholder.\n' +
    '   Set a strong, random JWT_REFRESH_SECRET in your .env file.\n' +
    '   Example: JWT_REFRESH_SECRET=$(openssl rand -base64 48)\n'
  );
  process.exit(1);
}

// After validation, these are guaranteed to be strings
const JWT_SECRET: string = _jwtSecret;
const JWT_REFRESH_SECRET: string = _jwtRefreshSecret;

// ─── Expiry Configuration ───────────────────────────────────
const JWT_ACCESS_EXPIRY = (process.env.JWT_ACCESS_EXPIRY ?? '15m') as jwt.SignOptions['expiresIn'];
const JWT_REFRESH_EXPIRY = (process.env.JWT_REFRESH_EXPIRY ?? '7d') as jwt.SignOptions['expiresIn'];

// ─── Types ──────────────────────────────────────────────────
export interface JwtPayload {
  userId: string;
  email: string;
  role: string;
}

// ─── Access Token ───────────────────────────────────────────

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_ACCESS_EXPIRY });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, JWT_SECRET) as unknown as JwtPayload;
}

// ─── Refresh Token ──────────────────────────────────────────

export function signRefreshToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_REFRESH_SECRET, { expiresIn: JWT_REFRESH_EXPIRY });
}

export function verifyRefreshToken(token: string): JwtPayload {
  return jwt.verify(token, JWT_REFRESH_SECRET) as unknown as JwtPayload;
}

// ─── Express Middleware ─────────────────────────────────────

/** Express middleware: sets req.user if valid JWT present */
export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'No token provided' });
    return;
  }
  try {
    const token = header.slice(7);
    const payload = verifyToken(token);
    (req as any).user = payload;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/** Helper to get typed user from request */
export function getUser(req: Request): JwtPayload {
  return (req as any).user as JwtPayload;
}
