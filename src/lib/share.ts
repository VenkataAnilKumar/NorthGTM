// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { proxyFetchPost } from '@/api/http';
import { SITE_URL } from '@/lib';
import i18next from 'i18next';
import { toast } from 'sonner';

export const share = async (taskId: string) => {
  try {
    const res = await proxyFetchPost(`/api/v1/chat/share`, {
      task_id: taskId,
    });
    const shareLink = `${import.meta.env.VITE_USE_LOCAL_PROXY === 'true' ? 'northgtm://callback' : `${SITE_URL}/download`}?share_token=${res.share_token}__${taskId}`;
    navigator.clipboard
      .writeText(shareLink)
      .then(() => {
        toast.success(
          i18next.t('chat.share-link-copied', {
            defaultValue: 'The share link has been copied.',
          })
        );
      })
      .catch((err) => {
        console.error('Failed to copy:', err);
      });
  } catch (error) {
    console.error('Failed to share task:', error);
  }
};
