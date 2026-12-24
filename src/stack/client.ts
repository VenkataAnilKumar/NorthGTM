// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { getServerUrl } from '@/lib/serverUrl';
import { StackClientApp } from '@stackframe/react';
import { useNavigate } from 'react-router-dom';
import { hasStackKeys } from '../lib';

const hasSlackKeys = hasStackKeys();

export const stackClientApp = hasSlackKeys
  ? new StackClientApp({
      projectId: import.meta.env.VITE_STACK_PROJECT_ID,
      publishableClientKey: import.meta.env.VITE_STACK_PUBLISHABLE_CLIENT_KEY,
      tokenStore: 'cookie',
      redirectMethod: {
        useNavigate,
      },
      urls: {
        oauthCallback: `${getServerUrl()}/api/v1/redirect/callback`,
      },
    })
  : null;
