import { type InferOutput, v } from "@openrin/contracts";
import {
  isValidHttpUrl,
  isValidImageUrl,
  isValidRequiredImageUrl,
  isValidSlug,
  MAX_BODY_MD_LENGTH,
  MAX_CATEGORY_LENGTH,
  MAX_FEATURE_DESC_LENGTH,
  MAX_FEATURE_TITLE_LENGTH,
  MAX_FEATURES,
  MAX_FEED_DESC_LENGTH,
  MAX_FEED_TITLE_LENGTH,
  MAX_NAME_LENGTH,
  MAX_PLATFORM_LABEL_LENGTH,
  MAX_PLATFORMS,
  MAX_SCREENSHOTS,
  MAX_SLUG_LENGTH,
  MAX_TAG_LENGTH,
  MAX_TAGLINE_LENGTH,
  MAX_TAGS,
  MAX_URL_LENGTH,
  MAX_VERSION_LENGTH,
  PRODUCT_PLATFORM_OS_LIST,
} from "./types.ts";

export const ShowcaseStatusSchema = v.picklist(["published", "draft"]);
export const ShowcaseHomeModeSchema = v.picklist(["off", "product", "gallery"]);
export const ProductPlatformOsSchema = v.picklist(PRODUCT_PLATFORM_OS_LIST);

export const ProductPlatformLinkSchema = v.object({
  os: ProductPlatformOsSchema,
  label: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(MAX_PLATFORM_LABEL_LENGTH)),
  url: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(8),
    v.maxLength(MAX_URL_LENGTH),
    v.check(isValidHttpUrl, "Platform URL must be a valid http:// or https:// URL"),
  ),
});

export const ShowcaseFeatureSchema = v.object({
  title: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(MAX_FEATURE_TITLE_LENGTH)),
  description: v.pipe(v.string(), v.trim(), v.maxLength(MAX_FEATURE_DESC_LENGTH)),
});

const ScreenshotUrlSchema = v.pipe(
  v.string(),
  v.trim(),
  v.minLength(1),
  v.maxLength(MAX_URL_LENGTH),
  v.check(isValidRequiredImageUrl, "Invalid screenshot URL"),
);

const IconUrlSchema = v.pipe(
  v.string(),
  v.trim(),
  v.maxLength(MAX_URL_LENGTH),
  v.check(isValidImageUrl, "Invalid icon URL"),
);

const SlugSchema = v.pipe(
  v.string(),
  v.trim(),
  v.minLength(1),
  v.maxLength(MAX_SLUG_LENGTH),
  v.check(isValidSlug, "Slug must contain only lowercase letters, numbers, and hyphens"),
);

const TagsSchema = v.optional(
  v.pipe(
    v.array(v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(MAX_TAG_LENGTH))),
    v.maxLength(MAX_TAGS),
  ),
);

export const CreateShowcaseProductSchema = v.object({
  slug: SlugSchema,
  name: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(MAX_NAME_LENGTH)),
  tagline: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(MAX_TAGLINE_LENGTH))),
  iconUrl: v.optional(IconUrlSchema),
  version: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(MAX_VERSION_LENGTH))),
  category: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(MAX_CATEGORY_LENGTH))),
  tags: TagsSchema,
  platforms: v.optional(v.pipe(v.array(ProductPlatformLinkSchema), v.maxLength(MAX_PLATFORMS))),
  screenshots: v.optional(v.pipe(v.array(ScreenshotUrlSchema), v.maxLength(MAX_SCREENSHOTS))),
  features: v.optional(v.pipe(v.array(ShowcaseFeatureSchema), v.maxLength(MAX_FEATURES))),
  bodyMd: v.optional(v.pipe(v.string(), v.maxLength(MAX_BODY_MD_LENGTH))),
  status: v.optional(ShowcaseStatusSchema),
  includeInFeed: v.optional(v.boolean()),
  sortOrder: v.optional(v.pipe(v.number(), v.integer(), v.minValue(-10000), v.maxValue(100000))),
});

export const UpdateShowcaseProductSchema = v.object({
  slug: v.optional(SlugSchema),
  name: v.optional(v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(MAX_NAME_LENGTH))),
  tagline: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(MAX_TAGLINE_LENGTH))),
  iconUrl: v.optional(IconUrlSchema),
  version: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(MAX_VERSION_LENGTH))),
  category: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(MAX_CATEGORY_LENGTH))),
  tags: TagsSchema,
  platforms: v.optional(v.pipe(v.array(ProductPlatformLinkSchema), v.maxLength(MAX_PLATFORMS))),
  screenshots: v.optional(v.pipe(v.array(ScreenshotUrlSchema), v.maxLength(MAX_SCREENSHOTS))),
  features: v.optional(v.pipe(v.array(ShowcaseFeatureSchema), v.maxLength(MAX_FEATURES))),
  bodyMd: v.optional(v.pipe(v.string(), v.maxLength(MAX_BODY_MD_LENGTH))),
  status: v.optional(ShowcaseStatusSchema),
  includeInFeed: v.optional(v.boolean()),
  sortOrder: v.optional(v.pipe(v.number(), v.integer(), v.minValue(-10000), v.maxValue(100000))),
});

export const UpdateShowcaseStatusSchema = v.object({
  status: ShowcaseStatusSchema,
});

export const UpdateShowcaseHomeSettingsSchema = v.object({
  mode: v.optional(ShowcaseHomeModeSchema),
  productSlug: v.optional(
    v.pipe(
      v.string(),
      v.trim(),
      v.maxLength(MAX_SLUG_LENGTH),
      v.check((val) => val === "" || isValidSlug(val), "Invalid product slug"),
    ),
  ),
  feedTitle: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(MAX_FEED_TITLE_LENGTH))),
  feedDescription: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(MAX_FEED_DESC_LENGTH))),
});

export type CreateShowcaseProductInput = InferOutput<typeof CreateShowcaseProductSchema>;
export type UpdateShowcaseProductInput = InferOutput<typeof UpdateShowcaseProductSchema>;
export type UpdateShowcaseStatusInput = InferOutput<typeof UpdateShowcaseStatusSchema>;
export type UpdateShowcaseHomeSettingsInput = InferOutput<typeof UpdateShowcaseHomeSettingsSchema>;
