/** @jsxImportSource @openrin/jsx */
import type { SsrNode } from "@openrin/jsx";
import { Icon } from "@openrin/ui/ssr";
import { Download, Globe, Laptop } from "lucide";
import {
  type LucidePlatformIconName,
  PLATFORM_ICON_DEFS,
  PLATFORM_LUCIDE_ICONS,
} from "../lib/platform-icons.ts";
import type { ProductPlatformOs } from "../lib/types.ts";

const LUCIDE_MAP: Readonly<Record<LucidePlatformIconName, typeof Globe>> = {
  globe: Globe,
  laptop: Laptop,
  download: Download,
};

export interface PlatformIconProps {
  os: ProductPlatformOs;
  size?: number;
  class?: string;
}

export function PlatformIcon({ os, size = 16, class: className }: PlatformIconProps): SsrNode {
  const cls = className ? `rin-showcase-os-icon ${className}` : "rin-showcase-os-icon";
  const def = PLATFORM_ICON_DEFS[os];
  if (def) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox={def.viewBox}
        fill="currentColor"
        class={cls}
        aria-hidden="true"
      >
        <path d={def.d} />
      </svg>
    );
  }
  const lucideName = PLATFORM_LUCIDE_ICONS[os] ?? "download";
  return <Icon icon={LUCIDE_MAP[lucideName]} size={size} class={cls} />;
}
