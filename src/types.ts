export interface TerminalLine {
  text: string;
  type: "input" | "info" | "success" | "warning" | "error" | "ascii" | "success-dim" | "key-value" | "audit";
  timestamp: string;
}

export interface SecretItem {
  key: string;
  value: string;
  isMasked: boolean;
}

export interface EncryptedVaultMeta {
  version: string;
  profile: string;
  salt: string;
  iv: string;
  ciphertext: string;
  tag: string;
  updatedAt: string;
}

export interface ActiveProjectState {
  projectId: string;
  activeProfile: string;
  profiles: string[];
  secrets: Record<string, string>; // raw secrets
  encryptedPayload: EncryptedVaultMeta | null; // encrypted secrets metadata representation
  auditLogs: string[]; // local audit lines
  masterKey: string;
  isKeyInKeychain: boolean;
}

export interface ExplorerFile {
  name: string;
  path: string;
  content: string;
  language: "typescript" | "json";
}
