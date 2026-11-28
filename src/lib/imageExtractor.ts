import {
  getGenerativeModel,
  InferenceMode,
  InferenceSource,
  type InlineDataPart,
  type OnDeviceParams,
} from 'firebase/ai';
import { getFirebaseAI, SDK_DEFAULT_CLOUD_MODEL } from './firebase';
import type { ExecutedEngine, PrivacyMode } from './types';

export const CHROME_158_MULTIMODAL_ON_DEVICE_PARAMS: OnDeviceParams = {
  createOptions: {
    expectedInputs: [
      { type: 'text', languages: ['en'] },
      { type: 'image' },
    ],
    expectedOutputs: [{ type: 'text', languages: ['en'] }],
  },
};

export interface ImageSourceData {
  mimeType: string;
  base64: string;
  previewUrl: string;
}

export interface MultimodalExtractOptions {
  imageData?: { mimeType: string; base64: string };
  imageUrl?: string;
  fallbackText: string;
  privacyMode: PrivacyMode;
  offlineSimulated: boolean;
  cloudModelName: string;
}

export interface MultimodalExtractResult {
  extractedText: string;
  executedEngine: ExecutedEngine;
  usedVisionModel: boolean;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Reads an uploaded/dropped image (.png, .jpg, .webp) into memory for local/hybrid OCR.
 */
export async function fileToImageSourceData(file: File): Promise<ImageSourceData> {
  const buffer = await file.arrayBuffer();
  const base64 = arrayBufferToBase64(buffer);
  const mimeType = file.type || 'image/png';
  const previewUrl = `data:${mimeType};base64,${base64}`;
  return { mimeType, base64, previewUrl };
}

/**
 * Fetches a local/same-origin sample screenshot URL into base64 for firebase/ai inlineData.
 */
export async function fetchImageUrlToBase64(
  url: string
): Promise<{ mimeType: string; base64: string } | null> {
  if (typeof fetch !== 'function' || typeof window === 'undefined') {
    return null;
  }
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || 'image/png';
    const buffer = await res.arrayBuffer();
    return {
      mimeType: contentType.split(';')[0].trim(),
      base64: arrayBufferToBase64(buffer),
    };
  } catch {
    return null;
  }
}

/**
 * Extracts visible incident text from a screenshot via official `firebase/ai` multimodal
 * `inlineData` (`InferenceMode.PREFER_ON_DEVICE` in balanced mode or `ONLY_ON_DEVICE` in strict mode).
 * Automatically falls back to local OCR transcript if multimodal on-device/cloud is unavailable.
 */
export async function extractTextFromIncidentImage(
  options: MultimodalExtractOptions
): Promise<MultimodalExtractResult> {
  const {
    imageData,
    imageUrl,
    fallbackText,
    privacyMode,
    offlineSimulated,
    cloudModelName,
  } = options;

  const ai = offlineSimulated ? null : getFirebaseAI();
  if (!ai || offlineSimulated) {
    return {
      extractedText: fallbackText,
      executedEngine: 'LOCAL_HEURISTIC_SHIELD',
      usedVisionModel: false,
    };
  }

  let resolvedImage = imageData ?? null;
  if (!resolvedImage && imageUrl) {
    resolvedImage = await fetchImageUrlToBase64(imageUrl);
  }

  if (!resolvedImage) {
    return {
      extractedText: fallbackText,
      executedEngine: 'LOCAL_HEURISTIC_SHIELD',
      usedVisionModel: false,
    };
  }

  try {
    const multimodalModel = getGenerativeModel(ai, {
      mode:
        privacyMode === 'strict'
          ? InferenceMode.ONLY_ON_DEVICE
          : InferenceMode.PREFER_ON_DEVICE,
      onDeviceParams: CHROME_158_MULTIMODAL_ON_DEVICE_PARAMS,
      inCloudParams: {
        model: cloudModelName || SDK_DEFAULT_CLOUD_MODEL,
      },
    });

    const imagePart: InlineDataPart = {
      type: 'inlineData',
      inlineData: {
        mimeType: resolvedImage.mimeType,
        data: resolvedImage.base64,
      },
    };

    const prompt =
      'Transcribe ALL visible text, alerts, API keys, IP addresses, emails, and person/vendor names verbatim from this production incident screenshot. Output plain text only.';

    const result = await multimodalModel.generateContent([prompt, imagePart]);
    const text = result.response.text().trim();
    const executedEngine: ExecutedEngine =
      result.response.inferenceSource === InferenceSource.ON_DEVICE
        ? 'ON_DEVICE_NANO'
        : 'CLOUD_FALLBACK_GEMINI';

    if (text.length >= 20) {
      return {
        extractedText: text,
        executedEngine,
        usedVisionModel: true,
      };
    }
  } catch {
    // Graceful fallback when multimodal Nano 4 weights or cloud vision are unavailable
  }

  return {
    extractedText: fallbackText,
    executedEngine: 'LOCAL_HEURISTIC_SHIELD',
    usedVisionModel: false,
  };
}
