<script setup lang="ts">
import { useAdminI18n } from "@openrin/admin-runtime";
import { RinButton, RinInput, RinRow, RinSelect } from "@openrin/ui";
import { Plus, Trash2 } from "lucide-vue-next";
import { computed } from "vue";
import { PLATFORM_LABELS } from "../lib/platform-icons.ts";
import {
  isValidHttpUrl,
  MAX_PLATFORMS,
  PRODUCT_PLATFORM_OS_LIST,
  type ProductPlatformLink,
  type ProductPlatformOs,
} from "../lib/types.ts";
import PlatformIcon from "./PlatformIcon.vue";

const props = defineProps<{
  modelValue: ProductPlatformLink[];
  disabled?: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: ProductPlatformLink[]];
}>();

const { t } = useAdminI18n();

const osOptions = computed(() =>
  PRODUCT_PLATFORM_OS_LIST.map((os) => ({
    value: os,
    label: PLATFORM_LABELS[os],
  })),
);

const canAdd = computed(() => props.modelValue.length < MAX_PLATFORMS);

function addPlatform(): void {
  if (!canAdd.value) return;
  emit("update:modelValue", [...props.modelValue, { os: "ios", label: "", url: "" }]);
}

function updateItem(index: number, patch: Partial<ProductPlatformLink>): void {
  emit(
    "update:modelValue",
    props.modelValue.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
  );
}

function removeItem(index: number): void {
  emit(
    "update:modelValue",
    props.modelValue.filter((_, idx) => idx !== index),
  );
}

function isUrlInvalid(url: string): boolean {
  return url.trim().length > 0 && !isValidHttpUrl(url);
}
</script>

<template>
  <div class="sc-platforms">
    <RinRow align="center" justify="between" :gap="2">
      <span class="sc-field-title">{{ t("showcase.platformsLabel") }}</span>
      <RinButton
        type="button"
        variant="secondary"
        size="sm"
        :disabled="props.disabled || !canAdd"
        @click="addPlatform"
      >
        <Plus :size="14" />
        <span>{{ t("showcase.addPlatform") }}</span>
      </RinButton>
    </RinRow>

    <div v-for="(item, idx) in props.modelValue" :key="idx" class="sc-platform-row">
      <div class="sc-platform-icon">
        <PlatformIcon :os="item.os" :size="16" />
      </div>
      <div class="sc-platform-os">
        <RinSelect
          :model-value="item.os"
          :options="osOptions"
          :disabled="props.disabled"
          @update:model-value="updateItem(idx, { os: $event as ProductPlatformOs })"
        />
      </div>
      <div class="sc-platform-label">
        <RinInput
          :model-value="item.label"
          :placeholder="t('showcase.platformLabelPlaceholder')"
          :aria-label="t('showcase.platformLabelPlaceholder')"
          :disabled="props.disabled"
          @update:model-value="updateItem(idx, { label: String($event) })"
        />
      </div>
      <div class="sc-platform-url">
        <RinInput
          :model-value="item.url"
          type="url"
          :placeholder="t('showcase.platformUrlPlaceholder')"
          :aria-label="t('showcase.platformUrlPlaceholder')"
          :error="isUrlInvalid(item.url) ? t('showcase.platformUrlInvalid') : undefined"
          :disabled="props.disabled"
          @update:model-value="updateItem(idx, { url: String($event) })"
        />
      </div>
      <RinButton
        type="button"
        variant="ghost"
        size="sm"
        :disabled="props.disabled"
        :title="t('showcase.removePlatform')"
        :aria-label="t('showcase.removePlatform')"
        @click="removeItem(idx)"
      >
        <Trash2 :size="14" />
      </RinButton>
    </div>
  </div>
</template>

<style scoped lang="less">
.sc-platforms {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
}

.sc-field-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--rin-text);
}

.sc-platform-row {
  display: grid;
  grid-template-columns: 1.5rem 7.5rem minmax(7rem, 0.8fr) minmax(9rem, 1.4fr) auto;
  align-items: start;
  gap: 0.5rem;

  @media (max-width: 720px) {
    grid-template-columns: 1.5rem minmax(0, 1fr) auto;
  }
}

.sc-platform-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 2.25rem;
  color: var(--rin-text-muted);
}

.sc-platform-os,
.sc-platform-label,
.sc-platform-url {
  min-width: 0;
}

@media (max-width: 720px) {
  .sc-platform-label,
  .sc-platform-url {
    grid-column: 1 / -1;
  }
}
</style>
