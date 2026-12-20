<script setup lang="ts">
import { Download, Globe, Laptop } from "lucide-vue-next";
import { type Component, computed } from "vue";
import {
  type LucidePlatformIconName,
  PLATFORM_ICON_DEFS,
  PLATFORM_LUCIDE_ICONS,
} from "../lib/platform-icons.ts";
import type { ProductPlatformOs } from "../lib/types.ts";

const props = withDefaults(
  defineProps<{
    os: ProductPlatformOs;
    size?: number;
  }>(),
  { size: 15 },
);

const LUCIDE_MAP: Readonly<Record<LucidePlatformIconName, Component>> = {
  globe: Globe,
  laptop: Laptop,
  download: Download,
};

const iconDef = computed(() => PLATFORM_ICON_DEFS[props.os] ?? null);
const lucideComponent = computed(() => {
  const name = PLATFORM_LUCIDE_ICONS[props.os] ?? "download";
  return LUCIDE_MAP[name];
});
</script>

<template>
  <svg
    v-if="iconDef"
    xmlns="http://www.w3.org/2000/svg"
    :width="props.size"
    :height="props.size"
    :viewBox="iconDef.viewBox"
    fill="currentColor"
    class="sc-os-svg"
    aria-hidden="true"
  >
    <path :d="iconDef.d" />
  </svg>
  <component
    :is="lucideComponent"
    v-else
    :size="props.size"
    class="sc-os-svg"
    aria-hidden="true"
  />
</template>

<style scoped lang="less">
.sc-os-svg {
  display: block;
  flex-shrink: 0;
}
</style>
