import { readConfig, getVaultPath, logAuditEvent } from "../lib/config.js";
import { getMasterKey } from "../lib/keychain.js";
import { decryptVault } from "../lib/vault.js";
import { logger } from "../utils/logger.js";
import { VaultNotFoundError, DecryptionError } from "../utils/errors.js";
import * as fs from "fs";
import * as path from "path";

export interface ExportOptions {
  profile?: string;
  output?: string;
  skipGitignore?: boolean;
}

/**
 * Appends standard ignore entries to a directory's local .gitignore file.
 */
function protectGitignore() {
  const gitignorePath = path.join(process.cwd(), ".gitignore");
  const defaultIgnores = ["*master.key", ".env", ".envault/*.log"];
  
  let currentContent = "";
  if (fs.existsSync(gitignorePath)) {
    currentContent = fs.readFileSync(gitignorePath, "utf8");
  }

  const linesToAdd: string[] = [];
  for (const item of defaultIgnores) {
    if (!currentContent.includes(item)) {
      linesToAdd.push(item);
    }
  }

  if (linesToAdd.length > 0) {
    const divider = currentContent.endsWith("\n") || currentContent === "" ? "" : "\n";
    const addedContent = `${divider}\n# envault secure local key exemptions\n${linesToAdd.join("\n")}\n`;
    fs.appendFileSync(gitignorePath, addedContent, "utf8");
    logger.success(`Updated .gitignore to exempt secure local configurations (${linesToAdd.join(", ")}).`);
  }
}

/**
 * Decrypts a vault and exports variables to a dotenv form-factor.
 */
export async function exportCommand(options: ExportOptions = {}): Promise<void> {
  const config = readConfig();
  if (!config) {
    throw new Error("Envault workspace not initialized. Run 'envault init' first.");
  }

  const profile = options.profile || config.activeProfile;
  const outputFile = options.output || ".env";
  const vaultPath = getVaultPath(profile);

  if (!fs.existsSync(vaultPath)) {
    throw new VaultNotFoundError(profile);
  }

  const masterKey = await getMasterKey(config.projectId, profile);
  if (!masterKey) {
    throw new Error(`Master Key for profile "${profile}" could not be recovered.`);
  }

  const vaultPayload = JSON.parse(fs.readFileSync(vaultPath, "utf8"));
  let secrets: Record<string, string> = {};
  
  try {
    secrets = decryptVault(vaultPayload, masterKey);
  } catch {
    throw new DecryptionError();
  }

  // Compose dotenv structure
  let dotenvString = "# Exported securely using envault CLI tool\n";
  dotenvString += `# Profile: ${profile} | Exported: ${new Date().toLocaleString()}\n\n`;

  for (const [k, v] of Object.entries(secrets)) {
    // Escape value safely if it contains whitespace or spaces
    const cleanVal = v.includes(" ") || v.includes("\n") ? `"${v.replace(/"/g, '\\"')}"` : v;
    dotenvString += `${k}=${cleanVal}\n`;
  }

  fs.writeFileSync(path.join(process.cwd(), outputFile), dotenvString, "utf8");
  
  logAuditEvent("EXPORT_DOTENV", `Exported active secrets of "${profile}" vault to local file: "${outputFile}".`);

  logger.success(`Successfully exported decrypted vault secrets to: "${outputFile}"`);

  if (!options.skipGitignore) {
    protectGitignore();
  }
}
