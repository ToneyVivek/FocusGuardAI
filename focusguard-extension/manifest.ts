import type { ManifestV3Export } from "@crxjs/vite-plugin";

const manifest: ManifestV3Export = {
  manifest_version: 3,
  name: "FocusGuard",
  version: "1.0.0",
  description: "FocusGuard Browser Extension",

  action: {
    default_popup: "index.html",
  },

  background: {
    service_worker: "src/background/background.ts",
    type: "module",
  },

  options_page: "options.html",

  permissions: ["storage", "tabs", "idle", "alarms", "notifications"],

  host_permissions: ["http://localhost:8000/*"],

  content_scripts: [
    {
      matches: ["<all_urls>"],
      js: ["src/content/mediaDetection.ts"],
      run_at: "document_idle",
    },
  ],

  externally_connectable: {
    matches: ["http://localhost:5173/*"],
  },

  icons: {
    "16": "favicon.svg",
    "48": "favicon.svg",
    "128": "favicon.svg",
  },
};

export default manifest;