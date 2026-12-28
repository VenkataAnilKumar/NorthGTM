// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

// Opens the installed app as a person would and checks what a release needs:
//   node test/installers/smoke.mjs <path of the installed program>
// It uses the data folder in the home folder, so run it only where nobody
// uses NorthGTM.

import { _electron, expect } from '@playwright/test';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { MODEL, startScriptedOllama } from './scripted-ollama.mjs';

const executablePath = process.argv[2];
const data = path.join(os.homedir(), '.northgtm-desktop');
const results = path.resolve('test-results/installers');
const MINUTE = 60_000;

let app;
let page;

async function step(name, check) {
  const start = Date.now();
  await check();
  console.log(`${((Date.now() - start) / 1000).toFixed(1)} s  ${name}`);
}

/** The ports that the source version's containers use. */
async function holdPorts() {
  for (const port of [3001, 5432, 6379])
    await new Promise((resolve, reject) =>
      net
        .createServer((socket) => socket.destroy())
        // One that's in use already is as good.
        .once('error', (error) =>
          error.code === 'EADDRINUSE' ? resolve() : reject(error)
        )
        .listen(port, '127.0.0.1', resolve)
    );
}

async function open() {
  app = await _electron.launch({ executablePath, timeout: MINUTE });
  // The browser that agents use has pages too.
  const isApp = (window) => window.url().includes('/dist/index.html');
  page =
    app.windows().find(isApp) ??
    (await app.waitForEvent('window', { predicate: isApp, timeout: MINUTE }));
  page.setDefaultTimeout(MINUTE / 2);
}

// A notification can offer the same button as the page.
const button = (name) =>
  page.getByRole('button', { name, exact: true }).first();
const field = (name) => page.getByRole('textbox', { name, exact: true });
const text = (value) => page.getByText(value).first();

/** The process ids of the database, the local server and the Brain. */
function partProcesses() {
  const read = (file) => fs.readFileSync(path.join(data, file), 'utf8');
  const { brain, 'local-server': server } = JSON.parse(
    read('run/processes.json')
  );
  return [parseInt(read('server/db/postmaster.pid')), server.pid, brain.pid];
}

const isRunning = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

async function quit() {
  const parts = partProcesses();
  const { pid } = app.process();
  expect(parts.filter(isRunning)).toEqual(parts);
  // The app can be gone before it answers.
  await app.evaluate(({ app: electron }) => electron.quit()).catch(() => {});
  await expect
    .poll(() => [pid, ...parts].filter(isRunning), {
      timeout: 15_000,
    })
    .toEqual([]);
}

async function run() {
  await holdPorts();
  await startScriptedOllama();

  await step('first launch reaches Set up GTM', async () => {
    await open();
    await expect(text('Set up GTM')).toBeVisible({ timeout: 2 * MINUTE });
  });

  await step('the model in Ollama is saved', async () => {
    await expect(text('Ollama is running.')).toBeVisible();
    await button('Use this model').click();
    await expect(text(new RegExp(`Using .*${MODEL}`))).toBeVisible();
  });

  await step('a Space with its settings is saved', async () => {
    await field('Space name').fill('Installer test');
    await button('Create Space').click();
    await field('Who to write to').fill('Head of Operations');
    await field('Offer').fill('Documentation reviews');
    await button('Save GTM settings').click();
    await expect(text('writes to Head of Operations')).toBeVisible();
  });

  await step('research puts a draft in Review', async () => {
    await button('Research account').click();
    await field('Company website').fill('example.com');
    await field('Contact name').fill('Sam Doe');
    await button('Start research').click();
    await button('Open Review').click({ timeout: MINUTE });
    await expect(text('Documentation examples')).toBeVisible();
  });

  await step('a schedule fires', async () => {
    await button('Accounts').click();
    await page.getByRole('checkbox', { name: 'Select example.com' }).check();
    await button('Add to campaign').click();
    await field('Name').fill('Test campaign');
    await button('Add').click();
    await button('Open campaign').click();
    await button('Schedule').click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Title words').fill('Operations');
    const at = new Date(Date.now() + 2 * MINUTE);
    const [hour, minute] = [at.getHours(), at.getMinutes()].map((part) =>
      String(part).padStart(2, '0')
    );
    await dialog.getByLabel('Hour').fill(hour);
    await dialog.getByLabel('Minute').fill(minute);
    await dialog.getByLabel('Minute').press('Enter');
    await expect(dialog.getByText(`, ${hour}:${minute} (`)).toBeVisible();
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(text('Not run yet')).toBeVisible();
    // The campaign's one account has no HubSpot contact to write to.
    await expect(text('No account has a matching contact')).toBeVisible({
      timeout: 4 * MINUTE,
    });
  });

  await step('quitting stops every part', quit);

  await step('opening it again shows the draft', async () => {
    await open();
    await button('Review').click({ timeout: 2 * MINUTE });
    await expect(text('Documentation examples')).toBeVisible();
    await quit();
  });

  await step('quitting while the Brain starts asks nothing', async () => {
    await open();
    await expect(text('Scheduler ready.')).toBeAttached({
      timeout: 2 * MINUTE,
    });
    const { pid } = app.process();
    await app.evaluate(({ app: electron }) => electron.quit()).catch(() => {});
    await expect.poll(() => isRunning(pid), { timeout: 15_000 }).toBe(false);
    expect(fs.existsSync(path.join(data, 'server/db/postmaster.pid'))).toBe(
      false
    );
  });
}

let failed = false;
try {
  await run();
} catch (error) {
  failed = true;
  console.error(error);
  fs.mkdirSync(results, { recursive: true });
  if (fs.existsSync(path.join(data, 'logs')))
    fs.cpSync(path.join(data, 'logs'), path.join(results, 'logs'), {
      recursive: true,
    });
  await page
    ?.locator('body')
    .innerText({ timeout: 5000 })
    .then(console.error, () => {});
  await page
    ?.screenshot({ path: path.join(results, 'failure.png'), timeout: 5000 })
    .catch(() => console.error('The window was closed by then.'));
}
// A question about running work would keep it open for good.
await Promise.race([
  app?.close().catch(() => {}),
  new Promise((resolve) => setTimeout(resolve, 15_000)),
]);
process.exit(failed ? 1 : 0);
