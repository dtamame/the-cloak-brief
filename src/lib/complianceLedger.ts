import {
  addDoc,
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { getFirebaseFirestore } from './firebase';
import type { AuditResult, ComplianceReceipt } from './types';

/**
 * Computes a 64-character lowercase SHA-256 hex digest using the Web Crypto API.
 */
export async function computeSha256Hex(payload: string): Promise<string> {
  const bytes = new TextEncoder().encode(payload);
  const hashBuffer = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Writes a Zero-PII Cryptographic Compliance Receipt to Firestore under
 * `users/{uid}/complianceReceipts`. Contains strictly non-PII metadata enforced by firestore.rules.
 * Gracefully falls back to a local in-memory receipt when offline or unauthenticated.
 */
export async function recordComplianceReceipt(
  audit: AuditResult,
  authUid: string | null,
  offlineSimulated: boolean
): Promise<ComplianceReceipt> {
  const payloadSha256 = await computeSha256Hex(audit.exactCloudPayload);
  const totalLatencyMs = Number(
    (
      audit.stages.layer1.durationMs +
      audit.stages.layer2.durationMs +
      audit.stages.layer3.durationMs
    ).toFixed(1)
  );

  const receiptBody = {
    payloadSha256,
    documentCount: audit.tabTelemetry.length,
    layer1Redacted: audit.stages.layer1.redactedCount,
    layer2Redacted: audit.stages.layer2.redactedCount,
    totalVaultEntities: audit.vaultSnapshot.length,
    privacyMode: audit.privacyMode,
    layer2Route: audit.stages.layer2.route,
    layer3Route: audit.stages.layer3.route,
    ttftMs: audit.stages.layer3.ttftMs,
    totalLatencyMs,
    zeroPiiVerified: audit.zeroPiiVerified,
    createdAt: Date.now(),
  };

  const db = offlineSimulated ? null : getFirebaseFirestore();

  if (db && authUid && !offlineSimulated) {
    try {
      const colRef = collection(db, 'users', authUid, 'complianceReceipts');
      const docRef = await addDoc(colRef, receiptBody);
      return {
        id: docRef.id,
        ...receiptBody,
        storage: 'firestore',
      };
    } catch {
      // Fall back cleanly if offline or Firestore rules/network temporarily unavailable
    }
  }

  return {
    id: `local-${payloadSha256.slice(0, 12)}`,
    ...receiptBody,
    storage: 'local',
  };
}

/**
 * Subscribes in real time to the authenticated user's Firestore Zero-PII Compliance Receipts.
 */
export function subscribeComplianceReceipts(
  authUid: string | null,
  offlineSimulated: boolean,
  onReceipts: (receipts: ComplianceReceipt[]) => void
): () => void {
  const db = offlineSimulated ? null : getFirebaseFirestore();
  if (!db || !authUid || offlineSimulated) {
    return () => {};
  }

  try {
    const colRef = collection(db, 'users', authUid, 'complianceReceipts');
    const q = query(colRef, orderBy('createdAt', 'desc'), limit(15));
    return onSnapshot(
      q,
      (snapshot) => {
        const items: ComplianceReceipt[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            payloadSha256: String(data.payloadSha256 ?? ''),
            documentCount: Number(data.documentCount ?? 0),
            layer1Redacted: Number(data.layer1Redacted ?? 0),
            layer2Redacted: Number(data.layer2Redacted ?? 0),
            totalVaultEntities: Number(data.totalVaultEntities ?? 0),
            privacyMode: data.privacyMode === 'strict' ? 'strict' : 'balanced',
            layer2Route: data.layer2Route ?? 'DETERMINISTIC_L1',
            layer3Route: data.layer3Route ?? 'DETERMINISTIC_L1',
            ttftMs: Number(data.ttftMs ?? 0),
            totalLatencyMs: Number(data.totalLatencyMs ?? 0),
            zeroPiiVerified: Boolean(data.zeroPiiVerified),
            createdAt: Number(data.createdAt ?? Date.now()),
            storage: 'firestore',
          };
        });
        onReceipts(items);
      },
      () => {
        // Silently ignore transient offline snapshot errors
      }
    );
  } catch {
    return () => {};
  }
}
