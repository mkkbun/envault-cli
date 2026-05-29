import * as fs from "fs";
import * as path from "path";
import * as os from "os";

// Keytar is an optional dependency since native builds can fail in Linux CI/Docker
let keytar: any = null;
try {
  // Try importing keytar dynamically to survive environments without compilation
  keytar = require("keytar");
} catch {
  // Graceful fallback is active
}

const SERVICE_NAME = "envault-cli";
const GLOBAL_KEYS_DIR = path.join(os.homedir(), ".config", "envault");
const GLOBAL_KEYS_FILE = path.join(GLOBAL_KEYS_DIR, "keys.json");

/**
 * Ensures global key config folder exists.
 */
function ensureGlobalKeysDir() {
  if (!fs.existsSync(GLOBAL_KEYS_DIR)) {
    fs.mkdirSync(GLOBAL_KEYS_DIR, { recursive: true });
  }
}

/**
 * Stores a profile's master key in the keychain with global config fallback.
 */
export async function storeMasterKey(projectId: string, profile: string, masterKey: string): Promise<void> {
  const accountName = `${projectId}:${profile}`;
  if (keytar) {
    try {
      await keytar.setPassword(SERVICE_NAME, accountName, masterKey);
      return;
    } catch {
      // If native keychain access fails (e.g. key ring locked), fall back to protected filesystem storage
    }
  }

  // Fallback storage: ~/.config/envault/keys.json
  ensureGlobalKeysDir();
  let keysData: Record<string, string> = {};
  if (fs.existsSync(GLOBAL_KEYS_FILE)) {
    try {
      keysData = JSON.parse(fs.readFileSync(GLOBAL_KEYS_FILE, "utf8"));
    } catch {
      keysData = {};
    }
  }
  keysData[accountName] = masterKey;
  fs.writeFileSync(GLOBAL_KEYS_FILE, JSON.stringify(keysData, null, 2), {
    encoding: "utf8",
    mode: 0o600, // Read/write only for current user
  });
}

/**
 * Fetches a profile's master key from the keychain or global config fallback.
 */
export async function getMasterKey(projectId: string, profile: string): Promise<string | null> {
  const accountName = `${projectId}:${profile}`;
  
  // 1. Check process environment override (useful for CI/CD)
  const envVarName = `ENVAULT_MASTER_KEY_${profile.toUpperCase()}`;
  if (process.env[envVarName]) {
    return process.env[envVarName] || null;
  }
  if (process.env.ENVAULT_MASTER_KEY) {
    return process.env.ENVAULT_MASTER_KEY;
  }

  // 2. Try native keychain
  if (keytar) {
    try {
      const password = await keytar.getPassword(SERVICE_NAME, accountName);
      if (password) return password;
    } catch {
      // Fall through to filesystem if keychain is unavailable
    }
  }

  // 3. Fallback filesystem: ~/.config/envault/keys.json
  if (fs.existsSync(GLOBAL_KEYS_FILE)) {
    try {
      const keysData = JSON.parse(fs.readFileSync(GLOBAL_KEYS_FILE, "utf8"));
      return keysData[accountName] || null;
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Removes a profile's master key from storage.
 */
export async function deleteMasterKey(projectId: string, profile: string): Promise<boolean> {
  const accountName = `${projectId}:${profile}`;
  let removed = false;

  if (keytar) {
    try {
      removed = await keytar.deletePassword(SERVICE_NAME, accountName);
    } catch {
      // Fall through
    }
  }

  if (fs.existsSync(GLOBAL_KEYS_FILE)) {
    try {
      const keysData = JSON.parse(fs.readFileSync(GLOBAL_KEYS_FILE, "utf8"));
      if (keysData[accountName]) {
        delete keysData[accountName];
        fs.writeFileSync(GLOBAL_KEYS_FILE, JSON.stringify(keysData, null, 2), "utf8");
        removed = true;
      }
    } catch {
      // Fall through
    }
  }

  return removed;
}
