export class EnvaultError extends Error {
  public code: string;

  constructor(message: string, code: string = "ERR_ENVAULT_GENERIC") {
    super(message);
    this.name = "EnvaultError";
    this.code = code;
    Object.setPrototypeOf(this, EnvaultError.prototype);
  }
}

export class DecryptionError extends EnvaultError {
  constructor(message: string = "Failed to decrypt secrets. Incorrect master key.") {
    super(message, "ERR_DECRYPTION_FAILED");
  }
}

export class VaultNotFoundError extends EnvaultError {
  constructor(profile: string) {
    super(`No active vault found for the profile "${profile}". Run 'envault init' to create one.`, "ERR_VAULT_NOT_FOUND");
  }
}
