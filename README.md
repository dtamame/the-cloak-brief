# CloakBrief — Hybrid Privacy Firewall for Multi-Tab & PDF Executive Briefings

> **#BuildHybridAI 2026 Hackathon Submission** · Powered exclusively by the official **Firebase AI Logic SDK (`firebase/ai`)**, **Gemini Nano 4** on-device inference, and **Gemini Cloud** synthesis.

---

## The Problem: Why Enterprise AI Adoption Stalls

Every day, executives, incident commanders, and legal teams need to synthesize information scattered across **10+ sensitive browser tabs and local PDFs**—DevOps incident logs containing live API keys and internal CIDRs, confidential M&A board threads, and Master Services Agreements with IBANs and penalty clauses.

Pure-cloud AI assistants create an unacceptable compliance breach: **pasting raw documents into cloud LLM prompts leaks PII, credentials, and trade secrets**—violating NDAs, SOC 2, and zero-data-retention clauses. Conversely, pure on-device small models lack the long-context reasoning depth required to synthesize complex cross-document risk matrices.

**Hybrid AI Inference is the only architectural cure.**

---

## The Solution: CloakBrief

**CloakBrief** is a Dual-Build privacy-first briefing engine (deployable as both a **Chrome Extension Manifest V3 SidePanel** and a **Split-Screen Firebase Hosting Web Playground**) that neutralizes every secret **on-device** before a single byte reaches the cloud, then **rehydrates** the final executive brief locally in volatile RAM.

### Hero Feature: Proof-of-Privacy Toggle
Judges and CISOs can switch instantaneously between:
1. **Rehydrated Executive Brief (Local View)** — rich rendered Markdown where every rehydrated entity is an interactive pill displaying a hover/focus tooltip (`transmitted to cloud as [PERSON_1]`).
2. **Exact Sanitized Cloud Payload (Zero-PII Proof)** — the exact raw prompt + double-sanitized context transmitted to Firebase AI Logic, proving **0 secrets left the browser**.

---

## Hybrid Architecture

```mermaid
flowchart LR
    A["Up to 10 Browser Tabs + Local PDFs (pdf.js)"] --> B["Layer 1: Deterministic Local Firewall\nRegex + Shannon Entropy (<5ms)"]
    B --> C["Layer 2: On-Device Semantic Redaction\nfirebase/ai · Gemini Nano 4\nONLY_ON_DEVICE / PREFER_ON_DEVICE"]
    B -.-> V[("Volatile Session Vault\nRAM-Only / sessionStorage\nchrome.storage.session")]
    C -.-> V
    C -->|"Zero-PII Placeholders Only\n[PERSON_1], [API_KEY_1], [ORG_1]"| D["Layer 3: Cloud Executive Synthesis\nfirebase/ai · Gemini Cloud\nPREFER_IN_CLOUD"]
    D -->|"Sanitized Executive Brief"| E["Local Rehydration Engine\nInteractive Tooltips + 1-Click Vault Purge"]
    V -.-> E
```

### Text Architecture Fallback
```text
[Tabs (up to 10) + Local PDFs (pdf.js)]
        │
        ▼
[Layer 1: Deterministic Local Regex + Shannon Entropy (<5ms)]  ──┐
        │                                                        ├──▶ [Volatile Session Vault]
        ▼                                                        │    (chrome.storage.session /
[Layer 2: Gemini Nano 4 Semantic Redaction via firebase/ai]   ──┘     RAM Map + sessionStorage)
  • privacy_mode="strict"   -> InferenceMode.ONLY_ON_DEVICE
  • privacy_mode="balanced" -> InferenceMode.PREFER_ON_DEVICE
        │
        ▼  (Zero-PII Double-Sanitized Context + Exact Cloud Payload Proof)
[Layer 3: Cloud Executive Synthesis via firebase/ai]
  • InferenceMode.PREFER_IN_CLOUD (graceful ONLY_ON_DEVICE / Offline fallback)
        │
        ▼
[Local Rehydration + Proof-of-Privacy Toggle + 1-Click Purge Volatile Vault]
```

---

## Firebase Ecosystem Integration

CloakBrief is built natively on the modern Firebase web ecosystem (zero legacy `firebase/vertexai` or raw `window.ai` usage):

- **Firebase AI Logic (`firebase/ai`)**: Uses `getAI(app, { backend: new GoogleAIBackend() })` and `getGenerativeModel(ai, { mode: InferenceMode.*, onDeviceParams, inCloudParams })` to orchestrate on-device Gemini Nano 4 redaction and cloud Gemini synthesis with live `response.inferenceSource` telemetry.
- **Firebase App Check (`firebase/app-check`)**: Supports `ReCaptchaEnterpriseProvider` / `ReCaptchaV3Provider` on Firebase Hosting web deployments, plus automatic `FIREBASE_APPCHECK_DEBUG_TOKEN` support for `localhost` and Chrome Extension MV3 development.
  - *Debug Token Setup*: Set `VITE_FIREBASE_APPCHECK_DEBUG_TOKEN=true` (or your registered UUID) in `.env.local` or the in-app **Config** modal, then register the printed token in Firebase Console -> App Check -> Apps -> Manage debug tokens.
- **Firebase Remote Config (`firebase/remote-config`)**: Dynamically governs enterprise privacy posture with safe local defaults:
  - `privacy_mode`: `"balanced"` (`PREFER_ON_DEVICE`) or `"strict"` (`ONLY_ON_DEVICE`)
  - `max_local_chars`: `3500` (smart chunking boundary for Gemini Nano 4)
  - `cloud_synthesis_model`: `"gemini-3.5-flash-lite"` (matches `@firebase/ai` `DEFAULT_HYBRID_IN_CLOUD_MODEL` with automatic 404 fallback)
- **Firebase Anonymous Auth (`firebase/auth`)**: Automatically authenticates ephemeral sessions via `signInAnonymously(auth)` without storing user PII.
- **Firebase Hosting (`firebase.json`)**: Serves `dist-web/` with SPA rewrites for the instant Split-Screen Web Playground.

---

## 60-Second Judge Quickstart

### Option A: Split-Screen Web Playground (Zero Setup — 10 Seconds)
1. Open the hosted **Web Playground** URL (or run `npm run dev` locally).
2. On the **left 52%**, explore the simulated Chrome browser preloaded with the 3 interconnected **Project Chimera M&A & Production Security Audit** documents (`01-devops-incident-report.md`, `02-ma-executive-email-thread.html`, `03-vanguard-master-sla.pdf`), or click **+ New Custom Tab** / **PDF Tab**.
3. On the **right 48%** (the exact CloakBrief Chrome SidePanel), click **"1-Click Judge Demo: Run Full Audit"**.
4. Inspect the **2-Layer Local Firewall & Volatile Session Vault** (click the eye icon to reveal masked secrets, notice cross-tab deduplication for `Elena Rostova` and `Vanguard Cloud Corp`).
5. Flip the **Proof-of-Privacy Toggle** between **Rehydrated Executive Brief (Local View)** (hover pills for tooltips) and **Exact Sanitized Cloud Payload (Zero-PII Proof)**.
6. Toggle **Simulate Offline Mode** or **strict: ONLY_ON_DEVICE** in the top bar, or click **Config** to paste live Firebase credentials into `sessionStorage`.

### Option B: Load Chrome Extension MV3 (`dist-ext/`) with Gemini Nano 4
1. Build the extension bundle:
   ```bash
   npm install
   npm run build:ext
   ```
2. Open Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** (top right), click **Load unpacked**, and select the `dist-ext/` folder.
4. Click the **CloakBrief** shield icon in the Chrome toolbar to open the native SidePanel on any set of open browser tabs.
5. *(Optional for hardware Gemini Nano 4)* Enable Chrome's Built-in AI flags in `chrome://flags`:
   - `#optimization-guide-on-device-model` -> **Enabled BypassPerfRequirement**
   - `#prompt-api-for-gemini-nano` -> **Enabled**
   - Restart Chrome and verify model availability in `chrome://on-device-internals`.

---

## Local Setup & Dual-Build Commands

```bash
# 1. Install dependencies
npm install

# 2. Optional: configure live Firebase project keys (app works out-of-the-box in Demo Mode without this)
cp .env.example .env.local

# 3. Start local dev server (Web Playground)
npm run dev

# 4. Run unit & integration test suite (Vitest)
npm run test

# 5. Strict TypeScript check
npm run typecheck

# 6. Dual-Build targets
npm run build:web   # -> dist-web/ (Firebase Hosting Web Playground)
npm run build:ext   # -> dist-ext/ (Chrome Extension MV3 + background.js + bundled PDF.js worker)
```

---

## License

Licensed under the [Apache License 2.0](./LICENSE).
