// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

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
