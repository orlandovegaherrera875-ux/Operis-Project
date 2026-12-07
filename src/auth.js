import "dotenv/config";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32) {
  // Fail fast: a missing/weak secret means anyone could forge tokens.
  throw new Error("JWT_SECRET must be set in .env and be at least 32 characters long.");
}

const BCRYPT_ROUNDS = 12;

export const hashPassword = (plain) => bcrypt.hash(plain, BCRYPT_ROUNDS);
export const verifyPassword = (plain, hash) => bcrypt.compare(plain, hash);

// Compared against when the email doesn't exist, so login takes the same time
// whether or not the account exists (prevents user enumeration by timing).
export const DUMMY_HASH = bcrypt.hashSync("operis-timing-equalizer", BCRYPT_ROUNDS);

export function signToken(userId) {
  return jwt.sign({ sub: userId }, secret, { algorithm: "HS256", expiresIn: "7d" });
}

export function verifyToken(token) {
  // Pin the algorithm so a token can't pick its own (e.g. "none").
  return jwt.verify(token, secret, { algorithms: ["HS256"] });
}

/** Express middleware: requires "Authorization: Bearer <token>" and sets req.userId. */
export function requireAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization ?? "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Authentication required." });
  }
  try {
    req.userId = verifyToken(token).sub;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token." });
  }
}
