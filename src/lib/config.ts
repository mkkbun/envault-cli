import * as fs from "fs";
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
  return path.join(process.cwd(), ENVAULT_DIR, `vault.${profile}.json`);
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
  const logLine = `[${timestamp}] [${operator}] ACTION: ${action} | DETAILS: ${details}\n`;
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
  return fs.readFileSync(auditPath, "utf8").trim().split("\n").filter(Boolean);
}
