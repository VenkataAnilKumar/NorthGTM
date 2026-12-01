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

import { cn } from '@/lib/utils';

/** Rounded app-icon tile (the macOS squircle) in a 80×80 box. */
const TILE_PATH =
  'M80 24.9152C80 23.9655 80.0004 23.0157 79.9946 22.0659C79.9898 21.2658 79.9806 20.4659 79.9588 19.6662C79.9118 17.9232 79.809 16.1653 79.499 14.4417C79.1847 12.6933 78.6713 11.066 77.8622 9.47734C77.0669 7.91589 76.028 6.48706 74.7884 5.24833C73.5491 4.0096 72.1199 2.97135 70.5578 2.1765C68.9675 1.36728 67.3385 0.854075 65.5882 0.539804C63.8644 0.23029 62.106 0.127669 60.363 0.0805822C59.5627 0.0589318 58.7624 0.0498056 57.9619 0.0448542C57.0116 0.039029 56.0613 0.0395144 55.111 0.0395144L44.0773 0H35.825L24.9865 0.0395144C24.0344 0.0395144 23.0823 0.039029 22.1301 0.0448542C21.328 0.0498056 20.5263 0.0589318 19.7244 0.0805822C17.9773 0.127669 16.2149 0.230387 14.4871 0.540289C12.7344 0.854463 11.1029 1.36747 9.51051 2.17611C7.94518 2.97106 6.51286 4.0094 5.27093 5.24833C4.02919 6.48697 2.98833 7.91551 2.19154 9.47666C1.38028 11.0661 0.865916 12.6943 0.550773 14.4437C0.240484 16.1666 0.137669 17.924 0.0903877 19.6662C0.0688344 20.466 0.0595141 21.2659 0.0546598 22.0659C0.0488346 23.0158 0 24.1957 0 25.1455L0.00029126 35.8339L0 44.1746L0.04932 55.09C0.04932 56.0411 0.0489317 56.9921 0.0546598 57.9432C0.0595141 58.7444 0.0688344 59.5453 0.0904848 60.3462C0.137669 62.0914 0.240678 63.8519 0.551258 65.5778C0.866304 67.3286 1.38057 68.9582 2.19115 70.5489C2.98804 72.1126 4.0291 73.5432 5.27093 74.7837C6.51277 76.0242 7.9447 77.0638 9.50974 77.8598C11.1031 78.6701 12.7353 79.184 14.4891 79.4986C16.2162 79.8086 17.978 79.9115 19.7244 79.9585C20.5263 79.9802 21.3281 79.9894 22.1302 79.9943C23.0824 80.0001 24.0344 79.9997 24.9865 79.9997L35.9229 80H44.1958L55.111 79.9996C56.0613 79.9996 57.0116 80.0001 57.9619 79.9943C58.7624 79.9894 59.5627 79.9802 60.363 79.9585C62.1066 79.9114 63.8656 79.8084 65.5902 79.4983C67.3395 79.1836 68.9677 78.6699 70.5571 77.8601C72.1195 77.0642 73.549 76.0244 74.7884 74.7837C76.0278 73.5434 77.0666 72.1129 77.862 70.5496C78.6715 68.9581 79.1849 67.3277 79.4994 65.5758C79.8091 63.8505 79.9118 62.0907 79.9589 60.3462C79.9806 59.5452 79.9898 58.7443 79.9946 57.9432C80.0005 56.9921 80 56.0411 80 55.09C80 55.09 79.9994 44.3673 79.9994 44.1746V35.8251C79.9994 35.6828 80 24.9152 80 24.9152';

/**
 * The NorthGTM compass star from `src/assets/logo/icon_black.svg`, scaled
 * from its 24px tile to this 80px box. Each point has a bright and a shaded
 * facet; the centre pivot is cut out in the tile colour.
 */
const STAR_BRIGHT_PATHS = [
  'M40 11.33V40L32.5 32.5Z',
  'M68 40H40L47.5 32.5Z',
  'M40 67.33V40L47.5 47.5Z',
  'M12 40H40L32.5 47.5Z',
];
const STAR_SHADED_PATHS = [
  'M40 11.33L47.5 32.5L40 40Z',
  'M68 40L47.5 47.5L40 40Z',
  'M40 67.33L32.5 47.5L40 40Z',
  'M12 40L32.5 32.5L40 40Z',
];

/**
 * The NorthGTM app icon, drawn with theme tokens so it flips with the theme:
 * a dark tile with a light mark in light mode, a light tile with a dark mark
 * in dark mode. Decorative; callers give it a size.
 */
export function NorthGTMAppIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 80 80"
      aria-hidden
      focusable="false"
      data-northgtm-app-icon
      className={cn('shrink-0', className)}
    >
      <path
        d={TILE_PATH}
        fillRule="evenodd"
        clipRule="evenodd"
        className="fill-ds-ink-default-default"
      />
      {STAR_BRIGHT_PATHS.map((d) => (
        <path key={d} d={d} className="fill-ds-neutral-subtle-default" />
      ))}
      <g className="opacity-60">
        {STAR_SHADED_PATHS.map((d) => (
          <path key={d} d={d} className="fill-ds-neutral-subtle-default" />
        ))}
      </g>
      <circle cx="40" cy="40" r="4.2" className="fill-ds-ink-default-default" />
    </svg>
  );
}
