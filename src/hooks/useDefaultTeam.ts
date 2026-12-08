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

import { addDefaultTeamOnce } from '@/lib/agentRolePresets';
import { useAuthStore, useWorkerList } from '@/store/authStore';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Adds the Researcher and Writer to the signed-in account's workers the
 * first time a new-Session composer opens, so a new Session's team has them.
 * A role the person later removes is not added back.
 */
export function useDefaultTeam(): void {
  const { t } = useTranslation();
  const email = useAuthStore((state) => state.email);
  const setWorkerList = useAuthStore((state) => state.setWorkerList);
  const workers = useWorkerList();
  useEffect(() => {
    const team = addDefaultTeamOnce(email, workers, t);
    if (team) setWorkerList(team);
  }, [email, setWorkerList, t, workers]);
}
