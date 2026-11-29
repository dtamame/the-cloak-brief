# CloakBrief — Hybrid Privacy Firewall for Multi-Tab, PDF & Multimodal Screenshot Briefings

> **#BuildHybridAI 2026 Hackathon Submission** · Powered exclusively by the official **Firebase AI Logic SDK (`firebase/ai`)**, **Gemini Nano 4** on-device inference (text + multimodal `inlineData`), **Gemini Cloud** streaming synthesis, **App Check**, **Remote Config**, **Anonymous Auth**, **Cloud Firestore**, and **Firebase Hosting**.
>
> **Live Split-Screen Web Playground:** https://fb-ailogic26vrt-3276.web.app

---

## The Problem: Why Enterprise AI Adoption Stalls

Every day, executives, incident commanders, and legal teams need to synthesize information scattered across **3 enterprise modalities**: **10+ live browser tabs**, **local PDFs**, and **production incident screenshots**—DevOps crash logs containing live API keys and internal CIDRs, confidential M&A board threads, Master Services Agreements with IBAN wire details, and terminal crash screenshots.

Pure-cloud AI assistants create an unacceptable compliance breach: **pasting raw documents into cloud LLM prompts leaks PII, credentials, and trade secrets**—violating NDAs, SOC 2, and zero-data-retention clauses. Conversely, pure on-device small models lack the long-context reasoning depth required to synthesize complex cross-document risk matrices.

**Hybrid AI Inference is the only architectural cure.**

---

## The Solution: CloakBrief

**CloakBrief** is a Dual-Build privacy-first briefing engine (deployable as both a **Chrome Extension Manifest V3 SidePanel** and a **Split-Screen Firebase Hosting Web Playground**) that neutralizes every secret **on-device** before a single byte reaches the cloud, streams executive reasoning from Gemini Cloud, writes an immutable **SHA-256 Zero-PII Compliance Receipt** to Cloud Firestore, and **rehydrates** the final executive brief locally in volatile RAM.

### Standout Features
- **Proof-of-Privacy Toggle (Hero Feature):** Switch instantaneously between:
  1. **Rehydrated Executive Brief (Local View)** — rich streamed Markdown where every rehydrated entity is an interactive pill showing `transmitted to cloud as [PERSON_1]`.
  2. **Exact Sanitized Cloud Payload (Zero-PII Proof)** — the exact raw prompt + double-sanitized context transmitted to Firebase AI Logic, proving **0 secrets left the browser**.
  3. **Source Sanitization Diff** — per-tab side-by-side comparison of Original Local Text vs. Double-Sanitized Text.
- **Bidirectional Protected Follow-Up Q&A:** Ask follow-up questions using real executive names, valuations, or credentials—CloakBrief automatically cloaks your prompt locally FIRST using `VaultAdapter` + Layer 1/Layer 2, displays the exact cloaked question sent to Gemini Cloud, streams the answer via `generateContentStream()`, and live-rehydrates placeholders on screen.
- **Interactive Entity X-Ray & Signed Export:** Click or hover any rehydrated pill to highlight its row in the Volatile Session Vault and inspect its originating source tabs. Export **Rehydrated Markdown**, **Sanitized Brief**, or a **Signed Audit Report (`.md`)** embedding the SHA-256 Firestore Compliance Receipt ID.
- **Zero-PII Cloud Firestore Compliance Receipts:** Automatically computes a Web Crypto `SHA-256` hash of the outbound sanitized cloud payload and records cryptographic audit metadata (strictly enforced by `firestore.rules` to reject any raw PII) under `users/{uid}/complianceReceipts`.
- **1-Click Chrome MV3 Extension `.zip`:** Judges on the hosted Web Playground can download `cloak-brief-mv3-extension.zip` directly from the header popover and load it unpacked into Chrome in seconds.

---

## Hybrid Architecture

```mermaid
flowchart LR
    A["3-Modality Local Ingestion:\nUp to 10 Web Tabs + Local PDFs (pdf.js)\n+ Multimodal Incident Screenshots (inlineData)"] --> B["Layer 1: Deterministic Local Firewall\nRegex + Shannon Entropy (<5ms)"]
    B --> C["Layer 2: On-Device Semantic Redaction\nfirebase/ai · Gemini Nano 4 + Schema\nONLY_ON_DEVICE / PREFER_ON_DEVICE"]
    B -.-> V[("Volatile Session Vault\nRAM-Only / sessionStorage\nchrome.storage.session")]
    C -.-> V
    C -->|"Zero-PII Placeholders Only\n[PERSON_1], [API_KEY_1], [ORG_1]"| D["Layer 3: Cloud Executive Synthesis\nfirebase/ai · generateContentStream()\nPREFER_IN_CLOUD"]
    D -->|"Streamed Sanitized Brief + Q&A"| E["Local Rehydration + Entity X-Ray\n+ Signed .md Export + 1-Click Purge"]
    V -.-> E
    Q["User Follow-Up Question\n(Real Names / Keys)"] -->|"Bidirectional Local Cloaking"| V
    V -->|"Cloaked Follow-Up Prompt"| D
    D -->|"SHA-256 Hash + Metadata Only"| F[("Cloud Firestore\nZero-PII Compliance Receipts\nusers/{uid}/complianceReceipts")]
```

### Text Architecture Fallback
```text
[Tabs (up to 10) + Local PDFs (pdf.js)]   [User Follow-Up Question]
        │                                          │
        ▼                                          ▼ (Bidirectional Local Cloaking)
[Layer 1: Deterministic Regex + Shannon Entropy (<5ms)] ──┐
        │                                                 ├──▶ [Volatile Session Vault]
        ▼                                                 │    (chrome.storage.session /
[Layer 2: Gemini Nano 4 + Schema via firebase/ai]      ──┘     RAM Map + sessionStorage)
  • privacy_mode="strict"   -> InferenceMode.ONLY_ON_DEVICE
  • privacy_mode="balanced" -> InferenceMode.PREFER_ON_DEVICE
        │
        ▼ (Zero-PII Double-Sanitized Payload + SHA-256 Hash)
[Layer 3: Gemini Cloud Streaming via firebase/ai generateContentStream()]
  • InferenceMode.PREFER_IN_CLOUD (graceful ONLY_ON_DEVICE / Offline fallback)
        ├──▶ [Cloud Firestore: Immutable Zero-PII Compliance Receipt (SHA-256 + Metadata)]
        ▼
[Live Rehydrated Brief + Entity X-Ray + Source Diff + Bidirectional Q&A + Vault Purge]
```

---

## Firebase Ecosystem Integration

CloakBrief is built exclusively on the official Firebase web SDK (zero legacy `firebase/vertexai` or raw `window.ai`):

- **Firebase AI Logic (`firebase/ai`)**: `getAI(app, { backend: new GoogleAIBackend() })`, `getGenerativeModel()`, `InferenceMode`, `InferenceSource`, structured `Schema` (`Schema.array`, `Schema.object`, `Schema.enumString`), and `generateContentStream()` with true TTFT telemetry.
- **Firebase App Check (`firebase/app-check`)**: Production Firebase Hosting (`*.web.app` / `*.firebaseapp.com`) runs `ReCaptchaEnterpriseProvider` with zero debug tokens baked into `dist-web/`. Local dev and `chrome-extension://` support `FIREBASE_APPCHECK_DEBUG_TOKEN`.
- **Firebase Remote Config (`firebase/remote-config`)**: Dynamically controls enterprise privacy policy:
  - `privacy_mode`: `"balanced"` (`PREFER_ON_DEVICE`) or `"strict"` (`ONLY_ON_DEVICE`)
  - `max_local_chars`: `3500`
  - `cloud_synthesis_model`: `"gemini-3.5-flash-lite"` (matches `@firebase/ai` `DEFAULT_HYBRID_IN_CLOUD_MODEL` with automatic 404 fallback)
- **Firebase Anonymous Auth (`firebase/auth`)**: Ephemeral session identity via `signInAnonymously(auth)` without collecting user PII.
- **Cloud Firestore (`firebase/firestore` + `firestore.rules`)**: Immutable, user-scoped Zero-PII Compliance Receipts (`users/{uid}/complianceReceipts`) with live `onSnapshot` audit trail and security rules that reject raw text or non-metadata keys.
- **Firebase Hosting (`firebase.json`)**: Hosts the Split-Screen Web Playground and 1-click downloadable MV3 extension archive at https://fb-ailogic26vrt-3276.web.app.

---

## 60-Second Judge Quickstart

### Option A: Live Hosted Split-Screen Web Playground (Instant — 10 Seconds)
1. Visit **https://fb-ailogic26vrt-3276.web.app**.
2. On the **left 52%**, inspect all **4 interconnected Project Chimera M&A & Production Security Audit** sources across 3 modalities (`01-devops-incident-report.md`, `02-ma-executive-email-thread.html`, `03-vanguard-master-sla.pdf`, and `04-production-incident-screenshot.png`), or add a **+ New Custom Tab** / drop any local **PDF or Screenshot (`.png`/`.jpg`/`.webp`)**.
3. On the **right 48%**, click **"1-Click Judge Demo: Run Full Audit"**.
4. Watch Layer 1 (<5ms Regex/Entropy) -> Layer 2 (Structured Semantic NER) -> Layer 3 (Live Streamed Synthesis), then hover/click any highlighted pill for **Entity X-Ray** and switch to **Exact Sanitized Cloud Payload (Zero-PII Proof)** or **Source Sanitization Diff**.
5. Test **Bidirectional Protected Follow-Up Q&A** by clicking a suggested prompt and watching your question cloak locally (`Elena Rostova` -> `[PERSON_3]`) before streaming back rehydrated.
6. Expand **Zero-PII Firestore Audit Trail** to verify the SHA-256 Compliance Receipt, or click **Install Chrome MV3 Extension (.zip)** in the header.

### Option B: Load Chrome Extension MV3 (`dist-ext/`) with Gemini Nano 4
1. Download `cloak-brief-mv3-extension.zip` from the Web Playground header (or run `npm run build` locally and use `dist-ext/`).
2. Open Chrome -> `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the unzipped folder (`dist-ext/`).
3. Click the **CloakBrief** shield icon to open the native SidePanel on up to 10 live browser tabs.
4. *(Enable Hardware Gemini Nano 4 in Chrome)* Navigate to `chrome://flags`:
   - **Chrome 158+ (Recommended):**
     - `chrome://flags/#prompt-api` -> **Enabled**
     - `chrome://flags/#prompt-api-multimodal-input` -> **Enabled**
   - **Legacy Chrome 138–155 (Backwards Compatibility):**
     - `chrome://flags/#prompt-api-for-gemini-nano` -> **Enabled**
     - `chrome://flags/#optimization-guide-on-device-model` -> **Enabled BypassPerfRequirement**
   - Restart Chrome, verify status at `chrome://on-device-internals`, or click **"Warm Up On-Device Nano 4"** / **"Check Nano"** in the CloakBrief header to trigger or re-check `LanguageModel.availability()` without a page reload.

### Built-In Model Fallback, Browser WebGPU Engine & Stalled Download Resilience
Chrome's Optimization Guide downloads ~2 GB of Gemini Nano 4 weights in the background and can occasionally remain at `downloading` (`0%`) or `unavailable` depending on hardware/disk constraints. CloakBrief provides a clear **4-Tier Local Engine Hierarchy** so you never get blocked:
1. **`ON_DEVICE · GEMINI NANO 4` (Primary via `firebase/ai`):** Used automatically whenever Chrome's Built-in `LanguageModel` is `available`.
2. **`ON_DEVICE · WEBGPU` (Opt-In Local Fallback via `@mlc-ai/web-llm`):** When Chrome Nano 4 is stalled at `0%` or `unavailable` and `navigator.gpu` is present, click **Load WebGPU AI** in the header to run a lightweight quantized local LLM (`SmolLM2-360M-Instruct-q4f16_1-MLC`, lazy-loaded and cached in the browser Cache API) directly on your GPU with **0 bytes sent to the cloud** for Layer 2 NER and `strict`/offline synthesis.
3. **`CLOUD_FALLBACK · GEMINI` (`balanced: PREFER_ON_DEVICE`):** If neither Nano 4 nor WebGPU is active, Layer 1 strips secrets locally (<5ms), while Layer 2/Layer 3 seamlessly execute via `firebase/ai` (`gemini-3.5-flash-lite`).
4. **`LOCAL_HEURISTIC_SHIELD` (`strict: ONLY_ON_DEVICE` / Offline / `Local Shield`):** Deterministic Regex/Entropy + local semantic NER + local synthesis run **100% in-browser with 0 bytes of cloud egress**.
- **Stall Detection & On-Demand Check:** Warmup detects a stalled `0%` download after 12 seconds (releasing the spinner) and exposes a **Check Nano** button to re-poll `LanguageModel.availability()` anytime without reloading.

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

Licensed under the [Apache License 2.0](./LICENSE).
