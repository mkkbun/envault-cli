import { Command } from "commander";
import { initCommand } from "./commands/init.js";
import { addCommand } from "./commands/add.js";
import { getCommand } from "./commands/get.js";
import { listCommand } from "./commands/list.js";
import { deleteCommand } from "./commands/delete.js";
import { exportCommand } from "./commands/export.js";
import { importCommand } from "./commands/import.js";
import { auditCommand } from "./commands/audit.js";
import { syncCommand } from "./commands/sync.js";
import { logger } from "./utils/logger.js";

const program = new Command();

program
  .name("envault")
  .description("Secure local environment variable manager and team secrets CLI")
  .version("1.0.0");

// Init Command
program
  .command("init")
  .description("Initialize secure envault workspace or create a new profile")
  .option("-p, --profile <name>", "Specific profile name to initialize (default: 'dev')", "dev")
  .option("-f, --force", "Overwrite existing profile and generate a fresh master key")
  .option("-k, --key <key>", "Supply your own external cryptographically strong 32-byte master key")
  .action(async (options) => {
    try {
      await initCommand({
        profile: options.profile,
        force: options.force,
        masterKey: options.key,
      });
    } catch (error: any) {
      logger.error(error.message || "Initialization failed.");
    }
  });

// Add Command
program
  .command("add")
  .description("Store or update one or more environment secrets in the active vault")
  .argument("<keys...>", "Secret assignments formatted as KEY=value pairs")
  .option("-p, --profile <name>", "Execute on a specific profile vault")
  .action(async (keyValueArgs, options) => {
    try {
      await addCommand(keyValueArgs, { profile: options.profile });
    } catch (error: any) {
      logger.error(error.message || "Failed to add secrets.");
    }
  });

// Get Command
program
  .command("get")
  .description("Fetch a decrypted secret key value")
  .argument("<key>", "The name of the environment variable key to look up")
  .option("-p, --profile <name>", "Execute lookup on a specific profile vault")
  .option("--raw", "Output only the raw value (omits formatting, ideal for pipes)")
  .action(async (key, options) => {
    try {
      await getCommand(key, { profile: options.profile, raw: options.raw });
    } catch (error: any) {
      logger.error(error.message || "Failed to retrieve secret.");
    }
  });

// List Command
program
  .command("list")
  .description("Render a secure table of all secrets inside the active vault")
  .option("-p, --profile <name>", "Render specific profile secrets list")
  .option("-r, --reveal", "Unhide and print plain-text secret values")
  .action(async (options) => {
    try {
      await listCommand({ profile: options.profile, reveal: options.reveal });
    } catch (error: any) {
      logger.error(error.message || "Failed to list secrets.");
    }
  });

// Delete Command
program
  .command("delete")
  .description("Completely purge a secret key from the active vault")
  .argument("<key>", "The name of the secret key to purge")
  .option("-p, --profile <name>", "Execute on a specific profile vault")
  .action(async (key, options) => {
    try {
      await deleteCommand(key, { profile: options.profile });
    } catch (error: any) {
      logger.error(error.message || "Failed to delete key.");
    }
  });

// Export Command
program
  .command("export")
  .description("Decrypt vault and export secrets into standard dotenv file")
  .option("-p, --profile <name>", "Export secrets from a specific profile vault")
  .option("-o, --output <path>", "Exclusionary file path (default: '.env')", ".env")
  .option("--skip-gitignore", "Bypass automatic addition of files to .gitignore")
  .action(async (options) => {
    try {
      await exportCommand({
        profile: options.profile,
        output: options.output,
        skipGitignore: options.skipGitignore,
      });
    } catch (error: any) {
      logger.error(error.message || "Export failed.");
    }
  });

// Import Command
program
  .command("import")
  .description("Load clean dotenv file into the encrypted vault")
  .option("-p, --profile <name>", "Merge parsed file into a specific profile vault")
  .option("-i, --input <path>", "Input file path (default: '.env')", ".env")
  .action(async (options) => {
    try {
      await importCommand({
        profile: options.profile,
        input: options.input,
      });
    } catch (error: any) {
      logger.error(error.message || "Import failed.");
    }
  });

// Audit Command
program
  .command("audit")
  .description("Inspect chronological, localized security access streams")
  .action(() => {
    try {
      auditCommand();
    } catch (error: any) {
      logger.error(error.message || "Failed to read security audit.");
    }
  });

// Sync Command
program
  .command("sync")
  .description("Synchronize project vault configurations across teams or systems")
  .option("--push", "Push local encrypted vault copy to the team registry")
  .option("--pull", "Pull encrypted team secrets registry down to local workspace")
  .option("-p, --profile <name>", "Perform sync on a specific profile vault")
  .option("-t, --token <token>", "Secure API synchronization webhook credentials token")
  .action(async (options) => {
    try {
      await syncCommand({
        push: options.push,
        pull: options.pull,
        profile: options.profile,
        token: options.token,
      });
    } catch (error: any) {
      logger.error(error.message || "Sync operation failed.");
    }
  });

// Parse commands
program.parse(process.argv);
