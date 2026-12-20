<script setup lang="ts">
import { useAdminI18n } from "@openrin/admin-runtime";
import {
  RinButton,
  RinColumn,
  RinDialog,
  RinInput,
  RinRow,
  RinSelect,
  RinTextarea,
} from "@openrin/ui";
import { computed, ref, watch } from "vue";
import type { UpdateShowcaseHomeSettingsInput } from "../lib/schemas.ts";
import type {
  ShowcaseHomeMode,
  ShowcaseHomeSettings,
  ShowcaseProductDTO,
} from "../lib/types.ts";

const props = defineProps<{
  open: boolean;
  settings: ShowcaseHomeSettings;
  products: ShowcaseProductDTO[];
  saving: boolean;
}>();

const emit = defineEmits<{
  "update:open": [value: boolean];
  submit: [patch: UpdateShowcaseHomeSettingsInput];
}>();

const { t } = useAdminI18n();

const mode = ref<ShowcaseHomeMode>("off");
const productSlug = ref("");
const feedTitle = ref("");
const feedDescription = ref("");

watch(
  () => [props.open, props.settings] as const,
  ([isOpen, next]) => {
    if (!isOpen) return;
    mode.value = next.mode;
    productSlug.value = next.productSlug;
    feedTitle.value = next.feedTitle;
    feedDescription.value = next.feedDescription;
  },
  { immediate: true },
);

const modeOptions = computed(() => [
  { value: "off", label: t("showcase.homeModeOff") },
  { value: "product", label: t("showcase.homeModeProduct") },
  { value: "gallery", label: t("showcase.homeModeGallery") },
]);

const productOptions = computed(() => [
  { value: "", label: t("showcase.flagshipPlaceholder") },
  ...props.products.map((p) => ({
    value: p.slug,
    label: `${p.name} (/apps/${p.slug})`,
  })),
]);

function handleSubmit(): void {
  emit("submit", {
    mode: mode.value,
    productSlug: mode.value === "product" ? productSlug.value : "",
    feedTitle: feedTitle.value.trim(),
    feedDescription: feedDescription.value.trim(),
  });
}
</script>

<template>
  <RinDialog
    :open="props.open"
    :title="t('showcase.settingsTitle')"
    @update:open="emit('update:open', $event)"
  >
    <form class="sc-settings-form" @submit.prevent="handleSubmit">
      <RinColumn :gap="4">
        <div class="sc-field">
          <label class="sc-label">{{ t("showcase.homeModeLabel") }}</label>
          <RinSelect
            :model-value="mode"
            :options="modeOptions"
            :disabled="props.saving"
            @update:model-value="mode = $event as ShowcaseHomeMode"
          />
        </div>

        <div v-if="mode === 'product'" class="sc-field">
          <label class="sc-label">{{ t("showcase.flagshipLabel") }}</label>
          <RinSelect
            :model-value="productSlug"
            :options="productOptions"
            :disabled="props.saving"
            @update:model-value="productSlug = String($event)"
          />
        </div>

        <RinInput
          v-model="feedTitle"
          :label="t('showcase.feedTitleLabel')"
          :placeholder="t('showcase.feedTitlePlaceholder')"
          :disabled="props.saving"
        />

        <RinTextarea
          v-model="feedDescription"
          :rows="2"
          :label="t('showcase.feedDescLabel')"
          :placeholder="t('showcase.feedDescPlaceholder')"
          :disabled="props.saving"
        />

        <RinRow justify="end" :gap="2">
          <RinButton
            type="button"
            variant="secondary"
            size="sm"
            :disabled="props.saving"
            @click="emit('update:open', false)"
          >
            {{ t("showcase.cancel") }}
          </RinButton>
          <RinButton type="submit" variant="primary" size="sm" :loading="props.saving">
            {{ props.saving ? t("showcase.saving") : t("showcase.save") }}
          </RinButton>
        </RinRow>
      </RinColumn>
    </form>
  </RinDialog>
</template>

<style scoped lang="less">
.sc-field {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.sc-label {
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--rin-text);
}
</style>
