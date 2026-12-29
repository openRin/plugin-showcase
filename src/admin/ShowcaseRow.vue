<script setup lang="ts">
import { useAdminI18n } from "@openrin/admin-runtime";
import { RinBadge, RinButton, RinColumn, RinRow } from "@openrin/ui";
import { AppWindow, ExternalLink, Eye, EyeOff, Pencil, Trash2 } from "lucide-vue-next";
import { computed } from "vue";
import { isValidImageUrl, type ShowcaseProductDTO } from "../lib/types.ts";

const props = defineProps<{
  item: ShowcaseProductDTO;
  isHomeProduct: boolean;
  busy: boolean;
}>();

const emit = defineEmits<{
  toggleStatus: [item: ShowcaseProductDTO];
  edit: [item: ShowcaseProductDTO];
  delete: [item: ShowcaseProductDTO];
}>();

const { t } = useAdminI18n();

const safeIcon = computed(() =>
  props.item.iconUrl && isValidImageUrl(props.item.iconUrl) ? props.item.iconUrl : "",
);

const statusTone = computed<"success" | "muted">(() =>
  props.item.status === "published" ? "success" : "muted",
);

const statusLabel = computed(() =>
  props.item.status === "published" ? t("showcase.statusPublished") : t("showcase.statusDraft"),
);
</script>

<template>
  <article class="sc-row">
    <RinRow align="center" justify="between" :gap="3" wrap class="sc-row-head">
      <RinRow align="center" :gap="3" class="sc-row-main">
        <div class="sc-row-icon">
          <img v-if="safeIcon" :src="safeIcon" :alt="props.item.name" class="sc-row-icon-img" />
          <AppWindow v-else :size="18" class="sc-row-icon-fallback" />
        </div>

        <RinColumn :gap="1" class="sc-row-info">
          <RinRow align="center" :gap="2" wrap>
            <span class="sc-row-title">{{ props.item.name }}</span>
            <span v-if="props.item.version" class="sc-row-version">{{ props.item.version }}</span>
            <RinBadge :tone="statusTone">{{ statusLabel }}</RinBadge>
            <RinBadge v-if="props.isHomeProduct" tone="accent">{{ t("showcase.homeBadge") }}</RinBadge>
          </RinRow>
          <div class="sc-row-meta">
            <span>/apps/{{ props.item.slug }}</span>
            <span aria-hidden="true">·</span>
            <span>{{ t("showcase.platformCount", { count: props.item.platforms.length }) }}</span>
            <span aria-hidden="true">·</span>
            <span>{{ props.item.includeInFeed ? t("showcase.inFeed") : t("showcase.notInFeed") }}</span>
            <span aria-hidden="true">·</span>
            <span>{{ t("showcase.sortOrderShort", { order: props.item.sortOrder }) }}</span>
          </div>
        </RinColumn>
      </RinRow>

      <RinRow :gap="1" align="center" class="sc-row-actions">
        <a
          v-if="props.item.status === 'published'"
          :href="`/apps/${encodeURIComponent(props.item.slug)}`"
          target="_blank"
          rel="noopener noreferrer"
          class="sc-icon-link"
          :title="t('showcase.view')"
          :aria-label="t('showcase.view')"
        >
          <ExternalLink :size="14" />
        </a>
        <RinButton
          variant="ghost"
          size="sm"
          :disabled="props.busy"
          :title="props.item.status === 'published' ? t('showcase.unpublish') : t('showcase.publish')"
          :aria-label="props.item.status === 'published' ? t('showcase.unpublish') : t('showcase.publish')"
          @click="emit('toggleStatus', props.item)"
        >
          <EyeOff v-if="props.item.status === 'published'" :size="14" />
          <Eye v-else :size="14" />
        </RinButton>
        <RinButton
          variant="ghost"
          size="sm"
          :title="t('showcase.edit')"
          :aria-label="t('showcase.edit')"
          @click="emit('edit', props.item)"
        >
          <Pencil :size="14" />
        </RinButton>
        <RinButton
          variant="ghost"
          size="sm"
          :disabled="props.busy"
          :title="t('showcase.delete')"
          :aria-label="t('showcase.delete')"
          @click="emit('delete', props.item)"
        >
          <Trash2 :size="14" />
        </RinButton>
      </RinRow>
    </RinRow>
  </article>
</template>

<style scoped lang="less">
.sc-row {
  padding: 0.9rem 1rem;
  border-bottom: 1px solid var(--rin-border);
  background: var(--rin-surface);

  &:last-child {
    border-bottom: 0;
  }
}

.sc-row-head,
.sc-row-main,
.sc-row-info {
  min-width: 0;
}

.sc-row-main {
  flex: 1 1 16rem;
}

.sc-row-info {
  flex: 1 1 auto;
}

.sc-row-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  flex-shrink: 0;
  overflow: hidden;
  border: 1px solid var(--rin-border);
  border-radius: 0.625rem;
  background: var(--rin-surface-subtle, var(--rin-surface-muted));
}

.sc-row-icon-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.sc-row-icon-fallback {
  color: var(--rin-text-muted);
}

.sc-row-title {
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--rin-text);
  overflow-wrap: anywhere;
}

.sc-row-version {
  padding: 0.0625rem 0.4rem;
  border: 1px solid var(--rin-border);
  border-radius: 999px;
  font-size: 0.75rem;
  color: var(--rin-text-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.sc-row-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.75rem;
  color: var(--rin-text-muted);
  font-variant-numeric: tabular-nums;
}

.sc-row-actions {
  flex-shrink: 0;
}

.sc-icon-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.75rem;
  height: 1.75rem;
  border-radius: var(--rin-radius-sm, 0.375rem);
  color: var(--rin-text-muted);
  text-decoration: none;

  &:hover {
    color: var(--rin-text);
    background: var(--rin-surface-hover, var(--rin-surface-muted));
  }

  &:focus-visible {
    outline: 2px solid var(--rin-accent, var(--rin-text));
    outline-offset: 2px;
  }
}
</style>
