const { existsSync, copyFileSync } = require('node:fs');
const { join } = require('node:path');

const repoRoot = join(__dirname, '..');
const envPath = join(repoRoot, '.env');
const examplePath = join(repoRoot, '.env.example');

if (!existsSync(envPath)) {
  if (!existsSync(examplePath)) {
    console.error('Missing .env.example. Create a .env file manually or restore the example file.');
    process.exit(1);
  }
  copyFileSync(examplePath, envPath);
  console.log('Created .env from .env.example');
}
