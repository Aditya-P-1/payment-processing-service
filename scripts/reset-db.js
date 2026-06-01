const { config } = require('dotenv');
const { Client } = require('pg');
const { resolve } = require('node:path');

config({ path: resolve(__dirname, '../.env') });

const connection = {
  host: process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DATABASE_PORT || '5432', 10),
  user: process.env.DATABASE_USER,
  password: process.env.DATABASE_PASSWORD,
  database: process.env.DATABASE_NAME,
};

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function connectWithRetry(retries = 10, delayMs = 1500) {
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    const client = new Client(connection);
    try {
      await client.connect();
      return client;
    } catch (error) {
      await client.end().catch(() => {});
      if (attempt === retries) throw error;
      process.stdout.write(`Waiting for Postgres (${attempt}/${retries})...\r`);
      await delay(delayMs);
    }
  }
}

async function main() {
  const client = await connectWithRetry();
  try {
    console.log('Resetting database schema...');
    await client.query('DROP SCHEMA public CASCADE');
    await client.query('CREATE SCHEMA public');
    console.log('Database schema reset complete.');
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error('Failed to reset database:', error.message);
  process.exit(1);
});
