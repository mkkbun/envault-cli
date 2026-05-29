import { readAuditLogs } from "../lib/config.js";
import { logger } from "../utils/logger.js";

/**
 * Outputs a formatted list of chronological security operations.
 */
export function auditCommand(): void {
  logger.title("Envault Audit Logs");

  const logs = readAuditLogs();
  
  if (logs.length === 0) {
    logger.info("Audit log is empty. Actions will be logged once you build, view, or modify keys.");
    return;
  }

  const pad = (s: string, n: number) => (s.length >= n ? s.slice(0, n) : s + " ".repeat(n - s.length));

  console.log(`\x1b[1m\x1b[35m${pad("TIMESTAMP", 26)} ${pad("ACTOR", 12)} ${pad("OPERATION", 20)} DETAILS\x1b[0m`);
  console.log("-".repeat(100));

  // Print entries (newest on top or chronological, let's show chronological)
  for (const log of logs) {
    // Parser: [2026-05-28T14:14:28Z] [local-user] ACTION: GET_KEY | DETAILS: Accessed value of key:...
    const regex = /^\[([^\]]+)\]\s+\[([^\]]+)\]\s+ACTION:\s+([^\s|]+)\s+\|\s+DETAILS:\s+(.*)$/;
    const match = log.match(regex);

    if (match) {
      const [_, timestamp, actor, action, details] = match;
      const formattedTime = new Date(timestamp).toLocaleString();
      console.log(`${pad(formattedTime, 26)} ${pad(actor, 12)} \x1b[33m${pad(action, 20)}\x1b[0m ${details}`);
    } else {
      // Print raw line if parser fails
      console.log(log);
    }
  }

  console.log("-".repeat(100));
  logger.info(`Total audited actions logged: ${logs.length}`);
}
