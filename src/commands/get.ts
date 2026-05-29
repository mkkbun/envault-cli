import { readConfig, getVaultPath, logAuditEvent } from "../lib/config.js";
import { getMasterKey } from "../lib/keychain.js";
import { decryptVault } from "../lib/vault.js";
import { logger } from "../utils/logger.js";
import { VaultNotFoundError, DecryptionError } from "../utils/errors.js";
import * as fs from "fs";

/**
 * Retrieves a single secret's value from the encrypted vault.
 */
export async function getCommand(key: string, options: { profile?: string; raw?: boolean } = {}): Promise<string | null> {
  const config = readConfig();
  if (!config) {
    throw new Error("Envault workspace not initialized. Run 'envault init' first.");
  }

  const profile = options.profile || config.activeProfile;
  const vaultPath = getVaultPath(profile);
  const targetKey = key.trim().toUpperCase();

  if (!fs.existsSync(vaultPath)) {
    throw new VaultNotFoundError(profile);
  }

  const masterKey = await getMasterKey(config.projectId, profile);
  if (!masterKey) {
    throw new Error(`Master Key for profile "${profile}" is required to decrypt.`);
  }

  const vaultPayload = JSON.parse(fs.readFileSync(vaultPath, "utf8"));
  let secrets = {};
  try {
    secrets = decryptVault(vaultPayload, masterKey);
  } catch {
    throw new DecryptionError();
  }

  if (!(targetKey in secrets)) {
    logger.error(`Key "${targetKey}" not found in current vault profile [${profile}].`);
    return null;
  }

  const val = secrets[targetKey];

  logAuditEvent("GET_KEY", `Accessed value of key: "${targetKey}" in profile "${profile}".`);

  if (options.raw) {
    // Just print the raw value for terminal pipeline usages
    process.stdout.write(val);
  } else {
    logger.key(targetKey, val);
  }

  return val;
}
