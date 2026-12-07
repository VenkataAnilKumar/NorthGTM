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

import { SessionAccountTag } from '@/components/Session/SessionAccountTag';
import { DsText } from '@/components/ui/ds-text';
import { agentRolePreset, sessionAgentRoles } from '@/lib/agentRolePresets';
import { useAuthStore } from '@/store/authStore';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

const NO_WORKERS: Agent[] = [];

interface SessionGtmContextProps {
  projectId: string | null | undefined;
  /** The Session's tasks, whose assigned agents show which roles worked. */
  tasks: Record<string, { taskAssigning?: Agent[] }> | null | undefined;
}

/**
 * The GTM framing in a Session header: the account it is about and the
 * roles (Researcher, Writer) that worked in it. Open-ended Sessions show
 * nothing here, so they look as they always have.
 */
export function SessionGtmContext({
  projectId,
  tasks,
}: SessionGtmContextProps) {
  const { t } = useTranslation();
  const workerList = useAuthStore(
    (state) => state.workerListData?.[state.email as string]
  );
  const workers = Array.isArray(workerList) ? workerList : NO_WORKERS;
  const roles = useMemo(() => {
    const agents = Object.values(tasks ?? {}).flatMap(
      (task) => task?.taskAssigning ?? []
    );
    return sessionAgentRoles(agents, workers);
  }, [tasks, workers]);
  const roleNames = roles
    .map((role) => agentRolePreset(role))
    .filter((preset) => preset !== null)
    .map((preset) => t(preset.nameKey));

  return (
    <>
      <SessionAccountTag projectId={projectId} />
      {roleNames.length ? (
        <DsText
          as="span"
          role="meta"
          data-session-roles
          className="min-w-0 truncate text-ds-ink-muted-default"
          title={roleNames.join(' · ')}
        >
          {roleNames.join(' · ')}
        </DsText>
      ) : null}
    </>
  );
}
