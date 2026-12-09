// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { RecurringSchedule } from './automationSchedule';

/** Copy lives under `triggers.examples.<id>.{title,description,prompt}`. */
export type AutomationExample = {
  id: string;
  schedule: RecurringSchedule;
};

const daily = (hour: number): RecurringSchedule => ({
  frequency: 'daily',
  hour,
  minute: 0,
});
const weekly = (weekday: number, hour: number): RecurringSchedule => ({
  frequency: 'weekly',
  hour,
  minute: 0,
  weekdays: [weekday],
});

/** One shared set, in the same order, for every user. */
export const AUTOMATION_EXAMPLES: AutomationExample[] = [
  { id: 'meeting-prep-brief', schedule: daily(8) },
  { id: 'campaign-performance-recap', schedule: weekly(1, 9) },
  { id: 'hiring-pipeline-digest', schedule: weekly(5, 16) },
  { id: 'expense-report-review', schedule: daily(10) },
  { id: 'inbox-triage', schedule: daily(7) },
  { id: 'weekly-feature-usage-recap', schedule: weekly(1, 9) },
];
