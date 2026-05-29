import { readConfig, getVaultPath, logAuditEvent } from "../lib/config.js";
import { getMasterKey } from "../lib/keychain.js";
import { decryptVault, encryptVault } from "../lib/vault.js";
import { logger } from "../utils/logger.js";
import { VaultNotFoundError, DecryptionError } from "../utils/errors.js";
import * as fs from "fs";
import * as path from "path";

export interface ImportOptions {
  profile?: string;
  input?: string;
}

/**
 * Parses a standard dotenv file into key-value pairs.
 */
function parseDotenvLines(content: string): Record<string, string> {
  const result: Record<string, string> = {};
  const lines = content.split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();
    // Skip empty lines and comment lines
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) {
      continue;
    }

    const rawKey = trimmed.substring(0, eqIndex).trim();
    let rawVal = trimmed.substring(eqIndex + 1).trim();

    // Strip wrapping quotes
    if (
      (rawVal.startsWith('"') && rawVal.endsWith('"')) ||
      (rawVal.startsWith("'") && rawVal.endsWith("'"))
    ) {
      rawVal = rawVal.substring(1, rawVal.length - 1);
    }

    if (rawKey) {
      result[rawKey.toUpperCase()] = rawVal;
    }
  }

  return result;
}

/**
 * Parses an existing .env file and merges its keys into the current encrypted vault.
 */
export async function importCommand(options: ImportOptions = {}): Promise<void> {
  const config = readConfig();
  if (!config) {
    throw new Error("Envault workspace not initialized. Run 'envault init' first.");
  }

  const profile = options.profile || config.activeProfile;
  const inputFile = options.input || ".env";
  const inputPath = path.resolve(process.cwd(), inputFile);

  if (!fs.existsSync(inputPath)) {
    throw new Error(`Import source file not found at path: "${inputFile}"`);
  }

  const vaultPath = getVaultPath(profile);
  if (!fs.existsSync(vaultPath)) {
    throw new VaultNotFoundError(profile);
  }

  const masterKey = await getMasterKey(config.projectId, profile);
  if (!masterKey) {
    throw new Error(`Master key for profile "${profile}" represents a required parameter.`);
  }

  // Parse source dotenv file
  const dotenvContent = fs.readFileSync(inputPath, "utf8");
  const parsedSecrets = parseDotenvLines(dotenvContent);
  const parsedKeys = Object.keys(parsedSecrets);

  if (parsedKeys.length === 0) {
    logger.warn(`No valid environment variables were found in "${inputFile}".`);
    return;
  }

  // Read current secrets list
  const vaultPayload = JSON.parse(fs.readFileSync(vaultPath, "utf8"));
  let existingSecrets = {};
  try {
    existingSecrets = decryptVault(vaultPayload, masterKey);
  } catch {
    throw new DecryptionError();
  }

  // Merge (new imports overwrite old ones)
  const mergedSecrets = { ...existingSecrets, ...parsedSecrets };

  // Sync encrypted vault
  const nextVaultPayload = encryptVault(mergedSecrets, masterKey, profile);
  fs.writeFileSync(vaultPath, JSON.stringify(nextVaultPayload, null, 2), "utf8");

  logAuditEvent("IMPORT_DOTENV_SECRETS", `Imported ${parsedKeys.length} keys from "${inputFile}" into profile "${profile}".`);
  logger.success(`Successfully imported ${parsedKeys.length} secret keys from "${inputFile}" into "${profile}" vault.`);
  
  for (const k of parsedKeys) {
    console.log(`  ➔  \x1b[32m[MERGED]\x1b[0m ${k}`);
  }
}
