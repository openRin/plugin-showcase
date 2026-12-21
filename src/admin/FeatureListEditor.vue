<script setup lang="ts">
import { useAdminI18n } from "@openrin/admin-runtime";
import { RinButton, RinInput, RinRow, RinTextarea } from "@openrin/ui";
import { Plus, Trash2 } from "lucide-vue-next";
import { computed } from "vue";
import { MAX_FEATURES, type ShowcaseFeature } from "../lib/types.ts";

const props = defineProps<{
  modelValue: ShowcaseFeature[];
  disabled?: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: ShowcaseFeature[]];
}>();

const { t } = useAdminI18n();
const canAdd = computed(() => props.modelValue.length < MAX_FEATURES);

function addFeature(): void {
  if (!canAdd.value) return;
  emit("update:modelValue", [...props.modelValue, { title: "", description: "" }]);
}

function updateItem(index: number, patch: Partial<ShowcaseFeature>): void {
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
</script>

<template>
  <div class="sc-features">
    <RinRow align="center" justify="between" :gap="2">
      <span class="sc-field-title">{{ t("showcase.featuresLabel") }}</span>
      <RinButton
        type="button"
        variant="secondary"
        size="sm"
        :disabled="props.disabled || !canAdd"
        @click="addFeature"
      >
        <Plus :size="14" />
        <span>{{ t("showcase.addFeature") }}</span>
      </RinButton>
    </RinRow>

    <div v-if="props.modelValue.length > 0" class="sc-feature-grid">
      <div v-for="(feat, idx) in props.modelValue" :key="idx" class="sc-feature-item">
        <RinRow align="center" :gap="2">
          <RinInput
            :model-value="feat.title"
            class="sc-flex-1"
            :placeholder="t('showcase.featureTitlePlaceholder')"
            :aria-label="t('showcase.featureTitlePlaceholder')"
            :disabled="props.disabled"
            @update:model-value="updateItem(idx, { title: String($event) })"
          />
          <RinButton
            type="button"
            variant="ghost"
            size="sm"
            :disabled="props.disabled"
            :title="t('showcase.removeFeature')"
            :aria-label="t('showcase.removeFeature')"
            @click="removeItem(idx)"
          >
            <Trash2 :size="14" />
          </RinButton>
        </RinRow>
        <RinTextarea
          :model-value="feat.description"
          :rows="2"
          :placeholder="t('showcase.featureDescPlaceholder')"
          :disabled="props.disabled"
          @update:model-value="updateItem(idx, { description: String($event) })"
        />
      </div>
    </div>
  </div>
</template>

<style scoped lang="less">
.sc-features {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
}

.sc-field-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--rin-text);
}

.sc-feature-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.625rem;

  @media (max-width: 720px) {
    grid-template-columns: minmax(0, 1fr);
  }
}

.sc-feature-item {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.75rem;
  border: 1px solid var(--rin-border);
  border-radius: var(--rin-radius-sm, 0.5rem);
  background: var(--rin-surface);
}

.sc-flex-1 {
  flex: 1 1 auto;
  min-width: 0;
}
</style>
