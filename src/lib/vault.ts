import * as crypto from "crypto";

export interface EncryptedVaultPayload {
  version: string;
  profile: string;
  salt: string;
  iv: string;
  ciphertext: string;
  tag: string;
  updatedAt: string;
}

export interface DecryptedSecrets {
  [key: string]: string;
}

const ALGORITHM = "aes-256-gcm";
const KEY_LENGTH = 32; // 256 bits
const IV_LENGTH = 12;  // 96 bits for GCM
const SALT_LENGTH = 16;
const ITERATIONS = 100000;
const DIGEST = "sha256";

/**
 * Derives a secure 256-bit encryption key from a master key using PBKDF2.
 */
export function deriveKey(masterKey: string, salt: Buffer): Buffer {
  return crypto.pbkdf2Sync(masterKey, salt, ITERATIONS, KEY_LENGTH, DIGEST);
}

/**
 * Encrypts a secrets dictionary with a master key using AES-256-GCM.
 */
export function encryptVault(
  secrets: DecryptedSecrets,
  masterKey: string,
  profile: string = "dev"
): EncryptedVaultPayload {
  const salt = crypto.randomBytes(SALT_LENGTH);
  const iv = crypto.randomBytes(IV_LENGTH);
  const key = deriveKey(masterKey, salt);

  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const plaintext = JSON.stringify(secrets);
  
  let ciphertext = cipher.update(plaintext, "utf8", "hex");
  ciphertext += cipher.final("hex");
  
  const tag = cipher.getAuthTag().toString("hex");

  return {
    version: "1.0.0",
    profile,
    salt: salt.toString("hex"),
    iv: iv.toString("hex"),
    ciphertext,
    tag,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Decrypts an encrypted vault payload with a master key using AES-256-GCM.
 */
export function decryptVault(
  payload: EncryptedVaultPayload,
  masterKey: string
): DecryptedSecrets {
  try {
    const salt = Buffer.from(payload.salt, "hex");
    const iv = Buffer.from(payload.iv, "hex");
    const tag = Buffer.from(payload.tag, "hex");
    const key = deriveKey(masterKey, salt);

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);

    let decrypted = decipher.update(payload.ciphertext, "hex", "utf8");
    decrypted += decipher.final("utf8");

    return JSON.parse(decrypted) as DecryptedSecrets;
  } catch (error) {
    throw new Error("Failed to decrypt vault. Please verify your Master Key or ensure the files have not been corrupted.");
  }
}

/**
 * Generates a cryptographically secure random Master Key for a new vault initialization.
 */
export function generateMasterKey(): string {
  return crypto.randomBytes(32).toString("hex");
}
