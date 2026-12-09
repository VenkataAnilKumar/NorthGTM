// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { deferInlineScriptsUntilLoad } from '@/lib/htmlFontStyles';
import { describe, expect, it } from 'vitest';

describe('deferInlineScriptsUntilLoad', () => {
  it('keeps inline scripts after a parser-blocking external script in place', () => {
    const input = `<!doctype html><html><head>
<script>window.preConfig = true;</script>
<script src="https://cdn.example.com/chart.js"></script>
<script>window.postInit = true;</script>
</head></html>`;

    const output = deferInlineScriptsUntilLoad(input);

    expect(output).toBe(input);
  });

  it('defers inline scripts that follow an async external script', () => {
    const input = `<script SRC="https://cdn.example.com/lib.js" ASYNC></script><script>window.after = 1;</script>`;

    const output = deferInlineScriptsUntilLoad(input);

    expect(output).not.toContain('<script>window.after = 1;</script>');
    expect(output).toContain("window.addEventListener('load'");
  });

  it('does not mistake data-src as an external script source', () => {
    const input =
      '<script data-src="fake.js"></script><script>window.inline = 1;</script>';

    const output = deferInlineScriptsUntilLoad(input);

    expect(output).toBe(input);
  });

  it('preserves inline script global execution via dynamic script injection', () => {
    const input = `<script defer src="https://cdn.example.com/lib.js"></script><script>window.shared = 1;</script>`;

    const output = deferInlineScriptsUntilLoad(input);

    expect(output).toContain("document.createElement('script')");
    expect(output).toContain('window.shared = 1;');
    expect(output).toContain('Deferred inline script execution failed');
  });

  it('does not rewrite non-javascript script types', () => {
    const input = `<script defer src="https://cdn.example.com/lib.js"></script><script type="application/json">{"k":"v"}</script><script type="text/template"><div>{{name}}</div></script>`;

    const output = deferInlineScriptsUntilLoad(input);

    expect(output).toContain(
      '<script type="application/json">{"k":"v"}</script>'
    );
    expect(output).toContain(
      '<script type="text/template"><div>{{name}}</div></script>'
    );
  });

  it('supports javascript mime types with parameters', () => {
    const input = `<script type="module" src="https://cdn.example.com/lib.js"></script><script type="text/javascript; charset=utf-8">window.paramType = 1;</script>`;

    const output = deferInlineScriptsUntilLoad(input);

    expect(output).not.toContain('window.paramType = 1;</script>');
    expect(output).toContain("window.addEventListener('load'");
  });
});
