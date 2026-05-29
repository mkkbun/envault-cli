import { generateMasterKey, encryptVault } from "../lib/vault.js";
import { writeConfig, readConfig, logAuditEvent, getVaultPath, ensureEnvaultDir } from "../lib/config.js";
import { storeMasterKey } from "../lib/keychain.js";
import { logger } from "../utils/logger.js";
import * as fs from "fs";

export interface InitOptions {
  profile?: string;
  force?: boolean;
  masterKey?: string;
}

/**
 * Initializes a new envault workspace or a new profile in an existing workspace.
 */
export async function initCommand(options: InitOptions = {}): Promise<{ masterKey: string; profile: string }> {
  const profile = options.profile || "dev";
  const force = !!options.force;

  logger.title(`Initializing Envault Vault: [${profile}]`);

  let currentConfig = readConfig();
  const projectId = currentConfig?.projectId || `proj_${Math.random().toString(36).slice(2, 11)}`;
  
  const vaultPath = getVaultPath(profile);

  if (fs.existsSync(vaultPath) && !force) {
    logger.warn(`Vault for profile "${profile}" already exists.`);
    logger.info(`To re-initialize and generate a new key (WARNING: this will clear all secrets), run with --force.`);
    throw new Error(`Profile ${profile} already initialized.`);
  }

  // Determine or generate a Master Key
  let masterKey = options.masterKey;
  let isGenerated = false;

  if (!masterKey) {
    masterKey = generateMasterKey();
    isGenerated = true;
  }

  // Store master key in OS Keychain / Local Secure fallback
  await storeMasterKey(projectId, profile, masterKey);

  // Write initial blank encrypted vault
  ensureEnvaultDir();
  const initialSecrets = {};
  const encryptedPayload = encryptVault(initialSecrets, masterKey, profile);
  
  fs.writeFileSync(vaultPath, JSON.stringify(encryptedPayload, null, 2), "utf8");

  // Keep track of profiles in config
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

  logAuditEvent("INITIALIZE_VAULT", `Initialized profile "${profile}" with a ${isGenerated ? "newly generated" : "provided"} Master Key.`);

  logger.success(`Successfully initialized Envault vault for profile: "${profile}"`);
  logger.info(`Vault ciphertext saved: .envault/vault.${profile}.json`);
  
  if (isGenerated) {
    logger.warn(`CRITICAL Master Key Generated! Store this somewhere incredibly safe. If you lose this key, you lose access to all encrypted secrets forever:`);
    console.log(`\n\x1b[1m\x1b[35m  ${masterKey} \x1b[0m\n`);
    logger.info(`This Master Key has been securely linked to your system's keychain/credentials storage for automatic decryption during development.`);
  } else {
    logger.success(`Stored provided Master Key securely.`);
  }

  return { masterKey, profile };
}
