# CloakBrief: Zero-PII Hybrid AI Firewall — #BuildHybridAI 2026 Submission Kit

---

## Part 1: Ready-to-Paste Devpost Copy

### Project Title
**CloakBrief: Zero-PII Hybrid AI Firewall**

### Tagline / Elevator Pitch
Hybrid AI privacy shield on Firebase AI Logic: redacts PII & secrets locally via Gemini Nano, synthesizes tabs, PDFs & images with Cloud Gemini, and rehydrates briefs in RAM.

### Verified Submission Links
- **Demo Video (YouTube):** https://youtu.be/7acr2vKQSu0
- **Live Web Playground:** https://fb-ailogic26vrt-3276.web.app
- **Chrome MV3 Extension (`.zip`):** https://fb-ailogic26vrt-3276.web.app/cloak-brief-mv3-extension.zip
- **Public GitHub Repository:** https://github.com/dtamame/the-cloak-brief
- **Open-Source License (Apache-2.0):** https://github.com/dtamame/the-cloak-brief/blob/main/LICENSE

---

### Inspiration
Enterprise teams lose hours every week manually synthesizing context spread across open Chrome tabs, local PDFs, and incident screenshots—DevOps postmortems with exposed API keys and internal CIDRs, M&A board email threads, customer Master Services Agreements with IBAN wire details, and Kubernetes crash alerts.

Pasting those documents into a cloud AI assistant is an instant compliance violation (NDAs, SOC 2, GDPR, zero-data-retention clauses). Conversely, running purely on a small on-device model sacrifices the cross-document reasoning depth needed for executive risk matrices. We built **CloakBrief: Zero-PII Hybrid AI Firewall** because **Hybrid AI Inference on Firebase AI Logic (`@firebase/ai`)**—on-device privacy sanitization paired with cloud synthesis—is the only architecture that resolves the Enterprise AI Privacy Paradox.

---

### What it does
CloakBrief acts as a **2-Layer Local Privacy Firewall + Cloud Reasoning Engine** running from a single codebase as both a **Chrome Extension Manifest V3 SidePanel** and a **Split-Screen Firebase Hosting Web Playground**, using **100% pure Firebase AI Logic (`@firebase/ai`)** for all generative AI inference:

1. **4-Modality 100% Local Ingestion:** Ingests up to 10 live Chrome tabs (without mutating page DOMs), custom tabs, locally dropped PDFs via an offline-bundled `pdfjs-dist` worker, and `.png`/`.jpg`/`.webp` production incident screenshots via `@firebase/ai` multimodal `InlineDataPart`.
2. **Layer 1 — Deterministic Local Firewall (`<15ms`):** Pure TypeScript regex + Shannon entropy scanner intercepts Stripe/Google/GitHub/AWS API keys, Bearer/JWT tokens, DB URIs, IPv4/IPv6 CIDRs, IBANs, credit cards, SSNs/EINs, emails, phones, and currency metrics locally before any model runs.
3. **Layer 2 — Semantic NER via `@firebase/ai` (`PREFER_ON_DEVICE` / `ONLY_ON_DEVICE`):** Uses `getGenerativeModel` with Gemini Nano on-device (seamlessly routing to hybrid cloud fallback when local weights are syncing, or 100% zero-egress local shield in `ONLY_ON_DEVICE`) and structured JSON `Schema` to extract contextual people, organizations, and codenames into a **Volatile RAM-Only Vault** (`chrome.storage.session` / `sessionStorage`)—deduplicating **44 tokens** across the 4-source Judge Demo (`Elena Rostova` -> `[PERSON_1]` across every source).
4. **Layer 3 — Zero-PII Cloud Synthesis & Streaming (`gemini-3.5-flash-lite`):** Streams a cross-document Executive Brief via `generateContentStream()` (`InferenceMode.PREFER_IN_CLOUD`) using ONLY double-sanitized placeholders, then live-rehydrates real values locally in RAM.
5. **Proof-of-Privacy Toggle, Entity X-Ray & Source Diff:** Switch instantaneously between the **Rehydrated Executive Brief**, the **Exact Sanitized Cloud Payload (SHA-256 Zero-PII Proof)**, and a per-tab side-by-side **Source Sanitization Diff**. Hover or click any rehydrated pill to X-Ray its Vault entry and originating source tab.
6. **Bidirectional Protected Follow-Up Q&A:** Follow-up questions containing real names or secrets are cloaked locally FIRST before streaming answers from Cloud Gemini and live-rehydrating on screen.
7. **Zero-PII Firestore Compliance Receipts:** Computes a Web Crypto `SHA-256` digest of the sanitized cloud payload and logs an immutable, zero-PII cryptographic receipt under `users/{uid}/complianceReceipts` (`onSnapshot`)—embedded in downloadable Signed Audit Reports (`.md`).

---

### How we built it
Built with **React 19, TypeScript (strict), Tailwind CSS v4, Vite Dual-Build, `pdfjs-dist`, Lucide React, Vitest, and Playwright**, integrated end-to-end across the Firebase platform:

- **Firebase AI Logic (`firebase/ai` / `@firebase/ai`):** 100% of generative AI inference runs exclusively through `getAI(app, { backend: new GoogleAIBackend() })`, `getGenerativeModel()`, `InferenceMode` (`PREFER_ON_DEVICE`, `ONLY_ON_DEVICE`, `PREFER_IN_CLOUD`), `InferenceSource` live telemetry, Chrome 158+ `onDeviceParams.createOptions` language attestation (`expectedInputs` & `expectedOutputs`), `initializeDeviceModel()` warmup, structured `Schema`, `generateContentStream()` with true TTFT measurement, and multimodal `InlineDataPart`.
- **Chrome 158+ Built-In AI Flags:** `chrome://flags/#prompt-api` → `Enabled` and `chrome://flags/#prompt-api-multimodal-input` → `Enabled` *(legacy Chrome 138–155: `#prompt-api-for-gemini-nano` & `#optimization-guide-on-device-model`)*.
- **Firebase App Check (`firebase/app-check`):** Production `*.web.app` deployments enforce `ReCaptchaEnterpriseProvider` with zero debug tokens baked into `dist-web/`; Chrome Extension MV3 (`chrome-extension://`) uses a CSP-safe `CustomProvider` calling `:exchangeDebugToken` (persisted in `chrome.storage.local`) with zero external script injection.
- **Firebase Remote Config (`firebase/remote-config`):** Governs `privacy_mode` (`strict` vs. `balanced`), `max_local_chars` (`3500`), and `cloud_synthesis_model` (`gemini-3.5-flash-lite` with automatic 404 fallback).
- **Firebase Anonymous Auth (`firebase/auth`):** Ephemeral session identity via `signInAnonymously()` so compliance receipts are user-scoped without storing user PII.
- **Cloud Firestore (`firebase/firestore` + `firestore.rules`):** Strict security rules whitelist only 12 cryptographic metadata fields (enforcing exact 64-char SHA-256 hashes and rejecting raw PII or edits/deletes), streamed live via `onSnapshot`.
- **Firebase Hosting (`firebase.json`):** Hosts the Split-Screen Web Playground plus the 1-click downloadable MV3 extension `.zip` (`~910 KB`) packaged automatically during `npm run build`.

---

### Challenges we ran into
- **Chrome MV3 CSP vs. App Check & Local PDF Decoding:** Inside `chrome-extension://`, both `ReCaptchaEnterpriseProvider` (external `recaptcha/enterprise.js`) and CDN-hosted `pdfjs-dist` workers violate MV3 CSP. We solved both cleanly by bundling `pdfjs-dist/legacy/build/pdf.worker.min.mjs?url` locally with `"script-src 'self' 'wasm-unsafe-eval'; object-src 'self'"`, and implementing a CSP-safe `CustomProvider` exchanging registered App Check debug tokens directly via `:exchangeDebugToken` with active IndexedDB store clearing (`firebase-app-check-store`).
- **React 19 `<StrictMode>` + App Check Token Race:** Live Playwright headless Chromium testing exposed a concurrent double-mount race that deleted the Firebase app mid-token exchange. Deduplicating `initializeFirebaseServices()` with an in-flight singleton promise and initializing `initializeAppCheck()` strictly before `getAI()` resolved the issue cleanly.
- **Preventing Header Leakage & Hallucinated Placeholders:** Automated `verifyZeroPii()` and empty-vault tests caught edge cases where document titles leaked codenames or LLMs echoed example `[ORG_1]` brackets when the Vault was empty. Vault-scrubbing titles, passing exact valid placeholder lists, and adding `stripHallucinatedPlaceholders()` guaranteed 0 raw leaks and 0 broken brackets.

---

### What's next
- **Enterprise Policy Sync:** Pushing org-wide custom regex rules (internal ticket IDs, custom secret prefixes) via Firebase Remote Config JSON templates.
- **SIEM & Compliance Export Connectors:** Streaming SHA-256 Zero-PII Firestore Compliance Receipts directly into enterprise SIEM pipelines.
- **Chrome Web Store Release:** Publishing the signed MV3 SidePanel extension for one-click enterprise deployment.

---

## Part 2: 2:40 Demo Video Script & OBS Shot List (Recorded: https://youtu.be/7acr2vKQSu0)

**Recording Settings:** 1920x1080 @ 30fps, clean dark browser window at `https://fb-ailogic26vrt-3276.web.app` (plus Chrome MV3 SidePanel window for the final 25s).

| Time | Duration | Visual / OBS Shot | Narration Script | Judging Criterion Hit |
| :--- | :---: | :--- | :--- | :--- |
| **0:00 – 0:20** | 20s | **Shot 1 (Web Playground Overview):** Show left 52% simulated browser clicking through the 4 Project Chimera sources (DevOps log, M&A email, SLA PDF, and K8s Crash Screenshot PNG). | *"Executives and engineers juggle confidential tabs, local PDFs, and incident screenshots—API keys, M&A valuations, IBANs. Pasting them into cloud AI leaks secrets; local-only models lack cross-document depth. Meet **CloakBrief**: a Zero-PII Hybrid AI Firewall built exclusively on Firebase AI Logic."* | Problem Clarity & Hybrid Motivation |
| **0:20 – 0:45** | 25s | **Shot 2 (1-Click Full Audit):** Point to Top Bar (`Firebase AI Live`, `balanced: PREFER_ON_DEVICE`), then click **"1-Click Judge Demo: Run Full Audit"**. Watch Layer 1 (`<15ms`), Layer 2 (`@firebase/ai` + Schema, 44 Vault tokens), and Layer 3 (`gemini-3.5-flash-lite`) stream the Executive Brief. | *"With one click, Layer 1 strips keys, JWTs, CIDRs, and IBANs locally in milliseconds. Layer 2 uses `@firebase/ai` structured `Schema` with `PREFER_ON_DEVICE` to catch people, orgs, and codenames into a RAM-only Volatile Vault—deduplicating 44 tokens across all 4 sources—before Layer 3 streams the executive brief via `generateContentStream`."* | Firebase AI Logic Depth & Technical Craft |
| **0:45 – 1:15** | 30s | **Shot 3 (Hero Feature — Proof-of-Privacy & Entity X-Ray):** Hover/click `Elena Rostova` pill in the Rehydrated Brief to trigger tooltip + Entity X-Ray bar + Vault highlight. Toggle to **"Exact Sanitized Cloud Payload (Zero-PII Proof)"** and **"Source Sanitization Diff"**. | *"Here is our Proof-of-Privacy guarantee. In Local View, every rehydrated entity is an interactive pill—click it to X-Ray its placeholder and originating tab in the Vault. Flip to Exact Sanitized Cloud Payload: zero names, zero API keys, zero IBANs ever left the browser. And Source Diff proves every tab was double-sanitized side-by-side."* | Privacy Architecture & UX Polish |
| **1:15 – 1:45** | 30s | **Shot 4 (Bidirectional Protected Follow-Up Q&A):** Click the suggested judge prompt (*"What financial exposure does Elena Rostova flag if Vanguard Cloud Corp misses the 99.95% SLA?"*). Zoom on the emerald `Cloaked to Cloud:` badge while the answer streams and rehydrates live. | *"Protection is bidirectional. When I ask a follow-up using real names, CloakBrief cloaks my question locally first—look at the live badge showing placeholders sent to Cloud Gemini—and live-rehydrates the streamed answer back in RAM."* | Innovation & Live Hybrid UX |
| **1:45 – 2:10** | 25s | **Shot 5 (Firebase Ecosystem & Offline Resilience):** Expand **Zero-PII Firestore Audit Trail** showing the live SHA-256 receipt; point to Telemetry (`Auth: Anon`, `App Check: Enforced`, `Remote Config: Synced`, TTFT ms). Toggle **Simulate Offline Mode** + **strict: ONLY_ON_DEVICE** and click **Purge Volatile Vault**. | *"Every audit logs an immutable SHA-256 Zero-PII Compliance Receipt to Cloud Firestore—with Security Rules rejecting any raw text—backed by Anonymous Auth, reCAPTCHA Enterprise App Check, and Remote Config. Toggle Offline Mode or Strict `ONLY_ON_DEVICE` for zero-egress resilience, or purge the volatile vault in one click to wipe RAM instantly."* | Full Firebase Ecosystem & Production Readiness |
| **2:10 – 2:40** | 30s | **Shot 6 (Dual-Build MV3 Extension & Close):** Click **"Install Chrome MV3 Extension (.zip)"** popover in the Web Playground header, then switch briefly to the unpacked Chrome SidePanel (`dist-ext/`) + show **Download Signed Audit Report (.md)**. | *"From a single codebase, CloakBrief ships as both this live Firebase Hosting playground and a 1-click downloadable Chrome MV3 SidePanel extension with offline `pdfjs-dist` extraction, CSP-safe App Check, and SHA-256 signed reports. Try CloakBrief live today—zero secrets leaked, full Gemini intelligence."* | Dual-Build Completeness & Judge Call-to-Action |
