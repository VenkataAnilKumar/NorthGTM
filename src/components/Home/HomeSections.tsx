// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import Spaces from './Spaces';
import { useHomeSection } from './hooks/useHomeSection';

/** Table / grid / board body for the section selected in the sidebar rail. */
export default function HomeSections() {
  const { section } = useHomeSection();

  return (
    <div className="w-full min-w-0 flex-1 pt-4 pb-12">
      {section === 'spaces' && <Spaces />}
    </div>
  );
}
