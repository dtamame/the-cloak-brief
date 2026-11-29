# CloakBrief: Zero-PII Hybrid AI Firewall

> **Hybrid AI privacy shield on Firebase AI Logic: redacts PII & secrets locally via Gemini Nano, synthesizes tabs, PDFs & images with Cloud Gemini, and rehydrates briefs in RAM.**
>
> - **Demo Video (YouTube):** https://youtu.be/7acr2vKQSu0
> - **Live Web Playground:** https://fb-ailogic26vrt-3276.web.app
> - **Chrome MV3 Extension (`.zip`):** https://fb-ailogic26vrt-3276.web.app/cloak-brief-mv3-extension.zip
> - **Public Repository:** https://github.com/dtamame/the-cloak-brief
> - **Open-Source License:** [Apache License 2.0](https://github.com/dtamame/the-cloak-brief/blob/main/LICENSE)

---

## The Problem: Why Enterprise AI Adoption Stalls

Every day, executives, incident commanders, and legal teams need to synthesize information scattered across **open Chrome tabs, local PDFs, and production incident screenshots**—DevOps crash logs containing live API keys and internal CIDRs, confidential M&A board threads, Master Services Agreements with IBAN wire details, and terminal crash alerts.

Pure-cloud AI assistants create an unacceptable compliance breach: **pasting raw documents into cloud LLM prompts leaks PII, credentials, and trade secrets**—violating NDAs, SOC 2, and zero-data-retention clauses. Conversely, pure on-device small models lack the long-context reasoning depth required to synthesize complex cross-document risk matrices.

**Hybrid AI Inference via Firebase AI Logic (`@firebase/ai`) is the only architectural cure.**

---

## The Solution: CloakBrief

**CloakBrief: Zero-PII Hybrid AI Firewall** is a Dual-Build privacy-first briefing engine (deployable as both a **Chrome Extension Manifest V3 SidePanel** and a **Split-Screen Firebase Hosting Web Playground**) where **100% of generative AI inference runs exclusively through the official Firebase AI Logic SDK (`firebase/ai` / `@firebase/ai`)**. Every secret is neutralized **on-device** before a single byte reaches the cloud, executive synthesis streams from Cloud Gemini (`gemini-3.5-flash-lite`), an immutable **SHA-256 Zero-PII Compliance Receipt** is written to Cloud Firestore, and the final executive brief is **rehydrated locally in volatile RAM**.

### Standout Features
- **4-Modality 100% Local Ingestion:** Open Chrome Tabs (up to 10 live tabs without mutating page DOMs), Custom Tabs, Local PDFs (`pdfjs-dist` with offline-bundled worker), and Incident Screenshots (`.png`/`.jpg`/`.webp` via `firebase/ai` multimodal `InlineDataPart`).
- **Proof-of-Privacy Toggle (Hero Feature):** Switch instantaneously between:
  1. **Rehydrated Executive Brief (Local View)** — rich streamed Markdown where every rehydrated entity is an interactive pill showing `transmitted to cloud as [PERSON_1]`.
  2. **Exact Sanitized Cloud Payload (Zero-PII Proof)** — the exact raw prompt + double-sanitized context (with SHA-256 hash) transmitted to Firebase AI Logic, proving **0 secrets left the browser**.
  3. **Source Sanitization Diff** — per-tab side-by-side comparison of Original Local Text vs. Double-Sanitized Text.
- **Bidirectional Protected Follow-Up Q&A:** Ask follow-up questions using real executive names, valuations, or credentials—CloakBrief automatically cloaks your prompt locally FIRST using `VaultAdapter` + Layer 1/Layer 2, displays the exact cloaked question sent to Gemini Cloud, streams the answer via `generateContentStream()`, and live-rehydrates placeholders on screen.
- **Interactive Entity X-Ray & Signed Export:** Click or hover any rehydrated pill to highlight its row in the Volatile Session Vault (44 deduplicated tokens across the 4-source Judge Demo) and inspect its originating source tabs. Export **Rehydrated Markdown**, **Sanitized Brief**, or a **Signed Audit Report (`.md`)** embedding the SHA-256 Firestore Compliance Receipt ID.
- **Zero-PII Cloud Firestore Compliance Receipts:** Automatically computes a Web Crypto `SHA-256` hash of the outbound sanitized cloud payload and records cryptographic audit metadata (strictly enforced by `firestore.rules` to reject raw PII) under `users/{uid}/complianceReceipts` with live `onSnapshot` history.
- **1-Click Chrome MV3 Extension `.zip`:** Judges on the hosted Web Playground can download [`cloak-brief-mv3-extension.zip`](https://fb-ailogic26vrt-3276.web.app/cloak-brief-mv3-extension.zip) directly from the header popover and load it unpacked into Chrome in seconds.

---

## Hybrid Architecture

```mermaid
flowchart LR
    A["4-Modality Local Ingestion:\nOpen Chrome Tabs + Custom Tabs\n+ Local PDFs (pdfjs-dist)\n+ Incident Screenshots (InlineDataPart)"] --> B["Layer 1: Deterministic Local Firewall\nRegex + Shannon Entropy (<15ms)"]
    B --> C["Layer 2: Semantic NER via @firebase/ai\nGemini Nano On-Device + Structured Schema\nONLY_ON_DEVICE / PREFER_ON_DEVICE"]
    B -.-> V[("Volatile RAM-Only Vault\n44 Tokens in 4-Source Demo\nchrome.storage.session / sessionStorage")]
    C -.-> V
    C -->|"Zero-PII Placeholders Only\n[PERSON_1], [API_KEY_1], [ORG_1]"| D["Layer 3: Cloud Executive Synthesis\n@firebase/ai · gemini-3.5-flash-lite\ngenerateContentStream() · PREFER_IN_CLOUD"]
    D -->|"Streamed Sanitized Brief + Q&A"| E["Real-Time Local Rehydration + Entity X-Ray\n+ Source Diff + Signed .md + 1-Click Purge"]
    V -.-> E
    Q["User Follow-Up Question\n(Real Names / Keys)"] -->|"Bidirectional Local Cloaking"| V
    V -->|"Cloaked Follow-Up Prompt"| D
    D -->|"SHA-256 Hash + Metadata Only"| F[("Cloud Firestore (onSnapshot)\nZero-PII Compliance Receipts\nusers/{uid}/complianceReceipts")]
```

### Text Architecture Fallback
```text
[Open Chrome Tabs + Local PDFs (pdfjs-dist) + Incident Screenshots]   [User Follow-Up Question]
        │                                                                      │
        ▼                                                                      ▼ (Bidirectional Local Cloaking)
[Layer 1: Deterministic Regex + Shannon Entropy (<15ms)] ────┐
        │                                                    ├──▶ [Volatile RAM-Only Vault]
        ▼                                                    │    (44 tokens in 4-source demo;
[Layer 2: Semantic NER via @firebase/ai + Schema]        ────┘     chrome.storage.session / sessionStorage)
  • privacy_mode="strict"   -> InferenceMode.ONLY_ON_DEVICE (zero-egress local)
  • privacy_mode="balanced" -> InferenceMode.PREFER_ON_DEVICE (Gemini Nano -> seamless Cloud Fallback)
        │
        ▼ (Zero-PII Double-Sanitized Payload + Web Crypto SHA-256 Digest)
[Layer 3: Cloud Gemini Synthesis via @firebase/ai generateContentStream()]
  • gemini-3.5-flash-lite (InferenceMode.PREFER_IN_CLOUD)
        ├──▶ [Cloud Firestore: Immutable Zero-PII Compliance Receipt (onSnapshot)]
        ▼
[Real-Time Local Rehydration + Entity X-Ray + Source Diff + Bidirectional Q&A + Vault Purge]
```

---

## Full Firebase Stack Integration

**100% of generative AI inference in CloakBrief uses the official Firebase AI Logic SDK (`firebase/ai` / `@firebase/ai`)** — zero legacy `firebase/vertexai`, zero raw `window.ai`, and zero third-party LLM providers:

- **Firebase AI Logic (`firebase/ai`):** Uses `getAI(app, { backend: new GoogleAIBackend() })`, `getGenerativeModel()`, `InferenceMode.PREFER_ON_DEVICE` / `ONLY_ON_DEVICE` / `PREFER_IN_CLOUD`, `InferenceSource`, structured `Schema` (`Schema.array`, `Schema.object`, `Schema.enumString`), `generateContentStream()` with true TTFT telemetry, and multimodal `InlineDataPart`.
- **Firebase App Check (`firebase/app-check`):** Production Firebase Hosting (`*.web.app` / `*.firebaseapp.com`) enforces `ReCaptchaEnterpriseProvider` with zero debug tokens baked into `dist-web/`. Inside Chrome Extension MV3 (`chrome-extension://`), CloakBrief uses a CSP-safe `CustomProvider` calling `:exchangeDebugToken` directly (persisted in `chrome.storage.local`) with zero external script injection.
- **Firebase Remote Config (`firebase/remote-config`):** Dynamically controls enterprise privacy posture:
  - `privacy_mode`: `"balanced"` (`PREFER_ON_DEVICE`) or `"strict"` (`ONLY_ON_DEVICE`)
  - `max_local_chars`: `3500`
  - `cloud_synthesis_model`: `"gemini-3.5-flash-lite"` (matches `@firebase/ai` `DEFAULT_HYBRID_IN_CLOUD_MODEL` with automatic 404 fallback)
- **Firebase Anonymous Auth (`firebase/auth`):** Ephemeral session identity via `signInAnonymously(auth)` without collecting user PII.
- **Cloud Firestore (`firebase/firestore` + `firestore.rules`):** Immutable, user-scoped Zero-PII Compliance Receipts (`users/{uid}/complianceReceipts`) streamed via `onSnapshot` with security rules rejecting raw PII or oversized strings.
- **Firebase Hosting (`firebase.json`):** Hosts the Split-Screen Web Playground and 1-click downloadable Chrome MV3 `.zip` at https://fb-ailogic26vrt-3276.web.app.

---

## 60-Second Judge Quickstart

### Option A: Live Hosted Split-Screen Web Playground (Instant — 10 Seconds)
1. Visit **https://fb-ailogic26vrt-3276.web.app** (or watch the demo video at **https://youtu.be/7acr2vKQSu0**).
2. On the **left 52%**, inspect all **4 interconnected Project Chimera M&A & Production Security Audit** sources (`01-devops-incident-report.md`, `02-ma-executive-email-thread.html`, `03-vanguard-master-sla.pdf`, and `04-production-incident-screenshot.png`), or add a **+ New Custom Tab** / drop any local **PDF or Screenshot (`.png`/`.jpg`/`.webp`)**.
3. On the **right 48%**, click **"1-Click Judge Demo: Run Full Audit"**.
4. Watch Layer 1 (`<15ms` Regex/Entropy) -> Layer 2 (Structured Semantic NER populating 44 deduplicated RAM-only Vault tokens) -> Layer 3 (Live Streamed Synthesis), then hover/click any highlighted pill for **Entity X-Ray** and toggle **Exact Sanitized Cloud Payload (Zero-PII Proof)** or **Source Sanitization Diff**.
5. Test **Bidirectional Protected Follow-Up Q&A** by clicking a suggested prompt and watching your question cloak locally (`Elena Rostova` -> `[PERSON_3]`) before streaming back rehydrated.
6. Expand **Zero-PII Firestore Audit Trail** to verify the SHA-256 Compliance Receipt, or click **Install Chrome MV3 Extension (.zip)** in the header.

### Option B: Load Chrome Extension MV3 (`dist-ext/`) with Gemini Nano
1. Download [`cloak-brief-mv3-extension.zip`](https://fb-ailogic26vrt-3276.web.app/cloak-brief-mv3-extension.zip) from the Web Playground header (or run `npm run build` locally and use `dist-ext/`).
2. Open Chrome -> `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the unzipped folder (`dist-ext/`).
3. Click the **CloakBrief** shield icon to open the native SidePanel on up to 10 live browser tabs.
4. *(Enable Hardware Gemini Nano in Chrome)* Navigate to `chrome://flags`:
   - **Chrome 158+ (Recommended):**
     - `chrome://flags/#prompt-api` -> **Enabled**
     - `chrome://flags/#prompt-api-multimodal-input` -> **Enabled**
   - **Legacy Chrome 138–155 (Backwards Compatibility):**
     - `chrome://flags/#prompt-api-for-gemini-nano` -> **Enabled**
     - `chrome://flags/#optimization-guide-on-device-model` -> **Enabled BypassPerfRequirement**
   - Restart Chrome, verify status at `chrome://on-device-internals`, or click **"Warm Up Nano 4"** / **"Re-check Nano 4"** in the CloakBrief header anytime without a page reload.

### Hybrid Auto-Routing & Built-In Model Sync Resilience
**100% of generative AI inference in CloakBrief runs exclusively through the official Firebase AI Logic SDK (`@firebase/ai`).** While Chrome's Optimization Guide syncs Gemini Nano weights in the background, CloakBrief automatically routes without ever blocking:
1. **`ON_DEVICE · GEMINI NANO 4` (Primary via `firebase/ai`):** Executes locally on-device with 0 bytes of network egress whenever Chrome's Built-in `LanguageModel` is `available`.
2. **`CLOUD_FALLBACK · GEMINI` (`balanced: PREFER_ON_DEVICE`):** When Nano weights are still syncing or unavailable, Layer 1 scrubs keys, JWTs, CIDRs, IBANs, and PII locally (`<15ms`) while `firebase/ai` seamlessly routes Layer 2 & Layer 3 to Gemini Cloud (`gemini-3.5-flash-lite`).
3. **`LOCAL_HEURISTIC_SHIELD` (`strict: ONLY_ON_DEVICE` / Offline / `Local Shield`):** Deterministic Regex/Entropy + local semantic NER + local synthesis run **100% inside the browser/extension with 0 bytes of cloud egress**.
- **On-Demand Status Check:** Click **Re-check Nano 4** in the header anytime to re-poll `LanguageModel.availability()` without reloading the page.

---

## Local Setup & Dual-Build Commands

```bash
# 1. Install dependencies
npm install

# 2. Optional: configure live Firebase keys (works out-of-the-box in Demo Mode without this)
cp .env.example .env.local

# 3. Run full verified Dual-Build pipeline (typecheck -> test -> build:ext + .zip -> build:web)
npm run build

# 4. Individual commands
npm run dev         # Local dev server (Web Playground)
npm run test        # Vitest unit & integration tests
npm run test:e2e    # Playwright live headless Chromium E2E test
npm run typecheck   # Strict TypeScript check
npm run build:ext   # Compile MV3 extension -> dist-ext/ + public/cloak-brief-mv3-extension.zip
npm run build:web   # Compile Firebase Hosting Web Playground -> dist-web/
```

---

## License

Licensed under the [Apache License 2.0](https://github.com/dtamame/the-cloak-brief/blob/main/LICENSE).
