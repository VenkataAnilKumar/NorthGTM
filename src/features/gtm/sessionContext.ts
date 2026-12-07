// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========

import type { ResearchBrief, RunRecord } from './types';

type Translate = (key: string, options?: Record<string, unknown>) => string;

/** The newest research brief among an account's runs (newest first). */
export function latestBrief(
  runs: readonly RunRecord[]
): { brief: ResearchBrief; createdAt: string } | null {
  for (const run of runs) {
    const brief = run.result?.brief;
    if (brief) return { brief, createdAt: run.created_at };
  }
  return null;
}

/**
 * The first message of a Session started from an account page: the user's
 * request, then the account's research brief as context. The brief's claims
 * keep their sources, so the Session can cite them, and the rules say to
 * treat only cited research as fact and to send nothing.
 */
export function accountSessionMessage({
  request,
  domain,
  brief,
  briefTime,
  t,
}: {
  request: string;
  domain: string;
  brief: ResearchBrief | null;
  /** When the brief was written, already formatted for the reader. */
  briefTime?: string;
  t: Translate;
}): string {
  const lines = [
    request.trim(),
    '',
    '---',
    t('layout.gtm-session-context-heading', { domain }),
    t('layout.gtm-session-context-rules'),
  ];
  if (!brief) {
    lines.push('', t('layout.gtm-session-context-no-brief'));
    return lines.join('\n');
  }

  const sources = new Map(brief.sources.map((source) => [source.id, source]));
  lines.push(
    '',
    briefTime
      ? t('layout.gtm-session-context-brief', { time: briefTime })
      : t('layout.gtm-session-context-brief-undated')
  );
  if (brief.claims.length) {
    lines.push('', `${t('layout.gtm-claims-title')}:`);
    for (const claim of brief.claims) {
      const cited = claim.source_ids
        .map((id) => sources.get(id))
        .filter((source) => source !== undefined)
        .map((source) =>
          source.url ? `${source.title} <${source.url}>` : source.title
        );
      lines.push(
        cited.length
          ? `- ${claim.text} (${cited.join('; ')})`
          : `- ${claim.text} (${t('layout.gtm-claim-unsupported')})`
      );
    }
  }
  if (brief.unknowns.length) {
    lines.push('', `${t('layout.gtm-unknowns-title')}:`);
    for (const unknown of brief.unknowns) {
      lines.push(`- ${unknown.topic}: ${unknown.note}`);
    }
  }
  return lines.join('\n');
}
