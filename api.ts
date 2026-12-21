/// <reference types="vite/client" />

// Keep the existing same-origin API for local Vite and combined installations.
// Only the dedicated production frontend uses the separate CheckFlow backend.
const base = (
  import.meta.env.VITE_API_BASE_URL ||
  (window.location.hostname === "app.metalworks.am"
    ? "https://checkflow.metalworks.am/api"
    : "/api")
).replace(/\/+$/, "");

export function apiUrl(path: string): string {
  return base + "/" + path.replace(/^\/+/, "");
}
