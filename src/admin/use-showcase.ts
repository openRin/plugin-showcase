import { useAdminI18n } from "@openrin/admin-runtime";
import { toast } from "@openrin/ui";
import { onMounted, ref } from "vue";
import type { UpdateShowcaseHomeSettingsInput } from "../lib/schemas.ts";
import {
  ADMIN_PAGE_SIZE,
  DEFAULT_SHOWCASE_HOME_SETTINGS,
  type ShowcaseHomeSettings,
  type ShowcaseProductDTO,
  type ShowcaseStatus,
} from "../lib/types.ts";
import { type ShowcaseProductPayload, showcaseApi } from "./api.ts";

export function useShowcaseAdmin() {
  const { t } = useAdminI18n();

  const items = ref<ShowcaseProductDTO[]>([]);
  const total = ref(0);
  const page = ref(1);
  const pageSize = ref(ADMIN_PAGE_SIZE);
  const query = ref("");
  const statusFilter = ref<ShowcaseStatus | "">("");
  const loading = ref(false);
  const hasLoaded = ref(false);
  const saving = ref(false);
  const savingSettings = ref(false);
  const busyIds = ref(new Set<number>());

  const settings = ref<ShowcaseHomeSettings>({ ...DEFAULT_SHOWCASE_HOME_SETTINGS });
  const publishedChoices = ref<ShowcaseProductDTO[]>([]);

  const dialogOpen = ref(false);
  const editingItem = ref<ShowcaseProductDTO | null>(null);
  const settingsOpen = ref(false);

  let searchTimer: ReturnType<typeof setTimeout> | null = null;

  async function loadList(): Promise<void> {
    loading.value = true;
    try {
      const res = await showcaseApi.list({
        page: page.value,
        pageSize: pageSize.value,
        status: statusFilter.value,
        q: query.value,
      });
      items.value = res.items;
      total.value = res.total;
      hasLoaded.value = true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("showcase.loadFailed"));
    } finally {
      loading.value = false;
    }
  }

  async function loadSettings(): Promise<void> {
    try {
      const res = await showcaseApi.getSettings();
      settings.value = res.settings;
    } catch {
      // Keep default settings if fetch fails
    }
  }

  async function loadPublishedChoices(): Promise<void> {
    try {
      const res = await showcaseApi.list({ page: 1, pageSize: 50, status: "published" });
      publishedChoices.value = res.items;
    } catch {
      publishedChoices.value = items.value.filter((i) => i.status === "published");
    }
  }

  function handleSearch(): void {
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      page.value = 1;
      void loadList();
    }, 240);
  }

  function handleStatusChange(val: unknown): void {
    statusFilter.value = val === "published" || val === "draft" ? val : "";
    page.value = 1;
    void loadList();
  }

  function goToPage(nextPage: number): void {
    if (nextPage === page.value || nextPage < 1) return;
    page.value = nextPage;
    void loadList();
  }

  function openCreate(): void {
    editingItem.value = null;
    dialogOpen.value = true;
  }

  function openEdit(item: ShowcaseProductDTO): void {
    editingItem.value = item;
    dialogOpen.value = true;
  }

  async function openSettings(): Promise<void> {
    settingsOpen.value = true;
    await Promise.all([loadSettings(), loadPublishedChoices()]);
  }

  async function saveItem(payload: ShowcaseProductPayload): Promise<void> {
    saving.value = true;
    try {
      if (editingItem.value) {
        await showcaseApi.update(editingItem.value.id, payload);
        toast.success(t("showcase.updated"));
      } else {
        await showcaseApi.create(payload);
        toast.success(t("showcase.created"));
      }
      dialogOpen.value = false;
      await loadList();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("showcase.saveFailed"));
    } finally {
      saving.value = false;
    }
  }

  async function toggleStatus(item: ShowcaseProductDTO): Promise<void> {
    const next = new Set(busyIds.value);
    next.add(item.id);
    busyIds.value = next;
    try {
      const nextStatus: ShowcaseStatus = item.status === "published" ? "draft" : "published";
      await showcaseApi.updateStatus(item.id, nextStatus);
      toast.success(t("showcase.statusUpdated"));
      await loadList();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("showcase.saveFailed"));
    } finally {
      const done = new Set(busyIds.value);
      done.delete(item.id);
      busyIds.value = done;
    }
  }

  async function removeItem(item: ShowcaseProductDTO): Promise<void> {
    if (!globalThis.confirm(t("showcase.confirmDelete", { name: item.name }))) return;
    const next = new Set(busyIds.value);
    next.add(item.id);
    busyIds.value = next;
    try {
      await showcaseApi.remove(item.id);
      toast.success(t("showcase.deleted"));
      await loadList();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("showcase.saveFailed"));
    } finally {
      const done = new Set(busyIds.value);
      done.delete(item.id);
      busyIds.value = done;
    }
  }

  async function saveSettings(patch: UpdateShowcaseHomeSettingsInput): Promise<void> {
    savingSettings.value = true;
    try {
      const res = await showcaseApi.updateSettings(patch);
      settings.value = res.settings;
      settingsOpen.value = false;
      toast.success(t("showcase.settingsSaved"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("showcase.saveFailed"));
    } finally {
      savingSettings.value = false;
    }
  }

  async function copyFeedUrl(): Promise<void> {
    const feedUrl = `${globalThis.location.origin}/api/v1/showcase/feed.json`;
    try {
      await globalThis.navigator.clipboard.writeText(feedUrl);
      toast.success(t("showcase.feedCopied"));
    } catch {
      toast.error(t("showcase.feedCopyFailed"));
    }
  }

  onMounted(() => {
    void Promise.all([loadList(), loadSettings()]);
  });

  return {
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
  };
}
