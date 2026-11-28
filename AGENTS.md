# AGENTS.md — cloak-brief Engineering Guidelines

## Language Policy
- **100% English** across all UI text, code comments, variable names, sample documents, commit messages, and README/documentation.

## Firebase AI Logic SDK Policy
- Use the official `firebase/ai` SDK exclusively (`getAI`, `getGenerativeModel`, `GoogleAIBackend`, `InferenceMode`, `onDeviceParams`, `inCloudParams`).
- **NEVER** import legacy `firebase/vertexai` or access raw `window.ai` directly.
- All hybrid inference calls must compile strictly with TypeScript using the official types from `firebase/ai` (`@firebase/ai`) without `any` casts or type hacks.

## Dual-Build Architecture
This project compiles from a single Vite + React + TypeScript + Tailwind CSS codebase into two deployment targets:
- `npm run build:web` -> `dist-web/` (Firebase Hosting Web Playground)
- `npm run build:ext` -> `dist-ext/` (Chrome Extension Manifest V3 with `sidePanel`, `storage`, `activeTab`, `scripting`, and compiled `background.js`)

## Verification Commands
Always ensure the following pass with zero errors before finalizing changes:
- `npm run typecheck`
- `npm run test`
- `npm run build:web`
- `npm run build:ext`
