<script setup lang="ts">
import { useAdminI18n, useImageUpload } from "@openrin/admin-runtime";
import { RinButton, RinImage, RinImageUpload, RinRow, toast } from "@openrin/ui";
import { Plus, X } from "lucide-vue-next";
import { computed, ref } from "vue";
import { isValidImageUrl, MAX_SCREENSHOTS } from "../lib/types.ts";

const props = defineProps<{
  modelValue: string[];
  disabled?: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: string[]];
}>();

const { t } = useAdminI18n();
const { uploadAvatar, avatarLabels } = useImageUpload();
const pendingUrl = ref("");

const canAddMore = computed(() => props.modelValue.length < MAX_SCREENSHOTS);

function appendImage(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || !isValidImageUrl(trimmed)) {
    toast.error(t("showcase.invalidImageUrl"));
    return false;
  }
  if (props.modelValue.length >= MAX_SCREENSHOTS) return false;
  emit("update:modelValue", [...props.modelValue, trimmed]);
  pendingUrl.value = "";
  return true;
}

async function uploadAndAppend(file: File): Promise<string> {
  if (!canAddMore.value) return "";
  const url = await uploadAvatar(file);
  if (url) appendImage(url);
  return "";
}

function handleAddPending(): void {
  if (!pendingUrl.value.trim()) return;
  appendImage(pendingUrl.value);
}

function removeImage(index: number): void {
  emit(
    "update:modelValue",
    props.modelValue.filter((_, idx) => idx !== index),
  );
}
</script>

<template>
  <div class="sc-shots-field">
    <RinRow align="center" justify="between" :gap="2">
      <span class="sc-field-title">{{ t("showcase.screenshotsLabel") }}</span>
      <span class="sc-shots-count">{{ props.modelValue.length }} / {{ MAX_SCREENSHOTS }}</span>
    </RinRow>

    <div v-if="props.modelValue.length > 0" class="sc-shots-strip">
      <div
        v-for="(src, idx) in props.modelValue"
        :key="`${src}-${idx}`"
        class="sc-shot-thumb-wrap"
      >
        <RinImage :src="src" alt="" size="sm" class="sc-shot-thumb" />
        <button
          type="button"
          class="sc-shot-remove"
          :title="t('showcase.removeScreenshot')"
          :aria-label="t('showcase.removeScreenshot')"
          :disabled="props.disabled"
          @click="removeImage(idx)"
        >
          <X :size="12" />
        </button>
      </div>
    </div>

    <RinImageUpload
      v-if="canAddMore"
      v-model="pendingUrl"
      :upload-fn="uploadAndAppend"
      :labels="avatarLabels"
      :placeholder="t('showcase.screenshotsPlaceholder')"
      shape="rounded"
      :aspect-ratio="16 / 10"
      :output-width="1440"
      :disabled="props.disabled"
    >
      <template #actions="{ busy }">
        <RinButton
          type="button"
          variant="secondary"
          size="sm"
          :disabled="props.disabled || busy || !pendingUrl.trim()"
          @click="handleAddPending"
        >
          <Plus :size="14" />
          <span>{{ t("showcase.addScreenshot") }}</span>
        </RinButton>
      </template>
    </RinImageUpload>
  </div>
</template>

<style scoped lang="less">
.sc-shots-field {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
}

.sc-field-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--rin-text);
}

.sc-shots-count {
  font-size: 0.75rem;
  color: var(--rin-text-muted);
  font-variant-numeric: tabular-nums;
}

.sc-shots-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 0.625rem;
}

.sc-shot-thumb-wrap {
  position: relative;
  width: 7.5rem;
  height: 4.6875rem;
  border: 1px solid var(--rin-border);
  border-radius: var(--rin-radius-sm, 0.5rem);
  overflow: hidden;
  background: var(--rin-surface-subtle, var(--rin-surface-muted));
}

.sc-shot-thumb {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.sc-shot-remove {
  position: absolute;
  top: 0.25rem;
  right: 0.25rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.35rem;
  height: 1.35rem;
  padding: 0;
  border: 1px solid rgb(255 255 255 / 0.35);
  border-radius: 999px;
  background: rgb(0 0 0 / 0.65);
  color: #ffffff;
  cursor: pointer;

  &:hover {
    background: rgb(0 0 0 / 0.85);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
}
</style>
