import { readConfig, getVaultPath, logAuditEvent } from "../lib/config.js";
import { getMasterKey } from "../lib/keychain.js";
import { decryptVault, encryptVault } from "../lib/vault.js";
import { logger } from "../utils/logger.js";
import { VaultNotFoundError, DecryptionError } from "../utils/errors.js";
import * as fs from "fs";

/**
 * Removes a key completely from the encrypted secrets store.
 */
export async function deleteCommand(keyName: string, options: { profile?: string } = {}): Promise<void> {
  const config = readConfig();
  if (!config) {
    throw new Error("Envault workspace not initialized. Run 'envault init' first.");
  }

  const profile = options.profile || config.activeProfile;
  const vaultPath = getVaultPath(profile);
  const targetKey = keyName.trim().toUpperCase();

  if (!fs.existsSync(vaultPath)) {
    throw new VaultNotFoundError(profile);
  }

  const masterKey = await getMasterKey(config.projectId, profile);
  if (!masterKey) {
    throw new Error(`Master Key for profile "${profile}" is required.`);
  }

  const vaultPayload = JSON.parse(fs.readFileSync(vaultPath, "utf8"));
  let secrets: Record<string, string> = {};
  try {
    secrets = decryptVault(vaultPayload, masterKey);
  } catch {
    throw new DecryptionError();
  }

  if (!(targetKey in secrets)) {
    throw new Error(`Key "${targetKey}" not found in current vault profile [${profile}].`);
  }

  delete secrets[targetKey];

  // Re-encrypt and save
  const updatedVault = encryptVault(secrets, masterKey, profile);
  fs.writeFileSync(vaultPath, JSON.stringify(updatedVault, null, 2), "utf8");

  logAuditEvent("DELETE_KEY", `Removed key "${targetKey}" from profile "${profile}".`);
  logger.success(`Successfully deleted key "${targetKey}" from profile "${profile}"`);
}
