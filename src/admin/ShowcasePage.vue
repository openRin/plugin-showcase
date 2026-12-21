<script setup lang="ts">
import { useTopbarPublicLink } from "@openrin/admin-runtime";
import { AdminListState, AdminPagination } from "@openrin/admin-ui";
import { RinButton, RinColumn, RinInput, RinRow, RinSelect } from "@openrin/ui";
import { Copy, Plus, Settings2 } from "lucide-vue-next";
import { computed, defineAsyncComponent } from "vue";
import ShowcaseRow from "./ShowcaseRow.vue";
import { useShowcaseAdmin } from "./use-showcase.ts";

const ShowcaseEditorDialog = defineAsyncComponent(() => import("./ShowcaseEditorDialog.vue"));
const ShowcaseSettingsDialog = defineAsyncComponent(() => import("./ShowcaseSettingsDialog.vue"));

const {
  t,
  items,
  total,
  page,
  pageSize,
  query,
  statusFilter,
  loading,
  hasLoaded,
  saving,
  savingSettings,
  busyIds,
  settings,
  publishedChoices,
  dialogOpen,
  editingItem,
  settingsOpen,
  handleSearch,
  handleStatusChange,
  goToPage,
  openCreate,
  openEdit,
  openSettings,
  saveItem,
  toggleStatus,
  removeItem,
  saveSettings,
  copyFeedUrl,
} = useShowcaseAdmin();

const statusOptions = computed(() => [
  { value: "", label: t("showcase.statusAll") },
  { value: "published", label: t("showcase.statusPublished") },
  { value: "draft", label: t("showcase.statusDraft") },
]);

useTopbarPublicLink(() => ({
  href: "/apps",
  label: t("showcase.visitPage"),
  title: t("showcase.visitPage"),
  icon: "external-link",
}));
</script>

<template>
  <RinColumn :gap="4">
    <RinRow :gap="3" align="center" justify="between" wrap>
      <RinRow :gap="2" align="center" wrap class="sc-filters">
        <form class="sc-search-form" @submit.prevent="handleSearch">
          <RinInput
            v-model="query"
            type="search"
            :placeholder="t('showcase.searchPlaceholder')"
            :aria-label="t('showcase.searchPlaceholder')"
            @update:model-value="handleSearch"
          />
        </form>
        <div class="sc-status-select">
          <RinSelect
            :model-value="statusFilter"
            :options="statusOptions"
            @update:model-value="handleStatusChange"
          />
        </div>
      </RinRow>

      <RinRow :gap="2" align="center" wrap class="sc-toolbar-actions">
        <RinButton variant="secondary" size="sm" @click="copyFeedUrl">
          <Copy :size="14" />
          <span>{{ t("showcase.copyFeed") }}</span>
        </RinButton>
        <RinButton variant="secondary" size="sm" @click="openSettings">
          <Settings2 :size="14" />
          <span>{{ t("showcase.settings") }}</span>
        </RinButton>
        <RinButton variant="primary" size="sm" @click="openCreate">
          <Plus :size="14" />
          <span>{{ t("showcase.newProduct") }}</span>
        </RinButton>
      </RinRow>
    </RinRow>

    <AdminListState
      :loading="loading"
      :has-loaded="hasLoaded"
      :empty="items.length === 0"
      :loading-text="t('showcase.loading')"
      :empty-title="t('showcase.emptyTitle')"
      :empty-description="t('showcase.emptyDesc')"
      layout="list-card"
    >
      <ShowcaseRow
        v-for="item in items"
        :key="item.id"
        :item="item"
        :is-home-product="settings.mode === 'product' && settings.productSlug === item.slug"
        :busy="busyIds.has(item.id)"
        @toggle-status="toggleStatus"
        @edit="openEdit"
        @delete="removeItem"
      />
    </AdminListState>

    <AdminPagination
      :page="page"
      :page-size="pageSize"
      :total="total"
      :loading="loading"
      @change="goToPage"
    />

    <ShowcaseEditorDialog
      v-if="dialogOpen"
      v-model:open="dialogOpen"
      :editing="editingItem"
      :saving="saving"
      @submit="saveItem"
    />

    <ShowcaseSettingsDialog
      v-if="settingsOpen"
      v-model:open="settingsOpen"
      :settings="settings"
      :products="publishedChoices"
      :saving="savingSettings"
      @submit="saveSettings"
    />
  </RinColumn>
</template>

<style scoped lang="less">
.sc-filters {
  flex: 1 1 16rem;
  min-width: 0;
}

.sc-search-form {
  flex: 1 1 12rem;
  max-width: 18rem;
  min-width: 0;
}

.sc-status-select {
  width: 9rem;
  flex-shrink: 0;
}

.sc-toolbar-actions {
  flex-shrink: 0;
}
</style>
