import crypto from "node:crypto";
import { isProduction } from "@/config/env";

export interface TokenPayload {
  userId: bigint | string;
  version: number;
  expiresAt: number; // Unix timestamp in seconds
  ip?: string;
  ipHash?: string;
}

const FLAG_IP_BOUND = 0x80;
const TYPE_MASK = 0x7f;

export function normalizeClientIp(ip: string): string {
  const clean = ip.trim().toLowerCase().replace(/^::ffff:/, "");
  return clean === "127.0.0.1" || clean === "::1" || clean === "localhost" ? "loopback" : clean;
}

export function hashClientIp(ip: string): Buffer {
  return crypto.createHash("sha256").update(normalizeClientIp(ip)).digest().subarray(0, 8);
}

export function isIpHashMatch(expectedHex: string, clientIp: string): boolean {
  if (!expectedHex || !clientIp) return false;
  const expected = Buffer.from(expectedHex, "hex");
  if (expected.length !== 8) return false;
  return crypto.timingSafeEqual(expected, hashClientIp(clientIp));
}

const TOKEN_MASTER_SECRET = process.env.TOKEN_MASTER_SECRET;
if (!TOKEN_MASTER_SECRET && (isProduction || (process.env.NODE_ENV !== "development" && process.env.NODE_ENV !== "test"))) {
  throw new Error("FATAL: TOKEN_MASTER_SECRET environment variable is missing!");
}

const MASTER_KEY = TOKEN_MASTER_SECRET
  ? crypto.createHash("sha256").update(TOKEN_MASTER_SECRET).digest()
  : crypto.randomBytes(32);

/**
 * Packs payload into a compact Buffer:
 * - 1 byte type flag (0x01 = BigInt uint64, 0x02 = String UTF-8)
 * - 4 bytes expiresAt (uint32be)
 * - 4 bytes version (uint32be)
 * - N bytes userId data
 */
function packPayload(payload: TokenPayload): Buffer {
  const isBigInt = typeof payload.userId === "bigint";
  const userBuf = isBigInt
    ? (() => {
      const b = Buffer.allocUnsafe(8);
      b.writeBigUInt64BE(payload.userId as bigint, 0);
      return b;
    })()
    : Buffer.from(payload.userId as string, "utf8");

  const ipBuf = payload.ip
    ? hashClientIp(payload.ip)
    : payload.ipHash
      ? Buffer.from(payload.ipHash, "hex").subarray(0, 8)
      : null;

  const baseType = isBigInt ? 0x01 : 0x02;
  const header = Buffer.allocUnsafe(9);
  header.writeUInt8(ipBuf && ipBuf.length === 8 ? (baseType | FLAG_IP_BOUND) : baseType, 0);
  header.writeUInt32BE(payload.expiresAt, 1);
  header.writeUInt32BE(payload.version >>> 0, 5);

  return ipBuf && ipBuf.length === 8
    ? Buffer.concat([header, ipBuf, userBuf])
    : Buffer.concat([header, userBuf]);
}

/**
 * Unpacks Buffer back to TokenPayload:
 */
function unpackPayload(buf: Buffer): TokenPayload | null {
  if (buf.length < 9) return null;
  const rawFlag = buf.readUInt8(0);
  const hasIp = (rawFlag & FLAG_IP_BOUND) !== 0;
  const typeFlag = rawFlag & TYPE_MASK;
  const expiresAt = buf.readUInt32BE(1);
  const version = buf.readUInt32BE(5);

  let offset = 9;
  let ipHash: string | undefined;
  if (hasIp) {
    if (buf.length < 17) return null;
    ipHash = buf.subarray(9, 17).toString("hex");
    offset = 17;
  }

  let userId: bigint | string;
  if (typeFlag === 0x01) {
    if (buf.length !== offset + 8) return null;
    userId = buf.readBigUInt64BE(offset);
  } else if (typeFlag === 0x02) {
    userId = buf.subarray(offset).toString("utf8");
    if (!userId) return null;
  } else {
    return null;
  }

  return ipHash ? { userId, version, expiresAt, ipHash } : { userId, version, expiresAt };
}

/**
 * Encrypts payload with AES-256-GCM.
 * Layout: [12B IV] + [16B AuthTag] + [Ciphertext] -> Base64URL
 */
export function mintToken(
  payload: TokenPayload,
  key: Buffer = MASTER_KEY,
): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const packed = packPayload(payload);
  const ciphertext = Buffer.concat([cipher.update(packed), cipher.final()]);
  const tag = cipher.getAuthTag();

  const combined = Buffer.concat([iv, tag, ciphertext]);
  return combined.toString("base64url");
}

/**
 * Verifies and decrypts token with AES-256-GCM.
 * Returns payload or null if invalid/expired/tampered.
 */
export function parseToken(
  tokenStr: string,
  key: Buffer = MASTER_KEY,
): TokenPayload | null {
  try {
    if (!tokenStr || typeof tokenStr !== "string") return null;
    const raw = Buffer.from(tokenStr, "base64url");
    if (raw.length < 28 + 9) return null; // 12 IV + 16 Tag + min 9 Payload

    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const ciphertext = raw.subarray(28);

    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);

    const payload = unpackPayload(decrypted);
    if (!payload) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.expiresAt < nowSec) return null;

    return payload;
  } catch {
    return null;
  }
}
