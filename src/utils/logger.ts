const K = {
  reset: "\x1b[0m",
  bright: "\x1b[1m",
  dim: "\x1b[2m",
  green: "\x1b[32m",
  blue: "\x1b[34m",
  cyan: "\x1b[36m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
  magenta: "\x1b[35m",
};

export const logger = {
  info: (msg: string) => {
    console.log(`${K.blue}ℹ${K.reset} ${msg}`);
  },
  success: (msg: string) => {
    console.log(`${K.green}✔${K.reset} ${msg}`);
  },
  warn: (msg: string) => {
    console.log(`${K.yellow}⚠${K.reset} ${msg}`);
  },
  error: (msg: string) => {
    console.error(`${K.red}✖ Error:${K.reset} ${msg}`);
  },
  audit: (msg: string) => {
    console.log(`${K.magenta}🛡 [AUDIT]${K.reset} ${msg}`);
  },
  key: (label: string, value: string) => {
    console.log(`${K.bright}${label}:${K.reset} ${K.cyan}${value}${K.reset}`);
  },
  title: (msg: string) => {
    console.log(`\n${K.bright}${K.cyan}=== ${msg} ===${K.reset}\n`);
  }
};
