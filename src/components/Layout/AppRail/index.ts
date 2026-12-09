// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

export {
  default as AppRail,
  getAppRailPlace,
  shouldShowAppRail,
  type AppRailPlace,
} from './AppRail';
export { AppRailButton, AppRailItem } from './AppRailButton';
export {
  getChoosableSpaces,
  pinSpaceOrChoose,
  usePinnedSpaceIds,
  usePinnedSpacesChooser,
} from './pinnedSpaces';
export { PinnedSpacesChooser } from './PinnedSpacesChooser';
export { SpaceRailTile, spaceRailStatusText } from './SpaceRailTile';
export { SpaceRailTileMenu } from './SpaceRailTileMenu';
