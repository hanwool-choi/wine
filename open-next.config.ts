import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// The only page is prerendered at build time and never revalidated, so it is served straight
// from Workers static assets. All data lives in D1 behind the API routes.
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
});
