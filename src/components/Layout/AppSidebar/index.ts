// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/**
 * Reusable app-sidebar kit. Every page rail in the layout (workspace, home,
 * settings) is composed from these primitives so rows, spacing and motion stay
 * identical across pages.
 */
export {
  SIDEBAR_FOLD_SPRING,
  SIDEBAR_TOOLTIP_CONTENT_CLASS,
} from './constants';
export {
  NavTab,
  SIDEBAR_TAB_LABEL_CLASS,
  sidebarTabButtonClass,
  type NavTabLayout,
  type NavTabProps,
} from './NavTab';
export { SidebarBackHeader } from './SidebarBackHeader';
export { SidebarCountBadge } from './SidebarCountBadge';
export {
  SidebarScrollArea,
  type SidebarScrollAreaProps,
} from './SidebarScrollArea';
export {
  SidebarNavGroup,
  SidebarRailSpacer,
  SidebarSection,
  SidebarSeparator,
  SidebarShell,
  type SidebarNavGroupProps,
  type SidebarSectionProps,
  type SidebarShellProps,
} from './SidebarShell';
