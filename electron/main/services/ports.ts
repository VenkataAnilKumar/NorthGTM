// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import fs from 'node:fs';
import net from 'node:net';
import { StartupError } from './reasons';

export function isPortFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.once('error', () => resolve(false));
    probe.listen({ port, host: '127.0.0.1', exclusive: true }, () =>
      probe.close(() => resolve(true))
    );
  });
}

/** Any free port, for a part nothing outside the app connects to. */
export function anyFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen({ port: 0, host: '127.0.0.1' }, () => {
      const { port } = probe.address() as net.AddressInfo;
      probe.close(() => resolve(port));
    });
  });
}

export async function firstFreePort(from: number, to: number) {
  for (let port = from; port <= to; port++)
    if (await isPortFree(port)) return port;
  throw new StartupError(
    { kind: 'no-free-port', from, to },
    `No free port from ${from} to ${to}`
  );
}

/** Keeps a port across starts, because webhook addresses contain it. */
export async function savedPort(file: string, from: number, to: number) {
  const previous = fs.existsSync(file)
    ? Number(fs.readFileSync(file, 'utf8'))
    : null;
  if (previous && (await isPortFree(previous)))
    return { port: previous, previous };
  const port = await firstFreePort(from, to);
  fs.writeFileSync(file, String(port));
  return { port, previous };
}
