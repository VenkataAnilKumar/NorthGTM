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

import { ApprovalModeSelect } from '@/components/ChatBox/BottomBox/ApprovalModeSelect';
import type { PermissionProfileName } from '@/service/permissionProfileApi';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  profile: 'full_access' as PermissionProfileName,
}));

vi.mock('@/service/permissionProfileApi', () => ({
  getSpacePermissionProfile: vi.fn(async (spaceId: string) => ({
    space_id: spaceId,
    profile_name: mocks.profile,
    sandbox_mode: 'workspace-write',
    approval_mode: 'on-request',
    reviewer_mode: 'user',
    revision: 1,
    updated_by: 'user',
    created_at: null,
    updated_at: null,
  })),
  putSpacePermissionProfile: vi.fn(),
}));

describe('ApprovalModeSelect', () => {
  beforeEach(() => {
    mocks.profile = 'full_access';
  });

  it('shows Ask me first, without a menu, in an account Session', async () => {
    render(<ApprovalModeSelect spaceId="space-1" accountSession />);

    const status = await screen.findByRole('status', {
      name: /Approval mode: Ask me first\. Account Sessions always ask first/,
    });
    expect(status).toHaveAttribute(
      'title',
      'Account Sessions always ask first. A message to another person waits for your approval.'
    );
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('keeps Read only in an account Session when the Space is read only', async () => {
    mocks.profile = 'read_only';
    render(<ApprovalModeSelect spaceId="space-1" accountSession />);

    expect(
      await screen.findByRole('status', { name: /Approval mode: Read only/ })
    ).toBeInTheDocument();
  });

  it('shows the Space mode as a menu in other Sessions', async () => {
    render(<ApprovalModeSelect spaceId="space-1" />);

    expect(
      await screen.findByRole('button', { name: 'Approval mode: Full access' })
    ).toBeInTheDocument();
  });
});
