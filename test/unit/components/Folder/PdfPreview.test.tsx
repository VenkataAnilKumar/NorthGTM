// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { pdfPreviewUrl } from '@/components/Folder/PdfPreview';
import { expect, it } from 'vitest';
it('retains authorization and gives the native viewer a filename and width fit', () => {
  const url = new URL(
    pdfPreviewUrl(
      'http://localhost:5001/files/stream?path=a%2Fb.pdf&project_id=p',
      '中文 report.pdf'
    )
  );
  expect(decodeURIComponent(url.pathname)).toBe(
    '/files/stream/中文 report.pdf'
  );
  expect(url.searchParams.get('path')).toBe('a/b.pdf');
  expect(url.hash).toBe('#view=FitH');
});
it('keeps the file access grant on the named Brain PDF URL', () => {
  const url = new URL(
    pdfPreviewUrl(
      'http://localhost:5001/files/stream?path=a.pdf&project_id=p&email=e&access=grant.sig',
      'a.pdf'
    )
  );
  expect(url.pathname).toBe('/files/stream/a.pdf');
  expect(url.searchParams.get('access')).toBe('grant.sig');
});
it('keeps signed remote URLs and explicit zoom intact', () => {
  expect(
    pdfPreviewUrl(
      'https://example.com/file?signature=secret#zoom=125',
      'report.pdf'
    )
  ).toBe('https://example.com/file?signature=secret#zoom=125');
});
it('leaves a URL it cannot parse unchanged', () => {
  expect(pdfPreviewUrl('', 'report.pdf')).toBe('');
  expect(pdfPreviewUrl('relative/report.pdf', 'report.pdf')).toBe(
    'relative/report.pdf'
  );
});
it('names local previews only when the query carries the file path', () => {
  const named = new URL(
    pdfPreviewUrl(
      'localfile://preview/?path=%2Fdocs%2Factual.pdf',
      "Bob's report.pdf"
    )
  );
  expect(decodeURIComponent(named.pathname)).toBe("/Bob's report.pdf");
  expect(named.searchParams.get('path')).toBe('/docs/actual.pdf');

  // The host reads an empty path as "use the URL path", so the display name
  // must not take its place.
  const empty = new URL(
    pdfPreviewUrl('localfile://preview/docs/actual.pdf?path=', 'other.pdf')
  );
  expect(empty.pathname).toBe('/docs/actual.pdf');
});
