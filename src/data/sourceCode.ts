export const SOURCE_CODE_FILES = [
  {
    name: "tsup.config.ts",
    path: "/tsup.config.ts",
    language: "typescript",
    content: `import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["cjs", "esm"],
  dts: true,
  splitting: false,
  sourcemap: true,
  clean: true,
  minify: true,
  shims: true,
  external: ["keytar", "mock-fs"],
});`
  },
  {
    name: "src/lib/vault.ts",
    path: "/src/lib/vault.ts",
    language: "typescript",
    content: `import * as crypto from "crypto";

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
    tag: tag.toString("hex"),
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
}`
  },
  {
    name: "src/lib/config.ts",
    path: "/src/lib/config.ts",
    language: "typescript",
    content: `import * as fs from "fs";
import * as path from "path";
import { EnvaultError, VaultNotFoundError } from "../utils/errors.js";

export interface ProjectConfig {
  projectId: string;
  activeProfile: string;
  profiles: string[];
  teamSyncEnabled: boolean;
  apiUrl?: string;
  remoteProjectId?: string;
}

export const ENVAULT_DIR = ".envault";
const CONFIG_FILE = "config.json";
const AUDIT_FILE = "audit.log";

/**
 * Ensures the .envault directory exists.
 */
export function ensureEnvaultDir(): string {
  const dirPath = path.join(process.cwd(), ENVAULT_DIR);
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
  return dirPath;
}

/**
 * Gets the path to the project config file.
 */
export function getConfigPath(): string {
  return path.join(process.cwd(), ENVAULT_DIR, CONFIG_FILE);
}

/**
 * Gets the path to a specific profile vault file.
 */
export function getVaultPath(profile: string): string {
  return path.join(process.cwd(), ENVAULT_DIR, \`vault.\${profile}.json\`);
}

/**
 * Gets the path to the audit log file.
 */
export function getAuditLogPath(): string {
  return path.join(process.cwd(), ENVAULT_DIR, AUDIT_FILE);
}

/**
 * Writes or updates the local project config.
 */
export function writeConfig(config: ProjectConfig): void {
  ensureEnvaultDir();
  const configPath = getConfigPath();
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), "utf8");
}

/**
 * Reads the project config. Returns null if vault is not initialized.
 */
export function readConfig(): ProjectConfig | null {
  const configPath = getConfigPath();
  if (!fs.existsSync(configPath)) {
    return null;
  }
  try {
    const data = fs.readFileSync(configPath, "utf8");
    return JSON.parse(data) as ProjectConfig;
  } catch {
    return null;
  }
}

/**
 * Appends a security event to the local audit log.
 */
export function logAuditEvent(action: string, details: string, operator: string = "local-user"): void {
  ensureEnvaultDir();
  const auditPath = getAuditLogPath();
  const timestamp = new Date().toISOString();
  const logLine = \`[\${timestamp}] [\${operator}] ACTION: \${action} | DETAILS: \${details}\\n\`;
  fs.appendFileSync(auditPath, logLine, "utf8");
}

/**
 * Reads the local audit log as lines.
 */
export function readAuditLogs(): string[] {
  const auditPath = getAuditLogPath();
  if (!fs.existsSync(auditPath)) {
    return [];
  }
  return fs.readFileSync(auditPath, "utf8").trim().split("\\n").filter(Boolean);
}`
  },
  {
    name: "src/lib/keychain.ts",
    path: "/src/lib/keychain.ts",
    language: "typescript",
    content: `import * as fs from "fs";
import * as path from "path";
import * as os from "os";

let keytar: any = null;
try {
  keytar = require("keytar");
} catch {
  // Graceful fallback active
}

const SERVICE_NAME = "envault-cli";
const GLOBAL_KEYS_DIR = path.join(os.homedir(), ".config", "envault");
const GLOBAL_KEYS_FILE = path.join(GLOBAL_KEYS_DIR, "keys.json");

function ensureGlobalKeysDir() {
  if (!fs.existsSync(GLOBAL_KEYS_DIR)) {
    fs.mkdirSync(GLOBAL_KEYS_DIR, { recursive: true });
  }
}

export async function storeMasterKey(projectId: string, profile: string, masterKey: string): Promise<void> {
  const accountName = \`\${projectId}:\${profile}\`;
  if (keytar) {
    try {
      await keytar.setPassword(SERVICE_NAME, accountName, masterKey);
      return;
    } catch {}
  }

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
    mode: 0o600,
  });
}

export async function getMasterKey(projectId: string, profile: string): Promise<string | null> {
  const accountName = \`\${projectId}:\s{profile}\`;
  
  const envVarName = \`ENVAULT_MASTER_KEY_\${profile.toUpperCase()}\`;
  if (process.env[envVarName]) {
    return process.env[envVarName] || null;
  }
  if (process.env.ENVAULT_MASTER_KEY) {
    return process.env.ENVAULT_MASTER_KEY;
  }

  if (keytar) {
    try {
      const password = await keytar.getPassword(SERVICE_NAME, accountName);
      if (password) return password;
    } catch {}
  }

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

export async function deleteMasterKey(projectId: string, profile: string): Promise<boolean> {
  const accountName = \`\${projectId}:\${profile}\`;
  let removed = false;

  if (keytar) {
    try {
      removed = await keytar.deletePassword(SERVICE_NAME, accountName);
    } catch {}
  }

  if (fs.existsSync(GLOBAL_KEYS_FILE)) {
    try {
      const keysData = JSON.parse(fs.readFileSync(GLOBAL_KEYS_FILE, "utf8"));
      if (keysData[accountName]) {
        delete keysData[accountName];
        fs.writeFileSync(GLOBAL_KEYS_FILE, JSON.stringify(keysData, null, 2), "utf8");
        removed = true;
      }
    } catch {}
  }

  return removed;
}`
  },
  {
    name: "src/commands/init.ts",
    path: "/src/commands/init.ts",
    language: "typescript",
    content: `import { generateMasterKey, encryptVault } from "../lib/vault.js";
import { writeConfig, readConfig, logAuditEvent, getVaultPath } from "../lib/config.js";
import { storeMasterKey } from "../lib/keychain.js";
import { logger } from "../utils/logger.js";
import * as fs from "fs";

export interface InitOptions {
  profile?: string;
  force?: boolean;
  masterKey?: string;
}

export async function initCommand(options: InitOptions = {}): Promise<{ masterKey: string; profile: string }> {
  const profile = options.profile || "dev";
  const force = !!options.force;

  logger.title(\`Initializing Envault Vault: [\${profile}]\`);

  let currentConfig = readConfig();
  const projectId = currentConfig?.projectId || \`proj_\${Math.random().toString(36).slice(2, 11)}\`;
  
  const vaultPath = getVaultPath(profile);

  if (fs.existsSync(vaultPath) && !force) {
    logger.warn(\`Vault for profile "\${profile}" already exists.\`);
    throw new Error(\`Profile \${profile} already initialized.\`);
  }

  let masterKey = options.masterKey;
  let isGenerated = false;

  if (!masterKey) {
    masterKey = generateMasterKey();
    isGenerated = true;
  }

  await storeMasterKey(projectId, profile, masterKey);

  const initialSecrets = {};
  const encryptedPayload = encryptVault(initialSecrets, masterKey, profile);
  fs.writeFileSync(vaultPath, JSON.stringify(encryptedPayload, null, 2), "utf8");

  const existingProfiles = currentConfig?.profiles || [];
  const nextProfiles = Array.from(new Set([...existingProfiles, profile]));

  writeConfig({
    projectId,
    activeProfile: profile,
    profiles: nextProfiles,
    teamSyncEnabled: currentConfig?.teamSyncEnabled || false,
    apiUrl: currentConfig?.apiUrl,
    remoteProjectId: currentConfig?.remoteProjectId,
  });

  logAuditEvent("INITIALIZE_VAULT", \`Initialized profile "\${profile}" with master key.\`);
  logger.success(\`Successfully initialized Envault vault for profile: "\${profile}"\`);

  return { masterKey, profile };
}`
  },
  {
    name: "src/commands/add.ts",
    path: "/src/commands/add.ts",
    language: "typescript",
    content: `import { readConfig, getVaultPath, logAuditEvent } from "../lib/config.js";
import { getMasterKey } from "../lib/keychain.js";
import { decryptVault, encryptVault } from "../lib/vault.js";
import { logger } from "../utils/logger.js";
import { VaultNotFoundError, DecryptionError } from "../utils/errors.js";
import * as fs from "fs";

export async function addCommand(keyValueArgs: string[], options: { profile?: string } = {}): Promise<void> {
  const config = readConfig();
  if (!config) throw new Error("Envault workspace not initialized. Run 'envault init' first.");

  const profile = options.profile || config.activeProfile;
  const vaultPath = getVaultPath(profile);

  if (!fs.existsSync(vaultPath)) throw new VaultNotFoundError(profile);

  const masterKey = await getMasterKey(config.projectId, profile);
  if (!masterKey) throw new Error("Master Key not found.");

  const vaultContent = JSON.parse(fs.readFileSync(vaultPath, "utf8"));
  let secrets = decryptVault(vaultContent, masterKey);

  for (const pair of keyValueArgs) {
    const eqIndex = pair.indexOf("=");
    if (eqIndex === -1) continue;
    const key = pair.substring(0, eqIndex).trim().toUpperCase();
    const value = pair.substring(eqIndex + 1);

    secrets[key] = value;
    logAuditEvent("ADD_OR_UPDATE_KEY", \`Added/updated key: "\${key}" in profile "\${profile}".\`);
    logger.success(\`Key added/updated: \${key}\`);
  }

  const updatedVault = encryptVault(secrets, masterKey, profile);
  fs.writeFileSync(vaultPath, JSON.stringify(updatedVault, null, 2), "utf8");
}`
  },
  {
    name: "src/commands/export.ts",
    path: "/src/commands/export.ts",
    language: "typescript",
    content: `import { readConfig, getVaultPath, logAuditEvent } from "../lib/config.js";
import { getMasterKey } from "../lib/keychain.js";
import { decryptVault } from "../lib/vault.js";
import { logger } from "../utils/logger.js";
import * as fs from "fs";
import * as path from "path";

export async function exportCommand(options: { profile?: string, output?: string } = {}): Promise<void> {
  const config = readConfig();
  if (!config) throw new Error("Not initialized");

  const profile = options.profile || config.activeProfile;
  const outputFile = options.output || ".env";
  const vaultPath = getVaultPath(profile);

  const masterKey = await getMasterKey(config.projectId, profile);
  if (!masterKey) throw new Error("No master key");

  const vaultPayload = JSON.parse(fs.readFileSync(vaultPath, "utf8"));
  const secrets = decryptVault(vaultPayload, masterKey);

  let dotenvString = "# Exported securely using envault\\n";
  for (const [k, v] of Object.entries(secrets)) {
    dotenvString += \`\${k}=\${v}\\n\`;
  }

  fs.writeFileSync(path.join(process.cwd(), outputFile), dotenvString, "utf8");
  logAuditEvent("EXPORT_DOTENV", \`Exported secrets of "\${profile}" to "\${outputFile}".\`);
  logger.success(\`Exported decrypted secrets to \${outputFile}\`);
}`
  },
  {
    name: "src/index.ts",
    path: "/src/index.ts",
    language: "typescript",
    content: `#!/usr/bin/env node

import { Command } from "commander";
import { initCommand } from "./commands/init.js";
import { addCommand } from "./commands/add.js";
import { getCommand } from "./commands/get.js";
import { listCommand } from "./commands/list.js";
import { exportCommand } from "./commands/export.js";
import { auditCommand } from "./commands/audit.js";

const program = new Command();
program.name("envault").version("1.0.0");

program.command("init").action(async () => { /* ... */ });
program.command("add").action(async () => { /* ... */ });
program.command("list").action(async () => { /* ... */ });
program.command("get").action(async () => { /* ... */ });
program.command("export").action(async () => { /* ... */ });
program.command("audit").action(async () => { /* ... */ });

program.parse(process.argv);`
  }
];
