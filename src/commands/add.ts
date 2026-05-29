import { readConfig, getVaultPath, logAuditEvent } from "../lib/config.js";
import { getMasterKey } from "../lib/keychain.js";
import { decryptVault, encryptVault } from "../lib/vault.js";
import { logger } from "../utils/logger.js";
import { VaultNotFoundError, DecryptionError } from "../utils/errors.js";
import * as fs from "fs";

export interface AddOptions {
  profile?: string;
  keyValue: string; // "KEY=value" or multiple space-separated if passed as array
}

/**
 * Adds or updates secret keys in the encrypted vault.
 */
export async function addCommand(keyValueArgs: string[], options: { profile?: string } = {}): Promise<void> {
  const config = readConfig();
  if (!config) {
    throw new Error("Envault workspace not initialized. Run 'envault init' first.");
  }

  const profile = options.profile || config.activeProfile;
  const vaultPath = getVaultPath(profile);

  if (!fs.existsSync(vaultPath)) {
    throw new VaultNotFoundError(profile);
  }

  const masterKey = await getMasterKey(config.projectId, profile);
  if (!masterKey) {
    throw new Error(`Master Key for profile "${profile}" could not be retrieved from secure storage. Please supply it via ENVAULT_MASTER_KEY env variable.`);
  }

  // Read and decrypt existing vault
  const vaultContent = JSON.parse(fs.readFileSync(vaultPath, "utf8"));
  let secrets = {};
  try {
    secrets = decryptVault(vaultContent, masterKey);
  } catch (err) {
    throw new DecryptionError();
  }

  const addedKeysList: string[] = [];

  for (const pair of keyValueArgs) {
    const eqIndex = pair.indexOf("=");
    if (eqIndex === -1) {
      logger.warn(`Skipping invalid key-value pair format: "${pair}". Must be in KEY=VALUE format.`);
      continue;
    }
    const key = pair.substring(0, eqIndex).trim().toUpperCase();
    const value = pair.substring(eqIndex + 1);

    if (!key) {
      logger.warn(`Skipping empty key inside: "${pair}"`);
      continue;
    }

    secrets[key] = value;
    addedKeysList.push(key);
  }

  if (addedKeysList.length === 0) {
    throw new Error("No valid key-value pairs were provided to add.");
  }

  // Re-encrypt and save
  const updatedVault = encryptVault(secrets, masterKey, profile);
  fs.writeFileSync(vaultPath, JSON.stringify(updatedVault, null, 2), "utf8");

  // Log in Audit Vault
  for (const key of addedKeysList) {
    logAuditEvent("ADD_OR_UPDATE_KEY", `Created/updated key: "${key}" in profile "${profile}".`);
    logger.success(`Key added/updated: ${key}`);
  }

  logger.info(`Vault [${profile}] updated and re-encrypted successfully.`);
}
