<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Staff password replacement uses the shared password-change page; initial accounts carry a user-metadata reminder, never a role claim, so credentials remain solely in Auth and roles in user_roles.
- Member creation/import allocate identifiers using the atomic next_membership_identifier database function; member-ids.ts maps permanent identifiers to existing Auth email paths, preserving legacy logins and uniqueness.
- Member creation and imports share CNI-first duplicate checks in member-duplicates.ts and database uniqueness safeguards, so conflicts are rejected before Auth creation and concurrent requests cannot create duplicate CNIs.
- PWA installation is shared through InstallAppProvider; only pwa.ts registers the generated app-shell worker, refusing dev, iframe and preview hosts. Cache static public assets only; NetworkFirst navigations never write responses and fall back to a public offline document, so authenticated SSR and API data remain uncached.
- Future push notifications must use opt-in Web Push subscriptions with VAPID and authenticated server authorization; capability detection alone must never request permission or send notifications.
- President content uses a singleton with publication-filtered public reads and separate editor reads; database and media policies restrict edits to institutional editors so drafts remain editable but invisible publicly. New media stays private and receives signed URLs only when published or accessed by an editor.
- Public Cloud reads select a complete runtime configuration pair, falling back only to bundled publishable configuration for external deployments; never use privileged keys for public reads.
- Router dehydration restores the request-local Query cache before browser rendering to preserve SSR data and signed media URLs.
- Responsive member/user cards reuse desktop data and action handlers; dialogs use dynamic viewport bounds, and membership-card exports retain fixed ID-1 geometry.
- Mobile admin navigation uses a Radix Sheet and public navigation a disclosure; shared dialogs restore their opener without stealing focus from another dialog, preserving keyboard access and existing visuals.
- Shared branding and membership cards use the public asset URL from branding.ts when settings have no override or fail to load; keep the official logo in public/images so external deployments do not depend on Lovable's asset proxy. Installed-app icons derive from the same source.
- Manifest icons must point to bundled PNGs under public/icons, never asset-proxy paths; external hosts must serve the installation assets without a Lovable proxy.
- Mission counter definitions and interpolation live in mission-stats.ts; animate once on visibility while keeping final values accessible and respecting reduced motion.
- Bureau media shares the private president-media bucket; public signing is restricted to the current group photo or published bureau entries, editors can read drafts, and contact buttons follow each entry's authorization. New entries start unpublished to avoid exposing incomplete details.
- External (Cloudflare) deployments reach admin operations only through the /api/public/membres* bridge hosted on Lovable: callers authenticate with their own login token plus a server-side role check, CORS is restricted to the allowlist in api-auth.ts, and the service-role key never leaves Lovable hosting. The frontend picks the bridge when VITE_API_URL is set, otherwise same-origin server functions.
- Sign-in keeps native document scrolling and uses a route-scoped visualViewport hook with listener cleanup; mobile focus compacts branding and reveals controls without fixed positioning or disabling pinch zoom, so both keyboard-resizing Android and overlay-keyboard iOS remain usable.
- MembershipWorkspace shares member and manager dossier flows; membership.functions.ts verifies ownership/roles before privileged operations, and atomic database functions serialize administrative decisions and card issuance.
- Identity photo processing dynamically loads MediaPipe face detection and segmentation on-device; preserve source facial pixels, store originals privately, and use externalized WASM assets to stay below repository size limits.
- Official cards use immutable issuance snapshots and opaque tokens; public verification resolves live status while downloadable ID-1 fronts/backs remain historical documents.
- Full membership settings are manager-only; authenticated member dossier responses expose only photo dimensions with empty administrative fields, so privileged reads cannot bypass that boundary.
- Verify the existing external API's request/response, session and authorization contracts before replacing any Cloud-managed module; keep the current implementation active until a complete compatible flow is verified to avoid split authentication.
- Member creation/import never writes vehicle records; keep the fleet module independent to prevent accidental registration during enrollment.
- External API corrections stay in an isolated, non-imported reference folder with local D1/R2 tests; no production deployment or auth switchover occurs through this preparation.
- Public admission uses the existing Worker cookie session for its administrative screen, never Cloud Auth tokens; acceptance atomically claims a request, allocates its identifier and creates a member with the existing password/dossier rules so concurrent decisions cannot duplicate accounts. Keep payment confirmation independent and shared validation in admission-rules.ts; new D1 migrations require separate activation authorization.
- Quick 4-digit PIN (app-lock.ts/AppLock) is a device-local reopen lock layered over a real Auth session, stored salted-hashed per user; 5 failures clear it and sign out, so it never replaces Auth credentials.
