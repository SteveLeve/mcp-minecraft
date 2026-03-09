#!/usr/bin/env node

import { Application } from './Application.js';
import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';
import * as fs from 'fs';

const argv = yargs(hideBin(process.argv))
  .option('server-jar', {
    alias: 'j',
    type: 'string',
    description: 'Absolute path to the Minecraft server JAR file',
    demandOption: true
  })
  .scriptName('minecraft-mcp')
  .help()
  .parseSync();

if (!fs.existsSync(argv.serverJar)) {
  process.stderr.write(`Error: Server JAR not found at path: ${argv.serverJar}\n`);
  process.exit(1);
}

const app = new Application({
  serverJarPath: argv.serverJar
});

let cleaningUp = false;
const cleanup = async () => {
  if (cleaningUp) return;
  cleaningUp = true;
  try {
    await app.stop();
  } catch {
    // ignore errors during shutdown
  } finally {
    process.exit(0);
  }
};

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);

process.on('uncaughtException', async (error: Error) => {
  process.stderr.write(`Uncaught exception: ${error.message}\n`);
  await cleanup();
});

process.on('unhandledRejection', async (reason: unknown) => {
  const message = reason instanceof Error ? reason.message : String(reason);
  process.stderr.write(`Unhandled rejection: ${message}\n`);
  await cleanup();
});

app.start().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`Failed to start application: ${message}\n`);
  process.exit(1);
});
