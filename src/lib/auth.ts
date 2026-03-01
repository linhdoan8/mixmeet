import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const SALT_ROUNDS = 12;

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is not set");
  }
  return secret;
}

/**
 * Hash a plaintext password using bcrypt.
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * Verify a plaintext password against a bcrypt hash.
 */
export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Generate a signed JWT for the given userId.
 * Expires in 7 days by default.
 */
export function generateToken(userId: string): string {
  return jwt.sign({ userId }, getJwtSecret(), { expiresIn: "7d" });
}

/**
 * Verify and decode a JWT token.
 * Returns the decoded payload with userId.
 */
export function verifyToken(token: string): { userId: string } {
  const decoded = jwt.verify(token, getJwtSecret()) as { userId: string };
  return { userId: decoded.userId };
}

/**
 * Extract Bearer token from an incoming Request, verify it,
 * and return the authenticated userId.
 * Throws if the token is missing or invalid.
 */
export async function authenticateRequest(
  req: Request
): Promise<{ userId: string }> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    throw new AuthError("Missing Authorization header");
  }

  const parts = authHeader.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer") {
    throw new AuthError("Invalid Authorization header format. Expected: Bearer <token>");
  }

  const token = parts[1];

  try {
    const payload = verifyToken(token);
    return { userId: payload.userId };
  } catch {
    throw new AuthError("Invalid or expired token");
  }
}

/**
 * Custom error class for authentication failures.
 * Used by the apiHandler to return 401 responses.
 */
export class AuthError extends Error {
  public statusCode = 401;

  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}
