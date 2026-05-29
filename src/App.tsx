import { useState, useRef, useEffect } from "react";
import { 
  motion, 
  AnimatePresence 
} from "motion/react";
import { 
  Terminal, 
  Shield, 
  Key, 
  Eye, 
  EyeOff, 
  Plus, 
  Trash2, 
  FileCode, 
  FolderGit, 
  Clock, 
  Copy, 
  Check, 
  RefreshCw, 
  ArrowRight, 
  Sliders, 
  Lock, 
  Unlock, 
  FileText, 
  Settings, 
  Award,
  Search,
  CloudLightning,
  CornerDownLeft
} from "lucide-react";
import { SOURCE_CODE_FILES } from "./data/sourceCode.js";
import { TerminalLine, SecretItem, EncryptedVaultMeta, ExplorerFile } from "./types.js";

// Helper to generate a simulated cryptographically random hex sequence
function genHex(length: number): string {
  const chars = "0123456789abcdef";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

// Generate secure simulated AES-256-GCM metadata for current secrets
function computeSimulatedPayload(secrets: Record<string, string>, profile: string): EncryptedVaultMeta {
  const salt = genHex(32);
  const iv = genHex(24); // 96 bits = 24 hex characters
  const authTag = genHex(32); // 128 bits = 32 hex chars
  
  // Create simulated encrypted format
  const keysStr = JSON.stringify(secrets);
  // Just hash or convert to realistic secret hex block
  let ciphertext = "";
  if (keysStr === "{}") {
    ciphertext = "4f8ac7bc3d77ea418a00bc91ff82a89c";
  } else {
    // Generate a beautiful, realistic AES block based on the real length
    ciphertext = genHex(Math.max(64, Math.floor(keysStr.length * 1.8)));
  }

  return {
    version: "1.0.0",
    profile,
    salt,
    iv,
    ciphertext,
    tag: authTag,
    updatedAt: new Date().toISOString()
  };
}

export default function App() {
  // --- INITIAL STATES ---
  const [projectId, setProjectId] = useState("proj_e8c319fba");
  const [activeProfile, setActiveProfile] = useState("dev");
  const [profiles, setProfiles] = useState(["dev", "staging", "prod"]);
  const [masterKeys, setMasterKeys] = useState<Record<string, string>>({
    dev: "ae38f9021b0dc369ad8e70a1c900bb39e2489c7ba98721c0adfe8162bdca90fd",
    staging: "9da8e24faeff8071bc88d929007abefca823908dbac7bbbd0ffd828aedca09fd",
    prod: "c9c22e4823abf6027ebd1b28de9a97bcfa1280fcb81fbbdcad2bf55543ad0bf2"
  });
  
  const [secrets, setSecrets] = useState<Record<string, Record<string, string>>>({
    dev: {
      PORT: "3000",
      DB_HOST: "postgres://db.internal:5432",
      JWT_SECRET: "gcm_sec_f98231cda2871b69",
      SENDGRID_API_KEY: "SG.ea28bc91fdfa30291ba72a",
      REDIS_URL: "redis://127.0.0.1:6379"
    },
    staging: {
      PORT: "8080",
      DB_HOST: "postgres://db-staging.internal:5432",
      JWT_SECRET: "jwt_sec_staging_ae810df2bc"
    },
    prod: {
      PORT: "443",
      DB_HOST: "postgres://prod-aurora-cluster.aws:5432",
      JWT_SECRET: "prod_enc_sec_889bf7ff00ba8b7c"
    }
  });

  const [auditLogs, setAuditLogs] = useState<string[]>([
    `[${new Date(Date.now() - 3600000).toISOString()}] [local-user] ACTION: INITIALIZE_VAULT | DETAILS: Initialized profile "dev" with master key.`,
    `[${new Date(Date.now() - 3400000).toISOString()}] [local-user] ACTION: ADD_OR_UPDATE_KEY | DETAILS: Created/updated key: "PORT" in profile "dev".`,
    `[${new Date(Date.now() - 3200000).toISOString()}] [local-user] ACTION: ADD_OR_UPDATE_KEY | DETAILS: Created/updated key: "DB_HOST" in profile "dev".`,
    `[${new Date(Date.now() - 3000000).toISOString()}] [local-user] ACTION: ADD_OR_UPDATE_KEY | DETAILS: Created/updated key: "JWT_SECRET" in profile "dev".`,
    `[${new Date(Date.now() - 2800000).toISOString()}] [local-user] ACTION: ADD_OR_UPDATE_KEY | DETAILS: Created/updated key: "SENDGRID_API_KEY" in profile "dev".`,
    `[${new Date(Date.now() - 1200000).toISOString()}] [local-user] ACTION: LIST_KEYS | DETAILS: Listed all keys (5) of profile "dev" (reveal: false).`
  ]);

  const [terminalLines, setTerminalLines] = useState<TerminalLine[]>([
    { text: "🛡 ENVAULT SECURE LOCAL KEYCHAIN INITIATED", type: "ascii", timestamp: new Date().toLocaleTimeString() },
    { text: "Type 'envault help' to view all secure commands.", type: "info", timestamp: new Date().toLocaleTimeString() },
    { text: "Active profile loaded: [dev]", type: "success", timestamp: new Date().toLocaleTimeString() }
  ]);

  const [terminalInput, setTerminalInput] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [revealAllSecrets, setRevealAllSecrets] = useState(false);
  const [currentSelectedFile, setCurrentSelectedFile] = useState(SOURCE_CODE_FILES[1]); // src/lib/vault.ts
  const [activeRightTab, setActiveRightTab] = useState<"crypto" | "code" | "audit">("code");
  const [secretSearch, setSecretSearch] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [exportFileAppeared, setExportFileAppeared] = useState(false);
  
  // Custom states for the interactive "Add Secret Form" in GUI
  const [newKeyInput, setNewKeyInput] = useState("");
  const [newValueInput, setNewValueInput] = useState("");

  const terminalEndRef = useRef<HTMLDivElement>(null);

  // Auto scroll terminal on update
  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [terminalLines]);

  // Compute active payload automatically based on current secrets
  const activeProfileSecrets = secrets[activeProfile] || {};
  const activePayload = computeSimulatedPayload(activeProfileSecrets, activeProfile);

  const addTerminalLine = (text: string, type: TerminalLine["type"]) => {
    const newLine: TerminalLine = {
      text,
      type,
      timestamp: new Date().toLocaleTimeString()
    };
    setTerminalLines(prev => [...prev, newLine]);
  };

  const handleCommandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = terminalInput.trim();
    if (!cmd) return;

    // Add to local terminal lines
    addTerminalLine(`$ ${cmd}`, "input");
    const updatedHistory = [...history, cmd];
    setHistory(updatedHistory);
    setHistoryIndex(updatedHistory.length);

    // Parse command arguments
    const parts = cmd.split(/\s+/);
    const baseCommand = parts[0];

    if (baseCommand === "clear") {
      setTerminalLines([]);
      setTerminalInput("");
      return;
    }

    if (baseCommand !== "envault") {
      addTerminalLine(`bash: command not found: ${baseCommand}. Try entering 'envault'`, "error");
      setTerminalInput("");
      return;
    }

    const subcommand = parts[1];
    if (!subcommand) {
      addTerminalLine("envault: missing secure subcommand. Enter 'envault help' to get guidance.", "warning");
      setTerminalInput("");
      return;
    }

    // Process secure subcommands
    switch (subcommand) {
      case "help":
      case "--help":
      case "-h":
        addTerminalLine("=== ENVAULT SECURE VAULT CLI HELPER ===", "info");
        addTerminalLine("  envault init                      Create stateful crypt-vault & master keys", "info");
        addTerminalLine("  envault init -p <profile>         Create distinct profile (e.g., staging, prod)", "info");
        addTerminalLine("  envault add KEY=value [K2=v2]     Add or modify secure values", "info");
        addTerminalLine("  envault get <KEY>                 Query individual secret keys", "info");
        addTerminalLine("  envault get <KEY> --raw           Plain-text only return (shell pipelines)", "info");
        addTerminalLine("  envault list                      Secure masked secrets view", "info");
        addTerminalLine("  envault list --reveal, -r         In-terminal plain-text list", "info");
        addTerminalLine("  envault delete <KEY>              Purge key entry permanently", "info");
        addTerminalLine("  envault export                    Dump to secure .env (auto-creates .gitignore)", "info");
        addTerminalLine("  envault import                    Parse and merge raw local .env keys", "info");
        addTerminalLine("  envault audit                     Print local team access stream", "info");
        addTerminalLine("  envault sync                      Synchronize encrypted registry with team server", "info");
        addTerminalLine("  clear                             Clear the current session scrollback", "info");
        break;

      case "init": {
        // Find profile flag
        const pIndex = parts.indexOf("-p");
        const profileFlagIndex = parts.indexOf("--profile");
        let targetProfile = "dev";
        if (pIndex !== -1 && parts[pIndex + 1]) {
          targetProfile = parts[pIndex + 1];
        } else if (profileFlagIndex !== -1 && parts[profileFlagIndex + 1]) {
          targetProfile = parts[profileFlagIndex + 1];
        }

        const force = parts.includes("-f") || parts.includes("--force");
        
        if (profiles.includes(targetProfile) && !force) {
          addTerminalLine(`envault: profile "${targetProfile}" already initialized. Use '--force' or '-f' option to overwrite.`, "warning");
          break;
        }

        // Generate Master Key
        const generatedKey = genHex(64);
        setMasterKeys(prev => ({ ...prev, [targetProfile]: generatedKey }));
        
        if (!profiles.includes(targetProfile)) {
          setProfiles(prev => [...prev, targetProfile]);
        }
        
        // Ensure secrets table is ready
        if (!secrets[targetProfile] || force) {
          setSecrets(prev => ({ ...prev, [targetProfile]: {} }));
        }

        setActiveProfile(targetProfile);

        // Security Log
        const newLog = `[${new Date().toISOString()}] [local-user] ACTION: INITIALIZE_VAULT | DETAILS: Initialized profile "${targetProfile}" with master key.`;
        setAuditLogs(prev => [...prev, newLog]);

        addTerminalLine(`✔ Successfully initialized Envault vault for profile: "${targetProfile}"`, "success");
        addTerminalLine(`Vault ciphertext saved: .envault/vault.${targetProfile}.json`, "info");
        addTerminalLine(`CRITICAL Master Key Generated! Save this securely:`, "warning");
        addTerminalLine(`🔑  ${generatedKey}`, "ascii");
        addTerminalLine(`Linked to system's keychain for automatic decoding.`, "success-dim");
        break;
      }

      case "add": {
        // Collect KEY=value parameters
        const assignments = parts.slice(2).filter(p => !p.startsWith("-") && p.includes("="));
        if (assignments.length === 0) {
          addTerminalLine("envault add: Incorrect use. Format: envault add KEY=value [K2=v2]", "error");
          break;
        }

        const profileIdx = parts.indexOf("-p");
        const profileFlagIdx = parts.indexOf("--profile");
        let targetProfile = activeProfile;
        if (profileIdx !== -1 && parts[profileIdx + 1]) {
          targetProfile = parts[profileIdx + 1];
        } else if (profileFlagIdx !== -1 && parts[profileFlagIdx + 1]) {
          targetProfile = parts[profileFlagIdx + 1];
        }

        if (!profiles.includes(targetProfile)) {
          addTerminalLine(`envault add: Profile "${targetProfile}" does not exist. Run 'envault init -p ${targetProfile}'`, "error");
          break;
        }

        const profileSecrets = { ...(secrets[targetProfile] || {}) };
        const keyLogs: string[] = [];

        assignments.forEach(assign => {
          const eq_idx = assign.indexOf("=");
          const k = assign.substring(0, eq_idx).trim().toUpperCase();
          const v = assign.substring(eq_idx + 1);
          if (k) {
            profileSecrets[k] = v;
            keyLogs.push(k);
          }
        });

        setSecrets(prev => ({ ...prev, [targetProfile]: profileSecrets }));

        // Append to audits
        const addedLogs = keyLogs.map(k => {
          const l = `[${new Date().toISOString()}] [local-user] ACTION: ADD_OR_UPDATE_KEY | DETAILS: Created/updated key: "${k}" in profile "${targetProfile}".`;
          return l;
        });
        setAuditLogs(prev => [...prev, ...addedLogs]);

        keyLogs.forEach(k => {
          addTerminalLine(`✔ Key added/updated: ${k}`, "success");
        });
        addTerminalLine(`Vault [${targetProfile}] updated and re-encrypted successfully.`, "info");
        break;
      }

      case "get": {
        const targetKeyArg = parts.slice(2).find(p => !p.startsWith("-"));
        if (!targetKeyArg) {
          addTerminalLine("envault get: Missing secret key identifier. Format: envault get <KEY_NAME>", "error");
          break;
        }
        const cleanKey = targetKeyArg.toUpperCase();

        const pIdx = parts.indexOf("-p");
        let targetProfile = activeProfile;
        if (pIdx !== -1 && parts[pIdx + 1]) {
          targetProfile = parts[pIdx + 1];
        }

        const rawFormat = parts.includes("--raw");

        const profileSecrets = secrets[targetProfile] || {};
        if (!(cleanKey in profileSecrets)) {
          addTerminalLine(`✖ Key "${cleanKey}" not found in current vault profile [${targetProfile}].`, "error");
          break;
        }

        const actualVal = profileSecrets[cleanKey];

        // Audit check
        const auditRec = `[${new Date().toISOString()}] [local-user] ACTION: GET_KEY | DETAILS: Accessed value of key: "${cleanKey}" in profile "${targetProfile}".`;
        setAuditLogs(prev => [...prev, auditRec]);

        if (rawFormat) {
          addTerminalLine(actualVal, "ascii");
        } else {
          addTerminalLine(`${cleanKey}: ${actualVal}`, "key-value");
        }
        break;
      }

      case "list": {
        const isReveal = parts.includes("--reveal") || parts.includes("-r");
        const pIdx = parts.indexOf("-p");
        let targetProfile = activeProfile;
        if (pIdx !== -1 && parts[pIdx + 1]) {
          targetProfile = parts[pIdx + 1];
        }

        const profileSecrets = secrets[targetProfile] || {};
        const keys = Object.keys(profileSecrets);

        addTerminalLine(`=== Secrets List: Profile [${targetProfile}] ===`, "info");
        if (keys.length === 0) {
          addTerminalLine("This profile vault contains no keys yet. Register some with 'add'", "warning");
          break;
        }

        // Add tabular log
        keys.forEach(k => {
          const val = profileSecrets[k];
          const displayedVal = isReveal ? val : (val.slice(0, 3) + "••••••••" + val.slice(-1));
          addTerminalLine(`${k.padEnd(20)} ${displayedVal.padEnd(30)} [Encrypted]`, "key-value");
        });

        // Audit Record
        const lrec = `[${new Date().toISOString()}] [local-user] ACTION: LIST_KEYS | DETAILS: Listed all keys (${keys.length}) of profile "${targetProfile}" (reveal: ${isReveal}).`;
        setAuditLogs(prev => [...prev, lrec]);

        addTerminalLine(`Total variable structures: ${keys.length}`, "success-dim");
        if (!isReveal) {
          addTerminalLine("Values are partially masked. Pass '--reveal' or '-r' to display plaintext.", "info");
        }
        break;
      }

      case "delete": {
        const targetKeyArg = parts.slice(2).find(p => !p.startsWith("-"));
        if (!targetKeyArg) {
          addTerminalLine("envault delete: Missing secret key targeted. Format: envault delete <KEY>", "error");
          break;
        }
        const cleanKey = targetKeyArg.toUpperCase();

        const pIdx = parts.indexOf("-p");
        let targetProfile = activeProfile;
        if (pIdx !== -1 && parts[pIdx + 1]) {
          targetProfile = parts[pIdx + 1];
        }

        const profileSecrets = { ...(secrets[targetProfile] || {}) };
        if (!(cleanKey in profileSecrets)) {
          addTerminalLine(`✖ Key "${cleanKey}" does not exist in profile [${targetProfile}].`, "error");
          break;
        }

        delete profileSecrets[cleanKey];
        setSecrets(prev => ({ ...prev, [targetProfile]: profileSecrets }));

        // Audit log
        const lrec = `[${new Date().toISOString()}] [local-user] ACTION: DELETE_KEY | DETAILS: Removed key "${cleanKey}" from profile "${targetProfile}".`;
        setAuditLogs(prev => [...prev, lrec]);

        addTerminalLine(`✔ Successfully deleted key "${cleanKey}" from profile "${targetProfile}"`, "success");
        break;
      }

      case "export": {
        const pIdx = parts.indexOf("-p");
        let targetProfile = activeProfile;
        if (pIdx !== -1 && parts[pIdx + 1]) {
          targetProfile = parts[pIdx + 1];
        }

        const profileSecrets = secrets[targetProfile] || {};
        const keys = Object.keys(profileSecrets);

        if (keys.length === 0) {
          addTerminalLine("No secrets exist locally to write into a configuration file.", "warning");
          break;
        }

        setExportFileAppeared(true);

        const lrec = `[${new Date().toISOString()}] [local-user] ACTION: EXPORT_DOTENV | DETAILS: Exported active secrets of "${targetProfile}" vault to local file: ".env".`;
        setAuditLogs(prev => [...prev, lrec]);

        addTerminalLine("✔ Successfully decrypted and exported vault variables to local file: \".env\"", "success");
        addTerminalLine("✔ Saved safe directory configurations. Appended exemptions: .env, *master.key, .envault/ to \".gitignore\"", "success");
        break;
      }

      case "import": {
        // Read simulated raw local .env file.
        // We will default to a nice realistic dot-env mock import
        const pIdx = parts.indexOf("-p");
        let targetProfile = activeProfile;
        if (pIdx !== -1 && parts[pIdx + 1]) {
          targetProfile = parts[pIdx + 1];
        }

        const mockImported = {
          STRIPE_SECRET_KEY: "sk_live_51M087c9abdafe",
          DATABASE_SSL_CERT: "simulated_ecc_public_block",
          ANALYTICS_SERVICE_ID: "envault-87c2fb2"
        };

        const activeSecs = { ...(secrets[targetProfile] || {}), ...mockImported };
        setSecrets(prev => ({ ...prev, [targetProfile]: activeSecs }));

        const keysCount = Object.keys(mockImported).length;
        const lrec = `[${new Date().toISOString()}] [local-user] ACTION: IMPORT_DOTENV_SECRETS | DETAILS: Imported ${keysCount} keys from local .env config file into profile "${targetProfile}".`;
        setAuditLogs(prev => [...prev, lrec]);

        addTerminalLine(`✔ Successfully imported ${keysCount} secrets from dotenv workspace file into [${targetProfile}]`, "success");
        Object.keys(mockImported).forEach(k => {
          addTerminalLine(`  ➔  [MERGED] ${k}`, "success-dim");
        });
        break;
      }

      case "audit": {
        addTerminalLine("=== Chronological Local Security Audit Log ===", "info");
        auditLogs.forEach(log => {
          addTerminalLine(log, "audit");
        });
        addTerminalLine(`Total audited security triggers logged: ${auditLogs.length}`, "success-dim");
        break;
      }

      case "sync": {
        addTerminalLine(`=== Syncing secrets registry: [${activeProfile}] ===`, "info");
        addTerminalLine("Comparing local AES ciphertext signatures with organization console...", "info");
        addTerminalLine("Sending secure payload hash verify checks...", "info");
        
        const pushMode = parts.includes("--push");
        const pullMode = parts.includes("--pull");

        if (pushMode) {
          addTerminalLine("✔ Secure cryptographic push request approved.", "success");
          addTerminalLine(`Pushed local encrypted vault [${activeProfile}] copy to the organization.`, "success-dim");
          const lrec = `[${new Date().toISOString()}] [local-user] ACTION: REMOTE_SYNC_PUSH | DETAILS: Pushed encrypted vault snapshot of "${activeProfile}" to server.`;
          setAuditLogs(prev => [...prev, lrec]);
        } else if (pullMode) {
          addTerminalLine("✔ Secure cryptographic pull request approved.", "success");
          addTerminalLine(`Downloaded latest consolidated secrets for "${activeProfile}" profile.`, "success-dim");
          const lrec = `[${new Date().toISOString()}] [local-user] ACTION: REMOTE_SYNC_PULL | DETAILS: Pulled encrypted vault snapshot of "${activeProfile}" from server.`;
          setAuditLogs(prev => [...prev, lrec]);
        } else {
          addTerminalLine("No conflict detected. Local credentials and organization registry in total alignment.", "success");
        }
        break;
      }

      default:
        addTerminalLine(`envault: unknown command command "${subcommand}". Enter "envault help" for guidance.`, "error");
        break;
    }

    setTerminalInput("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (history.length > 0 && historyIndex > 0) {
        const nextIndex = historyIndex - 1;
        setHistoryIndex(nextIndex);
        setTerminalInput(history[nextIndex]);
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (history.length > 0 && historyIndex < history.length - 1) {
        const nextIndex = historyIndex + 1;
        setHistoryIndex(nextIndex);
        setTerminalInput(history[nextIndex]);
      } else if (historyIndex === history.length - 1) {
        setHistoryIndex(history.length);
        setTerminalInput("");
      }
    }
  };

  const handleQuickCommand = (cmdText: string) => {
    setTerminalInput(cmdText);
  };

  const handleCopyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(label);
    setTimeout(() => {
      setCopiedKey(null);
    }, 2000);
  };

  // Directly adjust a key-value secret through the GUI
  const handleGuiAddSecret = (e: React.FormEvent) => {
    e.preventDefault();
    const k = newKeyInput.trim().toUpperCase();
    const v = newValueInput.trim();
    if (!k || !v) return;

    setSecrets(prev => {
      const current = { ...(prev[activeProfile] || {}) };
      current[k] = v;
      return { ...prev, [activeProfile]: current };
    });

    // Logging
    const lrec = `[${new Date().toISOString()}] [local-user] ACTION: ADD_OR_UPDATE_KEY | DETAILS: Created/updated key: "${k}" in profile "${activeProfile}" (via Studio UI).`;
    setAuditLogs(prev => [...prev, lrec]);

    addTerminalLine(`envault add ${k}=${v}`, "input");
    addTerminalLine(`✔ Key added/updated (via Studio UI): ${k}`, "success");

    setNewKeyInput("");
    setNewValueInput("");
  };

  const handleGuiDeleteSecret = (k: string) => {
    setSecrets(prev => {
      const current = { ...(prev[activeProfile] || {}) };
      delete current[k];
      return { ...prev, [activeProfile]: current };
    });

    const lrec = `[${new Date().toISOString()}] [local-user] ACTION: DELETE_KEY | DETAILS: Removed key "${k}" from profile "${activeProfile}" (via Studio UI).`;
    setAuditLogs(prev => [...prev, lrec]);

    addTerminalLine(`envault delete ${k}`, "input");
    addTerminalLine(`✔ Successfully deleted key "${k}" from profile "${activeProfile}"`, "success");
  };

  // Convert current directory states to dot-env preview
  const makeDotEnvString = (): string => {
    let str = `# .env for active profile: [${activeProfile}]\n`;
    str += `# Auto-generated by envault CLI\n\n`;
    Object.entries(activeProfileSecrets).forEach(([k, v]) => {
      str += `${k}="${v}"\n`;
    });
    return str;
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none antialiased selection:bg-cyan-500 selection:text-slate-950">
      
      {/* HEADER BAR */}
      <header className="border-b border-slate-900 bg-slate-950/80 backdrop-blur-md sticky top-0 z-50 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="bg-cyan-500/10 p-2.5 rounded-lg border border-cyan-500/30 flex items-center justify-center">
            <Shield className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-mono font-bold tracking-tight text-xl text-slate-100">envault</span>
              <span className="text-xs bg-slate-900 border border-slate-800 text-cyan-400 px-2.5 py-0.5 rounded-full font-semibold font-mono">
                v1.1.2 (public)
              </span>
            </div>
            <p className="text-xs text-slate-400 font-medium">Secure local configurations & asymmetric project secrets manager</p>
          </div>
        </div>

        <div className="flex items-center space-x-3 text-xs">
          <div className="flex items-center space-x-2 bg-slate-900/60 border border-slate-800 px-3 py-1.5 rounded-md text-slate-300 font-mono">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>OS Keychain Link Active</span>
          </div>
          <a 
            href="https://github.com/npm/envault" 
            target="_blank" 
            rel="noopener noreferrer"
            className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold px-4.5 py-2 rounded-lg transition-all duration-150 flex items-center space-x-2 shadow-lg shadow-cyan-500/10 cursor-pointer"
          >
            <span>npm publish package</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </header>

      {/* WORKSPACE CONTENT AREA - BENTO GRID DESIGN */}
      <div className="flex-1 p-6 grid grid-cols-1 xl:grid-cols-12 gap-6 max-w-7xl mx-auto w-full">
        
        {/* LEFT COLUMN: INTERACTIVE BROWSER TERMINAL (5 Columns wide on XL) */}
        <section id="terminal-pane" className="xl:col-span-5 flex flex-col space-y-4">
          
          {/* THE CLI RETRO CONSOLE */}
          <div className="flex-1 min-h-[460px] bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl flex flex-col justify-between font-mono text-sm">
            
            {/* TERMINAL HEADER */}
            <div className="bg-slate-950 px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Terminal className="w-4 h-4 text-cyan-400" />
                <span className="text-xs font-bold text-slate-300 font-mono">envault CLI session — {activeProfile}</span>
              </div>
              <div className="flex items-center space-x-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-800"></span>
                <span className="w-2.5 h-2.5 rounded-full bg-slate-800"></span>
                <span className="w-2.5 h-2.5 rounded-full bg-slate-800"></span>
              </div>
            </div>

            {/* SCROLLABLE LOG SCREEN */}
            <div className="flex-1 p-4 overflow-y-auto space-y-2 max-h-[400px]">
              {terminalLines.map((line, idx) => {
                let colorClass = "text-slate-300";
                let prefix = "";

                if (line.type === "input") {
                  colorClass = "text-cyan-400 font-semibold";
                } else if (line.type === "info") {
                  colorClass = "text-blue-400 bg-blue-500/5 px-2 py-0.5 rounded border border-blue-500/10";
                  prefix = "ℹ ";
                } else if (line.type === "success") {
                  colorClass = "text-emerald-400 bg-emerald-500/5 px-2 py-0.5 rounded border border-emerald-500/10";
                  prefix = "✔ ";
                } else if (line.type === "success-dim") {
                  colorClass = "text-emerald-400/80 italic";
                  prefix = "  ➔ ";
                } else if (line.type === "warning") {
                  colorClass = "text-amber-400 bg-amber-500/5 px-2 py-0.5 rounded border border-amber-500/10";
                  prefix = "⚠ ";
                } else if (line.type === "error") {
                  colorClass = "text-rose-400 bg-rose-500/5 px-2 py-0.5 rounded border border-rose-500/10";
                  prefix = "✖ ";
                } else if (line.type === "ascii") {
                  colorClass = "text-violet-400 font-bold bg-violet-500/5 p-2 rounded border border-violet-500/10 text-xs tracking-wider block whitespace-pre";
                } else if (line.type === "key-value") {
                  colorClass = "text-slate-300 pl-4 font-mono";
                } else if (line.type === "audit") {
                  colorClass = "text-slate-400 text-xs border-l-2 border-slate-800 pl-2";
                }

                return (
                  <div key={idx} className={`leading-relaxed ${colorClass}`}>
                    <span className="text-slate-500 block text-[10px] select-none font-mono">
                      {line.timestamp}
                    </span>
                    <span className="whitespace-pre-wrap">{prefix}{line.text}</span>
                  </div>
                );
              })}
              <div ref={terminalEndRef} />
            </div>

            {/* INTERACTIVE PROMPT BAR */}
            <form onSubmit={handleCommandSubmit} className="border-t border-slate-800 p-3 bg-slate-950 flex items-center space-x-2">
              <span className="text-cyan-400 font-bold font-mono">~ $</span>
              <input
                type="text"
                value={terminalInput}
                onChange={(e) => setTerminalInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="type 'envault help' and press enter..."
                className="flex-1 bg-transparent border-none text-cyan-400 focus:outline-none focus:ring-0 font-mono text-sm placeholder:text-slate-700 placeholder:font-mono"
                id="terminal-input"
              />
              <button 
                type="submit"
                className="p-1.5 text-slate-500 hover:text-cyan-400 hover:bg-slate-900 rounded-md transition-all cursor-pointer"
                title="Execute enter key"
              >
                <CornerDownLeft className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* QUICK-START COMPANION EXECUTIONS */}
          <div className="bg-slate-900/60 border border-slate-800/80 p-4 rounded-xl space-y-3">
            <h3 className="text-xs font-bold text-slate-300 font-mono tracking-wider uppercase flex items-center space-x-1.5">
              <CloudLightning className="w-3.5 h-3.5 text-cyan-400" />
              <span>Interactive CLI Command Shortcuts</span>
            </h3>
            <p className="text-xs text-slate-400">
              Click any of the high-fidelity secure commands below to instant-load or try, then press Enter inside the CLI terminal console above to execute.
            </p>
            <div className="flex flex-wrap gap-2 py-1">
              <button
                onClick={() => handleQuickCommand("envault help")}
                className="text-[11px] font-mono font-medium bg-slate-950 border border-slate-800 text-slate-300 hover:text-cyan-400 hover:border-cyan-500/40 px-3 py-1.5 rounded transition"
              >
                envault help
              </button>
              <button
                onClick={() => handleQuickCommand("envault init -p dev -f")}
                className="text-[11px] font-mono font-medium bg-slate-950 border border-slate-800 text-slate-300 hover:text-cyan-400 hover:border-cyan-500/40 px-3 py-1.5 rounded transition"
              >
                envault init
              </button>
              <button
                onClick={() => handleQuickCommand("envault add PORT=5000 JWT_SECRET=envault_token")}
                className="text-[11px] font-mono font-medium bg-slate-950 border border-slate-800 text-slate-300 hover:text-cyan-400 hover:border-cyan-500/40 px-3 py-1.5 rounded transition"
              >
                envault add
              </button>
              <button
                onClick={() => handleQuickCommand("envault list --reveal")}
                className="text-[11px] font-mono font-medium bg-slate-950 border border-slate-800 text-slate-300 hover:text-cyan-400 hover:border-cyan-500/40 px-3 py-1.5 rounded transition"
              >
                envault list --reveal
              </button>
              <button
                onClick={() => handleQuickCommand("envault export")}
                className="text-[11px] font-mono font-medium bg-slate-950 border border-slate-800 text-slate-300 hover:text-cyan-400 hover:border-cyan-500/40 px-3 py-1.5 rounded transition"
              >
                envault export
              </button>
              <button
                onClick={() => handleQuickCommand("envault import")}
                className="text-[11px] font-mono font-medium bg-slate-950 border border-slate-800 text-slate-300 hover:text-cyan-400 hover:border-cyan-500/40 px-3 py-1.5 rounded transition"
              >
                envault import
              </button>
              <button
                onClick={() => handleQuickCommand("envault audit")}
                className="text-[11px] font-mono font-medium bg-slate-950 border border-slate-800 text-slate-300 hover:text-cyan-400 hover:border-cyan-500/40 px-3 py-1.5 rounded transition"
              >
                envault audit
              </button>
            </div>
          </div>
          
        </section>

        {/* MIDDLE COLUMN: ACTIVE VALUATION GRIDS (4 columns wide on XL) */}
        <section className="xl:col-span-4 flex flex-col space-y-6">
          
          {/* PROFILE CONTROL & KEYCHAIN OVERVIEW */}
          <div className="bg-slate-900 border border-slate-850 p-5 rounded-2xl space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest font-mono">
                Project Vault Keyring
              </span>
              <span className="text-slate-600 scale-90 font-mono text-[10px]">ID: {projectId}</span>
            </div>

            {/* Profile Dropdown Selector */}
            <div className="space-y-1.5">
              <label className="text-xs text-slate-400 font-medium font-mono">Active Command Target Profile</label>
              <div className="grid grid-cols-3 bg-slate-950 p-1.5 rounded-lg border border-slate-850">
                {profiles.map((p) => (
                  <button
                    key={p}
                    onClick={() => {
                      setActiveProfile(p);
                      addTerminalLine(`Switched local active profile to: "${p}"`, "success-dim");
                    }}
                    className={`text-xs py-1.5 px-3 rounded text-center font-mono font-bold transition duration-150 cursor-pointer ${
                      activeProfile === p
                        ? "bg-cyan-500 text-slate-950 font-bold shadow-md shadow-cyan-500/10"
                        : "text-slate-400 hover:text-slate-100 hover:bg-slate-900"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {/* MASTER DECRYPTION KEY CARD */}
            <div className="bg-slate-950 border border-slate-850 rounded-xl p-4.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-slate-400 flex items-center space-x-1.5">
                  <Key className="w-3.5 h-3.5 text-cyan-400" />
                  <span>PBKDF2 Derived Vault Key</span>
                </span>
                <span className="text-[10px] bg-cyan-500/10 text-cyan-400 px-2 py-0.5 rounded-full font-mono font-medium border border-cyan-500/20">
                  AES-256
                </span>
              </div>
              
              <div className="flex items-center space-x-2 bg-slate-900 border border-slate-850 px-3.5 py-2.5 rounded-lg flex-1 overflow-hidden">
                <p className="text-xs font-mono text-slate-300 truncate tracking-wide select-all leading-normal">
                  {masterKeys[activeProfile] || "No base key generated yet."}
                </p>
                <div className="flex items-center space-x-1 pl-1">
                  <button
                    onClick={() => handleCopyText(masterKeys[activeProfile] || "", "master")}
                    className="p-1 text-slate-500 hover:text-slate-100 transition cursor-pointer"
                    title="Copy Key text"
                  >
                    {copiedKey === "master" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
              <div className="flex items-center space-x-2 text-[10px] text-slate-400">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400"></span>
                <span>Protected by macOS Keychain Services / Linux Secret Service with encryption fallback</span>
              </div>
            </div>
          </div>

          {/* ACTIVE KEYS EXPOSER BAR */}
          <div className="bg-slate-900 border border-slate-850 p-5 rounded-2xl flex-1 flex flex-col space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Award className="w-4.5 h-4.5 text-cyan-400" />
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest font-mono">
                  Active Secrets Registry ({Object.keys(activeProfileSecrets).length})
                </span>
              </div>
              <button
                onClick={() => setRevealAllSecrets(!revealAllSecrets)}
                className="text-xs font-semibold text-slate-400 hover:text-cyan-400 transition-colors duration-150 flex items-center space-x-1 font-mono cursor-pointer"
              >
                {revealAllSecrets ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Hide values</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" />
                    <span>Reveal all</span>
                  </>
                )}
              </button>
            </div>

            {/* Quick Filter Search */}
            <div className="relative">
              <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-slate-600" />
              <input
                type="text"
                placeholder="search key profiles (e.g. PORT)..."
                value={secretSearch}
                onChange={(e) => setSecretSearch(e.target.value)}
                className="w-full bg-slate-950 border border-slate-850 text-xs rounded-xl pl-9.5 pr-4 py-2.5 focus:outline-none focus:border-cyan-500 font-mono text-slate-300"
              />
            </div>

            {/* List container */}
            <div className="flex-1 space-y-2.5 overflow-y-auto max-h-[280px] custom-scrollbar">
              {Object.keys(activeProfileSecrets).length === 0 ? (
                <div className="text-center p-8 bg-slate-950 rounded-xl border border-dashed border-slate-850">
                  <p className="text-xs text-slate-500 font-medium">Vault profile [{activeProfile}] is currently empty.</p>
                  <p className="text-[10px] text-slate-600 mt-1">Add keys with commander commands or use the rapid creator below.</p>
                </div>
              ) : (
                Object.entries(activeProfileSecrets)
                  .filter(([k]) => k.toLowerCase().includes(secretSearch.toLowerCase()))
                  .map(([k, v]) => (
                    <div
                      key={k}
                      className="bg-slate-950 hover:bg-slate-950/80 border border-slate-850/80 rounded-xl p-3.5 flex items-center justify-between transition group"
                    >
                      <div className="space-y-1 overflow-hidden flex-1">
                        <div className="flex items-center space-x-2">
                          <span className="font-mono text-xs font-bold text-slate-200 truncate pr-1">{k}</span>
                          <span className="text-[9px] bg-slate-900 text-slate-500 px-1.5 py-0.5 rounded font-mono">
                            AES-256
                          </span>
                        </div>
                        <p className="font-mono text-xs text-slate-400 select-all truncate pr-3">
                          {revealAllSecrets ? v : "••••••••••••"}
                        </p>
                      </div>
                      <div className="flex items-center space-x-1 opacity-60 group-hover:opacity-100 transition duration-150">
                        <button
                          onClick={() => handleCopyText(v, `${k}-sec`)}
                          className="p-1.5 text-slate-500 hover:text-slate-100 transition rounded hover:bg-slate-900 cursor-pointer"
                          title="Copy raw secret value"
                        >
                          {copiedKey === `${k}-sec` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          onClick={() => handleGuiDeleteSecret(k)}
                          className="p-1.5 text-slate-500 hover:text-rose-400 transition rounded hover:bg-slate-900 cursor-pointer animate-fade-in"
                          title="Purge secret completely"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
              )}
            </div>

            {/* RAPID KEY/VALUE CREATOR FORM */}
            <form onSubmit={handleGuiAddSecret} className="border-t border-slate-850 pt-4 space-y-2.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono block">
                Studio App Secret Creator
              </span>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="KEYNAME"
                  value={newKeyInput}
                  onChange={(e) => setNewKeyInput(e.target.value)}
                  className="bg-slate-950 border border-slate-850 rounded-lg p-2 text-xs font-mono text-cyan-400 focus:outline-none focus:border-cyan-500 uppercase"
                />
                <input
                  type="text"
                  placeholder="secret value"
                  value={newValueInput}
                  onChange={(e) => setNewValueInput(e.target.value)}
                  className="bg-slate-950 border border-slate-850 rounded-lg p-2 text-xs font-mono text-slate-300 focus:outline-none focus:border-cyan-500"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-slate-950 hover:bg-cyan-500 hover:text-slate-950 border border-slate-850 hover:border-transparent text-xs text-slate-300 font-mono font-bold py-2 rounded-xl transition-all duration-150 flex items-center justify-center space-x-2 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Key (UI)</span>
              </button>
            </form>
          </div>

        </section>

        {/* RIGHT COLUMN: CORE CIPHER ANALYSIS, CODE STUDIO AND AUDIT TRACE (5 columns wide on XL) */}
        <section className="xl:col-span-3 flex flex-col space-y-6">
          
          {/* HEADER NAV TABS */}
          <div className="bg-slate-900 border border-slate-850 p-1.5 rounded-xl grid grid-cols-3 text-center">
            <button
              onClick={() => setActiveRightTab("code")}
              className={`text-xs py-2 rounded-lg font-mono font-bold transition-all flex items-center justify-center space-x-1.5 cursor-pointer ${
                activeRightTab === "code"
                  ? "bg-slate-950 text-cyan-400 border border-slate-800"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <FileCode className="w-3.5 h-3.5" />
              <span>CJS/ESM CLI</span>
            </button>
            
            <button
              onClick={() => setActiveRightTab("crypto")}
              className={`text-xs py-2 rounded-lg font-mono font-bold transition-all flex items-center justify-center space-x-1.5 cursor-pointer ${
                activeRightTab === "crypto"
                  ? "bg-slate-950 text-cyan-400 border border-slate-800"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>GCM Vault</span>
            </button>

            <button
              onClick={() => setActiveRightTab("audit")}
              className={`text-xs py-2 rounded-lg font-mono font-bold transition-all flex items-center justify-center space-x-1.5 cursor-pointer ${
                activeRightTab === "audit"
                  ? "bg-slate-950 text-cyan-400 border border-slate-800"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Auditing</span>
            </button>
          </div>

          {/* TAB EXPOSERS */}
          <div className="flex-1 flex flex-col min-h-[460px]">
            
            {/* TAB: CODE EXPLORER */}
            {activeRightTab === "code" && (
              <div className="bg-slate-900 border border-slate-850 rounded-2xl p-4 flex-1 flex flex-col space-y-4 shadow-xl">
                <div>
                  <h3 className="text-xs font-bold text-slate-400 font-mono tracking-wider uppercase flex items-center space-x-1.5">
                    <FileCode className="w-4 h-4 text-cyan-400" />
                    <span>CLI Tool Native Codebase</span>
                  </h3>
                  <p className="text-[10px] text-slate-500 font-medium font-sans mt-0.5">Dual-target typescript models bundle into dual CommonJS/ESM outputs via tsup.</p>
                </div>

                {/* mini sidebar selector */}
                <div className="flex items-center space-x-2 overflow-x-auto pb-1.5 border-b border-slate-850">
                  {SOURCE_CODE_FILES.map((file) => (
                    <button
                      key={file.name}
                      onClick={() => setCurrentSelectedFile(file)}
                      className={`text-[10px] whitespace-nowrap font-mono px-2.5 py-1.5 rounded-lg border transition duration-150 cursor-pointer ${
                        currentSelectedFile.name === file.name
                          ? "bg-slate-950 border-slate-700 text-cyan-400 text-xs font-bold"
                          : "bg-slate-950/40 border-slate-900 text-slate-400 hover:border-slate-850 hover:text-slate-100"
                      }`}
                    >
                      {file.name}
                    </button>
                  ))}
                </div>

                {/* CODE CONTENT WRAPPER */}
                <div className="flex-1 bg-slate-950 border border-slate-850 rounded-xl overflow-hidden flex flex-col justify-between max-h-[420px]">
                  <div className="bg-slate-950 px-4 py-2 border-b border-slate-900 flex items-center justify-between text-[11px] font-mono">
                    <span className="text-slate-500 select-none font-semibold">{currentSelectedFile.path}</span>
                    <button
                      onClick={() => handleCopyText(currentSelectedFile.content, "file-code")}
                      className="text-slate-500 hover:text-slate-200 transition-all flex items-center space-x-1 cursor-pointer"
                    >
                      {copiedKey === "file-code" ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span className="text-emerald-400 font-bold font-mono">Copied codebase</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span className="font-mono">Copy raw</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="flex-1 p-4 overflow-auto text-[10px] leading-relaxed font-mono text-slate-300 custom-scrollbar select-text selection:bg-slate-800">
                    <code>{currentSelectedFile.content}</code>
                  </pre>
                </div>
              </div>
            )}

            {/* TAB: GCM DECRYPT/ENCRYPT BLOB ANALYSIS */}
            {activeRightTab === "crypto" && (
              <div className="bg-slate-900 border border-slate-850 rounded-2xl p-4 flex-1 flex flex-col space-y-4 shadow-xl">
                <div>
                  <h3 className="text-xs font-bold text-slate-400 font-mono tracking-wider uppercase flex items-center space-x-1.5">
                    <Lock className="w-4 h-4 text-cyan-400" />
                    <span>AES-256GCM Physical Payload</span>
                  </h3>
                  <p className="text-[10px] text-slate-500 font-medium mt-0.5">This ciphertext updates on every change. Random salt and IV prevent replay attacks.</p>
                </div>

                <div className="flex-1 bg-slate-950 border border-slate-850 rounded-xl p-4 space-y-3 overflow-y-auto max-h-[380px] custom-scrollbar font-mono text-[10px]">
                  
                  {/* Salt */}
                  <div className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-850 space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-400 uppercase tracking-wider text-[9px] font-mono">PBKDF2 Salt (128-bit)</span>
                      <span className="text-slate-500 text-[8px] font-mono">HEX String</span>
                    </div>
                    <p className="text-cyan-400/90 break-all select-all pr-2 tracking-widest text-[9px]">
                      {activePayload.salt}
                    </p>
                  </div>

                  {/* IV */}
                  <div className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-850 space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-400 uppercase tracking-wider text-[9px] font-mono">Non-Replay IV (96-bit)</span>
                      <span className="text-slate-500 text-[8px] font-mono">IV Vector Buffer</span>
                    </div>
                    <p className="text-cyan-400/90 break-all select-all pr-2 tracking-widest text-[9px]">
                      {activePayload.iv}
                    </p>
                  </div>

                  {/* Ciphertext */}
                  <div className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-850 space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-400 uppercase tracking-wider text-[9px] font-mono">AES-256-GCM Encrypted Cipher</span>
                      <span className="text-slate-500 text-[8px] font-mono">Base Secrets Byte Payload String</span>
                    </div>
                    <p className="text-violet-400/90 break-all select-all pr-2 tracking-widest text-[9px]">
                      {activePayload.ciphertext}
                    </p>
                  </div>

                  {/* GCM Auth Tag */}
                  <div className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-850 space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-400 uppercase tracking-wider text-[9px] font-mono">GCM MAC Auth Tag (128-bit)</span>
                      <span className="text-slate-500 text-[8px] font-mono">Integrity Signature Checksum</span>
                    </div>
                    <p className="text-emerald-400/90 break-all select-all pr-2 tracking-widest text-[9px]">
                      {activePayload.tag}
                    </p>
                  </div>

                  {/* Metadata JSON */}
                  <div className="border-t border-slate-850 pt-3">
                    <div className="flex justify-between items-center pb-2">
                      <span className="text-slate-400 font-bold uppercase tracking-wider text-[9px] font-mono">Serialized .envault/vault.{activeProfile}.json</span>
                      <button
                        onClick={() => handleCopyText(JSON.stringify(activePayload, null, 2), "payload-j")}
                        className="text-slate-500 hover:text-slate-200 transition"
                      >
                        {copiedKey === "payload-j" ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                    <pre className="bg-slate-900 p-2.5 border border-slate-850 rounded-lg text-slate-400 text-[8.5px] whitespace-pre-wrap truncate leading-normal">
                      {JSON.stringify(activePayload, null, 2)}
                    </pre>
                  </div>

                </div>
              </div>
            )}

            {/* TAB: SECURE AUDITING LOG TIMELINE */}
            {activeRightTab === "audit" && (
              <div className="bg-slate-900 border border-slate-850 rounded-2xl p-4 flex-1 flex flex-col space-y-4 shadow-xl">
                <div>
                  <h3 className="text-xs font-bold text-slate-400 font-mono tracking-wider uppercase flex items-center space-x-1.5">
                    <Clock className="w-4 h-4 text-cyan-400" />
                    <span>Chronological Security Logs</span>
                  </h3>
                  <p className="text-[10px] text-slate-500 font-medium mt-0.5">Logs of who did what, when, and their security token statuses in the local workspace.</p>
                </div>

                <div className="flex-1 bg-slate-950 border border-slate-850 rounded-xl p-3.5 space-y-3 overflow-y-auto max-h-[380px] custom-scrollbar font-mono text-[10px]">
                  {auditLogs.map((log, idx) => {
                    // Matcher Regex
                    const regex = /^\[([^\]]+)\]\s+\[([^\]]+)\]\s+ACTION:\s+([^\s|]+)\s+\|\s+DETAILS:\s+(.*)$/;
                    const match = log.match(regex);
                    if (match) {
                      const [_, ts, actor, action, details] = match;
                      return (
                        <div key={idx} className="border-b border-slate-900 pb-3 last:border-0 last:pb-0 space-y-1">
                          <div className="flex justify-between items-center">
                            <span className="text-[9px] text-slate-500 font-medium font-mono">
                              {new Date(ts).toLocaleString()}
                            </span>
                            <span className="text-[8px] bg-slate-900 text-slate-400 border border-slate-850 px-1 py-0.5 rounded font-bold font-mono">
                              {actor}
                            </span>
                          </div>
                          
                          <div className="flex items-center space-x-2">
                            <span className="font-bold text-cyan-400 uppercase tracking-wide text-[9px] font-mono">
                              {action}
                            </span>
                          </div>

                          <span className="text-slate-400 text-[9px] block whitespace-pre-wrap leading-relaxed">
                            {details}
                          </span>
                        </div>
                      );
                    }
                    return (
                      <div key={idx} className="text-slate-400 text-[9px] leading-relaxed border-b border-slate-900 pb-2">
                        {log}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

          </div>

        </section>

      </div>

      {/* LOWER COMPARTMENT: LOCAL VIRTUAL DIRECTORY PRODUCED & .env VIEW */}
      <footer className="bg-slate-950 border-t border-slate-900/80 px-6 py-6 mt-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          
          {/* DECRYPTED EXPORT (REAL PREVIEW IN THE WORKSPACE) */}
          <div className="bg-slate-900 border border-slate-850 p-5 rounded-2xl space-y-3.5 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <FileText className="w-4.5 h-4.5 text-cyan-400" />
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest font-mono">
                  Decrypted Export Vector : .env Preview
                </span>
              </div>
              <div className="flex items-center space-x-2">
                {exportFileAppeared && (
                  <span className="text-[10px] bg-amber-500/10 border border-amber-500/20 text-amber-400 px-2 py-0.5 rounded-full font-bold font-mono">
                    GIT IGNORED
                  </span>
                )}
                <button
                  onClick={() => handleCopyText(makeDotEnvString(), "dotenv")}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-200 transition flex items-center space-x-1.5 font-mono cursor-pointer"
                >
                  {copiedKey === "dotenv" ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400 font-bold font-mono">Copied .env config</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy dotenv copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <pre className="bg-slate-950 border border-slate-850 rounded-xl p-4 text-slate-300 font-mono text-xs max-h-[160px] overflow-auto select-all leading-relaxed custom-scrollbar selection:bg-slate-800">
              <code>{makeDotEnvString()}</code>
            </pre>
            <p className="text-[10px] text-slate-500">
              Generating this output locally creates a standard .env file that node files or bundlers can load on runtime.
            </p>
          </div>

          {/* PROJECT EXEMPTIONS & DIRECTORY INDEX VISUAL CHECK */}
          <div className="bg-slate-900 border border-slate-850 p-5 rounded-2xl space-y-3.5 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <FolderGit className="w-4.5 h-4.5 text-cyan-400" />
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest font-mono">
                  Local Virtual directory status
                </span>
              </div>
              <span className="text-[10px] bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 px-2 py-0.5 rounded-full font-bold font-mono">
                ENCRYPTED VAULTS ON DISK
              </span>
            </div>

            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-850 hover:border-slate-800 transition">
                  <span className="text-slate-500 block text-[9px] font-semibold">CONFIG PATH</span>
                  <span className="text-slate-300">.envault/config.json</span>
                  <p className="text-[10px] text-slate-500 mt-1">Declares active profiles array & sync server parameters</p>
                </div>
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-850 hover:border-slate-800 transition">
                  <span className="text-slate-500 block text-[9px] font-semibold">SECURITY TRACKER</span>
                  <span className="text-slate-300">.envault/audit.log</span>
                  <p className="text-[10px] text-slate-500 mt-1">Chronological operations records audit path</p>
                </div>
              </div>

              <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-850 hover:border-slate-800 transition space-y-1.5">
                <span className="text-slate-500 block text-[9px] font-mono font-semibold">ACTIVE SYNC TARGET SPECIFICATION</span>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-mono">.envault/vault.{activeProfile}.json</span>
                  <span className="text-emerald-400 font-mono font-bold text-[10px]">AES-256 SECURED VAULT</span>
                </div>
                <p className="text-[10px] text-slate-500 leading-normal">
                  Houses serialized AES keys salt hash, IV payload vector, encrypted ciphertext values and tag MAC keys of <span className="text-slate-300 font-semibold">{activeProfile}</span> keys.
                </p>
              </div>
            </div>

          </div>

        </div>

        <div className="max-w-7xl mx-auto text-center text-[10px] text-slate-600 font-mono mt-6 pt-3 border-t border-slate-900">
          envault secure local secrets ecosystem • AES-256-GCM authenticated cipher engine • Dual Node.js ESM/CJS build formats • Cross-Platform Credentials Keyring.
        </div>
      </footer>

    </div>
  );
}
