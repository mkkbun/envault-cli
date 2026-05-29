import { readConfig, getVaultPath, logAuditEvent } from "../lib/config.js";
import { getMasterKey } from "../lib/keychain.js";
import { decryptVault } from "../lib/vault.js";
import { logger } from "../utils/logger.js";
import { VaultNotFoundError, DecryptionError } from "../utils/errors.js";
import * as fs from "fs";

export interface ListOptions {
  profile?: string;
  reveal?: boolean;
}

/**
 * Lists all active secrets in the vault, masking values unless --reveal is specified.
 */
export async function listCommand(options: ListOptions = {}): Promise<Record<string, string>> {
  const config = readConfig();
  if (!config) {
    throw new Error("Envault workspace not initialized. Run 'envault init' first.");
  }

  const profile = options.profile || config.activeProfile;
  const reveal = !!options.reveal;
  const vaultPath = getVaultPath(profile);

  if (!fs.existsSync(vaultPath)) {
    throw new VaultNotFoundError(profile);
  }

  const masterKey = await getMasterKey(config.projectId, profile);
  if (!masterKey) {
    throw new Error(`Master Key for profile "${profile}" is required to decrypt the vault.`);
  }

  const vaultPayload = JSON.parse(fs.readFileSync(vaultPath, "utf8"));
  let secrets: Record<string, string> = {};
  try {
    secrets = decryptVault(vaultPayload, masterKey);
  } catch {
    throw new DecryptionError();
  }

  const keys = Object.keys(secrets);
  
  logger.title(`Secrets List: Profile [${profile}]`);
  
  if (keys.length === 0) {
    logger.info("This vault profile is currently empty. Add keys using 'envault add KEY=VALUE'");
    return {};
  }

  logAuditEvent("LIST_KEYS", `Listed all keys (${keys.length}) of profile "${profile}" (reveal: ${reveal}).`);

  const pad = (s: string, n: number) => (s.length >= n ? s.slice(0, n) : s + " ".repeat(n - s.length));

  // Print table header
  console.log(`\x1b[1m\x1b[34m${pad("KEY NAME", 25)} ${pad("VALUE", 30)} ${pad("STATUS", 12)}\x1b[0m`);
  console.log("-".repeat(70));

  for (const key of keys) {
    const rawVal = secrets[key];
    let displayVal = "•".repeat(10);
    
    if (reveal) {
      displayVal = rawVal;
    } else if (rawVal.length > 6) {
      // Partial masking for helper recognition of credentials
      displayVal = rawVal.slice(0, 3) + "•".repeat(Math.min(8, rawVal.length - 4)) + rawVal.slice(-1);
    }
    
    console.log(`${pad(key, 25)} ${pad(displayVal, 30)} \x1b[32m${pad("Encrypted", 12)}\x1b[0m`);
  }

  console.log("-".repeat(70));
  logger.info(`Total key-value secret pairs: ${keys.length}`);
  if (!reveal) {
    logger.info(`Values are partially masked. Pass '--reveal' or '-r' to view full plaintext values.`);
  }

  return secrets;
}
