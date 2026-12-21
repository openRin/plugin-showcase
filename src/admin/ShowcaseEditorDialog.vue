<script setup lang="ts">
import { useAdminI18n, useImageUpload } from "@openrin/admin-runtime";
import {
  RinButton,
  RinCheckbox,
  RinColumn,
  RinDialog,
  RinGrid,
  RinImageUpload,
  RinInput,
  RinRow,
  RinSelect,
} from "@openrin/ui";
import { computed, ref, watch } from "vue";
import {
  isValidHttpUrl,
  isValidImageUrl,
  isValidSlug,
  normalizeSlug,
  type ProductPlatformLink,
  type ShowcaseFeature,
  type ShowcaseProductDTO,
  type ShowcaseStatus,
} from "../lib/types.ts";
import type { ShowcaseProductPayload } from "./api.ts";
import FeatureListEditor from "./FeatureListEditor.vue";
import PlatformListEditor from "./PlatformListEditor.vue";
import ScreenshotListField from "./ScreenshotListField.vue";

const props = defineProps<{
  open: boolean;
  editing: ShowcaseProductDTO | null;
  saving: boolean;
}>();

const emit = defineEmits<{
  "update:open": [value: boolean];
  submit: [payload: ShowcaseProductPayload];
}>();

const { t } = useAdminI18n();
const { uploadAvatar, avatarLabels } = useImageUpload();

const name = ref("");
const slug = ref("");
const slugTouched = ref(false);
const tagline = ref("");
const iconUrl = ref("");
const version = ref("");
const category = ref("");
const tagsText = ref("");
const platforms = ref<ProductPlatformLink[]>([]);
const screenshots = ref<string[]>([]);
const features = ref<ShowcaseFeature[]>([]);
const bodyMd = ref("");
const status = ref<ShowcaseStatus>("draft");
const includeInFeed = ref(true);
const sortOrder = ref("0");

watch(
  () => [props.open, props.editing] as const,
  ([isOpen, item]) => {
    if (!isOpen) return;
    if (item) {
      name.value = item.name;
      slug.value = item.slug;
      slugTouched.value = true;
      tagline.value = item.tagline;
      iconUrl.value = item.iconUrl;
      version.value = item.version;
      category.value = item.category;
      tagsText.value = item.tags.join(", ");
      platforms.value = item.platforms.map((p) => ({ ...p }));
      screenshots.value = [...item.screenshots];
      features.value = item.features.map((f) => ({ ...f }));
      bodyMd.value = item.bodyMd;
      status.value = item.status;
      includeInFeed.value = item.includeInFeed;
      sortOrder.value = String(item.sortOrder);
    } else {
      name.value = "";
      slug.value = "";
      slugTouched.value = false;
      tagline.value = "";
      iconUrl.value = "";
      version.value = "";
      category.value = "";
      tagsText.value = "";
      platforms.value = [];
      screenshots.value = [];
      features.value = [];
      bodyMd.value = "";
      status.value = "draft";
      includeInFeed.value = true;
      sortOrder.value = "0";
    }
  },
  { immediate: true },
);

function handleNameInput(val: string | number): void {
  const next = String(val);
  name.value = next;
  if (!slugTouched.value) {
    slug.value = normalizeSlug(next);
  }
}

function handleSlugInput(val: string | number): void {
  slugTouched.value = true;
  slug.value = String(val).toLowerCase();
}

const dialogTitle = computed(() =>
  props.editing ? t("showcase.editProduct") : t("showcase.newProduct"),
);

const statusOptions = computed(() => [
  { value: "published", label: t("showcase.statusPublished") },
  { value: "draft", label: t("showcase.statusDraft") },
]);

const hasInvalidPlatforms = computed(() =>
  platforms.value.some((p) => !p.label.trim() || !isValidHttpUrl(p.url)),
);

const hasInvalidFeatures = computed(() => features.value.some((f) => !f.title.trim()));

const iconInvalid = computed(
  () => iconUrl.value.trim().length > 0 && !isValidImageUrl(iconUrl.value),
);

const canSubmit = computed(
  () =>
    name.value.trim().length > 0 &&
    isValidSlug(slug.value) &&
    !iconInvalid.value &&
    !hasInvalidPlatforms.value &&
    !hasInvalidFeatures.value,
);

function handleSubmit(): void {
  if (!canSubmit.value) return;
  const tags = tagsText.value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const parsedSort = Number.parseInt(sortOrder.value, 10);
  emit("submit", {
    slug: slug.value.trim(),
    name: name.value.trim(),
    tagline: tagline.value.trim(),
    iconUrl: iconUrl.value.trim(),
    version: version.value.trim(),
    category: category.value.trim(),
    tags,
    platforms: platforms.value.map((p) => ({
      os: p.os,
      label: p.label.trim(),
      url: p.url.trim(),
    })),
    screenshots: screenshots.value,
    features: features.value.map((f) => ({
      title: f.title.trim(),
      description: f.description.trim(),
    })),
    bodyMd: bodyMd.value,
    status: status.value,
    includeInFeed: includeInFeed.value,
    sortOrder: Number.isFinite(parsedSort) ? parsedSort : 0,
  });
}
</script>

<template>
  <RinDialog
    :open="props.open"
    :title="dialogTitle"
    @update:open="emit('update:open', $event)"
  >
    <form class="sc-editor-form" @submit.prevent="handleSubmit">
      <RinColumn :gap="3">
        <RinGrid :cols="2" :gap="2">
          <RinInput
            :model-value="name"
            :label="t('showcase.nameLabel')"
            :placeholder="t('showcase.namePlaceholder')"
            required
            @update:model-value="handleNameInput"
          />
          <RinInput
            :model-value="slug"
            :label="t('showcase.slugLabel')"
            :placeholder="t('showcase.slugPlaceholder')"
            :hint="t('showcase.slugHint')"
            required
            @update:model-value="handleSlugInput"
          />
        </RinGrid>

        <RinInput
          v-model="tagline"
          :label="t('showcase.taglineLabel')"
          :placeholder="t('showcase.taglinePlaceholder')"
        />

        <RinGrid :cols="3" :gap="2">
          <RinInput
            v-model="version"
            :label="t('showcase.versionLabel')"
            :placeholder="t('showcase.versionPlaceholder')"
          />
          <RinInput
            v-model="category"
            :label="t('showcase.categoryLabel')"
            :placeholder="t('showcase.categoryPlaceholder')"
          />
          <RinInput
            v-model="tagsText"
            :label="t('showcase.tagsLabel')"
            :placeholder="t('showcase.tagsPlaceholder')"
          />
        </RinGrid>

        <div class="sc-field">
          <span class="sc-label">{{ t("showcase.iconLabel") }}</span>
          <RinImageUpload
            v-model="iconUrl"
            :upload-fn="uploadAvatar"
            :labels="avatarLabels"
            :placeholder="t('showcase.iconPlaceholder')"
            shape="rounded"
            :aspect-ratio="1"
            :output-width="256"
            :disabled="props.saving"
          />
        </div>

        <PlatformListEditor v-model="platforms" :disabled="props.saving" />
        <ScreenshotListField v-model="screenshots" :disabled="props.saving" />
        <FeatureListEditor v-model="features" :disabled="props.saving" />

        <div class="sc-field">
          <label class="sc-label" for="sc-body-md">{{ t("showcase.bodyMdLabel") }}</label>
          <textarea
            id="sc-body-md"
            v-model="bodyMd"
            class="sc-md-textarea"
            rows="6"
            :placeholder="t('showcase.bodyMdPlaceholder')"
            :disabled="props.saving"
          />
        </div>

        <RinGrid :cols="2" :gap="2">
          <RinSelect
            :model-value="status"
            :label="t('showcase.statusLabel')"
            :options="statusOptions"
            @update:model-value="status = $event === 'published' ? 'published' : 'draft'"
          />
          <RinInput v-model="sortOrder" type="number" :label="t('showcase.sortOrderLabel')" />
        </RinGrid>

        <RinCheckbox v-model="includeInFeed" :label="t('showcase.includeInFeedLabel')" />

        <RinRow justify="end" :gap="2">
          <RinButton type="button" variant="secondary" @click="emit('update:open', false)">
            {{ t("showcase.cancel") }}
          </RinButton>
          <RinButton type="submit" variant="primary" :loading="props.saving" :disabled="!canSubmit">
            {{ props.saving ? t("showcase.saving") : t("showcase.save") }}
          </RinButton>
        </RinRow>
      </RinColumn>
    </form>
  </RinDialog>
</template>

<style scoped lang="less">
.sc-field { display: flex; flex-direction: column; gap: 0.375rem; }
.sc-label { font-size: 0.875rem; font-weight: 600; color: var(--rin-text); }
.sc-md-textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 0.625rem 0.75rem;
  border: 1px solid var(--rin-border);
  border-radius: var(--rin-radius-sm, 0.5rem);
  background: var(--rin-surface);
  color: var(--rin-text);
  font: inherit;
  font-size: 0.875rem;
  line-height: 1.55;
  resize: vertical;
  min-height: 8rem;
}
.sc-md-textarea:focus { outline: none; border-color: var(--rin-accent, var(--rin-text)); }
</style>
