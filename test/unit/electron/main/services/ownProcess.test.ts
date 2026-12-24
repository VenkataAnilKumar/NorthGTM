// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { InstalledBrain } from '../../../../../electron/main/services/brain';
import {
  getJson,
  LocalServer,
} from '../../../../../electron/main/services/localServer';
import {
  dataFolders,
  installedPrograms,
} from '../../../../../electron/main/services/paths';

// Answers twice as another process would, then as itself.
const PROGRAM = `
const port = process.argv[3] ?? process.env.NORTHGTM_BRAIN_PORT;
let answers = 0;
require('node:http')
  .createServer((request, response) => {
    answers += 1;
    const process_id = answers > 2 ? process.pid : 1;
    response.end(JSON.stringify({ process_id, answers }));
  })
  .listen(Number(port), '127.0.0.1');
process.stdin.resume().on('end', () => process.exit());
`;

describe('waiting for a part to answer', () => {
  let home: string;
  let stop: () => Promise<void>;

  beforeEach(() => {
    home = fs.mkdtempSync(path.join(os.tmpdir(), 'own-process-'));
  });
  afterEach(async () => {
    await stop();
    fs.rmSync(home, { recursive: true });
  });

  function options() {
    const folders = dataFolders(home);
    for (const folder of Object.values(folders))
      fs.mkdirSync(folder, { recursive: true });
    const program = path.join(home, 'program.cjs');
    fs.writeFileSync(program, PROGRAM);
    return {
      programs: {
        ...installedPrograms(home),
        serverPython: process.execPath,
        serverMain: program,
        brainPython: process.execPath,
        brainMain: program,
      },
      folders,
      onOutput: () => {},
      onStopped: () => {},
    };
  }

  it("doesn't take another program's answer for the local server's", async () => {
    const server = new LocalServer({
      ...options(),
      secrets: () => ({
        tokenSigning: 'a',
        chatShareSecret: 'b',
        chatShareSalt: 'c',
      }),
      capability: 'd',
      databaseUrl: () => '',
    } as ConstructorParameters<typeof LocalServer>[0]);
    stop = () => server.stop(1000);
    await server.start();
    expect(await getJson(server.url)).toEqual({
      process_id: server.pid,
      answers: 4,
    });
  });

  it("doesn't take another program's answer for the Brain's", async () => {
    const brain = new InstalledBrain({
      ...options(),
      environment: async () => ({}),
    });
    stop = () => brain.stop(1000);
    const pid = await brain.start('http://127.0.0.1:3100');
    expect(await getJson(`http://127.0.0.1:${brain.port}`)).toEqual({
      process_id: pid,
      answers: 4,
    });
  });
});
