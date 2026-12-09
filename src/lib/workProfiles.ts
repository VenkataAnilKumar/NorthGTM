// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/**
 * Work role saved to the user's profile during onboarding or in Settings.
 * `others` is the default when the user skips the onboarding step.
 */
export const WORK_PROFILE_IDS = [
  'product-management',
  'engineering',
  'human-resources',
  'finance',
  'marketing',
  'sales',
  'operations',
  'data-science',
  'design',
  'legal',
  'scientist',
  'student',
  'founder',
  'healthcare',
  'writer',
  'educator',
  'consultant',
  'others',
] as const;

export const DEFAULT_WORK_PROFILE = 'others' as const;

export type WorkProfileId = (typeof WORK_PROFILE_IDS)[number];

export function isWorkProfileId(value: unknown): value is WorkProfileId {
  return (WORK_PROFILE_IDS as readonly unknown[]).includes(value);
}

/** Resolve saved roles from the previous catalogue without retaining old IDs. */
export function normalizeWorkProfile(value: unknown): WorkProfileId {
  if (isWorkProfileId(value)) return value;

  switch (value) {
    case 'backend-engineering':
    case 'frontend-engineering':
    case 'devops':
    case 'data-engineering':
    case 'software-engineer':
      return 'engineering';
    case 'researcher':
      return 'scientist';
    case 'hr':
      return 'human-resources';
    default:
      return DEFAULT_WORK_PROFILE;
  }
}

// Literal keys so the i18n integrity check can verify each one exists.
export const WORK_PROFILE_LABEL_KEYS: Record<WorkProfileId, string> = {
  'product-management': 'setting.work-profile-product-management',
  engineering: 'setting.work-profile-engineering',
  'human-resources': 'setting.work-profile-human-resources',
  finance: 'setting.work-profile-finance',
  marketing: 'setting.work-profile-marketing',
  sales: 'setting.work-profile-sales',
  operations: 'setting.work-profile-operations',
  'data-science': 'setting.work-profile-data-science',
  design: 'setting.work-profile-design',
  legal: 'setting.work-profile-legal',
  scientist: 'setting.work-profile-scientist',
  student: 'setting.work-profile-student',
  founder: 'setting.work-profile-founder',
  healthcare: 'setting.work-profile-healthcare',
  writer: 'setting.work-profile-writer',
  educator: 'setting.work-profile-educator',
  consultant: 'setting.work-profile-consultant',
  others: 'setting.work-profile-others',
};
