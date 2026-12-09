// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import i18n from '@/i18n';
import { toast } from 'sonner';

export function showTrafficToast() {
  toast(
    <div>
      {i18n.t(
        'chat.we-re-experiencing-high-traffic-please-try-again-in-a-few-moments'
      )}
    </div>,
    {
      id: 'northgtm-traffic',
      duration: 5000,
      closeButton: true,
    }
  );
}
