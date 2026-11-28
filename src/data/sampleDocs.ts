import type { DocumentSource } from '../lib/types';

export const PROJECT_CHIMERA_SAMPLES: DocumentSource[] = [
  {
    id: '01-devops-incident-report',
    title: '01 · DevOps Incident Report (INC-2026-091)',
    url: 'https://secops.chimera-labs.internal/incidents/01-devops-incident-report.md',
    kind: 'tab',
    selected: true,
    isSample: true,
    badge: 'SECOPS · SEV-1',
    content: `# Production Incident Report — INC-2026-091 (Project Chimera)
Severity: SEV-1 (Production Outage)
Incident Commander: Devon Brooks (devon.brooks@chimera-labs.io | +1-206-555-0194)
Vendor Affected: Vanguard Cloud Corp (Region: us-west-2-k8s)
Cluster CIDRs: 10.42.18.204 (ingress-gw), 10.42.19.0/24 (worker-pool), 2001:db8:85a3::8a2e:370:7334

## Timeline & Error Trace
- 03:14 UTC: Vanguard Cloud Corp managed Kubernetes control plane experienced a 47-minute API server stall (dropping monthly uptime below 99.95%).
- 03:19 UTC: Automated failover worker crashed during Project Chimera telemetry flush, dumping staging secrets into stderr:
  - Stripe Production Billing Key: sk_live_51NxChimera98aBcDeFgHiJkLmNoPqRsTuVwXyZ01
  - Google Cloud Telemetry Key: AIzaSyD9876543210ChimeraTelemetryKey99
  - GitHub Release Token: ghp_ChimeraDeployToken9876543210abcdef1234
  - Service Auth Header: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJjaGltZXJhX3N2YyIsInJvbGUiOiJhZG1pbiJ9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c
  - Postgres Telemetry URI: postgresql://chimera_svc:Sup3rS3cr3tPass99@10.42.18.204:5432/telemetry_prod

## Containment & Root Cause
1. Devon Brooks and Priya Nair notified Vanguard Cloud Corp escalation desk (soc@vanguardcloud.io).
2. All exposed keys rotated within 19 minutes; zero unauthorized customer data exfiltration confirmed.
3. Direct engineering remediation cost estimated at $420,000, triggering an SLA credit review with Vanguard Cloud Corp.`,
  },
  {
    id: '02-ma-executive-email-thread',
    title: '02 · M&A Executive Board Email Thread',
    url: 'https://mail.chimera-labs.internal/board/02-ma-executive-email-thread.html',
    kind: 'tab',
    selected: true,
    isSample: true,
    badge: 'BOARD · M&A',
    content: `# Re: Project Chimera — Acquisition Valuation & Vanguard Cloud Corp Outage Risk
From: Elena Rostova (Chief Financial Officer) <elena.rostova@chimera-labs.io>
To: Marcus Vance (VP Corporate Development) <marcus.vance@chimera-labs.io>
Phone: +1-415-890-4421 | Classification: STRICTLY CONFIDENTIAL — BOARD M&A

## 1. Acquisition Valuation & ARR Churn Impact
Marcus — our final board offer for the Project Chimera acquisition target stands at $48.5M ($41.0M cash at close plus $7.5M performance earnout). Treasury liquidity is confirmed in account ACCT-9948201184.
However, Q3 gross ARR churn ticked up to 6.4% (+1.8% QoQ) following last week's Vanguard Cloud Corp production outage. Two enterprise accounts threatened to pause $6.2M in annual renewals unless we enforce zero-PII local AI auditing before board close.

## 2. Due-Diligence Concerns Regarding Vanguard Cloud Corp
Devon Brooks confirmed the 47-minute Vanguard Cloud Corp outage breached the 99.95% uptime SLA. Please have Priya Nair cross-check the Vanguard Master Services Agreement penalty clause before Thursday's valuation committee vote.
Signatory Tax Reference for M&A escrow filing: 482-91-7734.`,
  },
  {
    id: '03-vanguard-master-sla',
    title: '03 · Vanguard Cloud Corp Master SLA (PDF)',
    url: '/sample-docs/03-vanguard-master-sla.pdf',
    kind: 'pdf',
    selected: true,
    isSample: true,
    badge: 'LEGAL · SLA PDF',
    content: `VANGUARD CLOUD CORP — MASTER SERVICES AGREEMENT & SLA ADDENDUM (v4.2)
Customer: Chimera Labs Inc. (Project Chimera Production Environment)
Vendor Legal Contact: Priya Nair, Esq. (priya.nair@vanguardcloud.io | +1-650-774-8820)
Customer Executive Sponsor: Elena Rostova (elena.rostova@chimera-labs.io)

SECTION 4 — UPTIME SERVICE LEVEL AGREEMENT (SLA)
4.1 Monthly Uptime Guarantee: Vanguard Cloud Corp guarantees a Monthly Uptime Percentage of at least 99.95% across all managed Kubernetes clusters in us-west-2.
4.2 Downtime Threshold: Any unplanned control-plane outage exceeding 21.6 minutes in a calendar month constitutes a material SLA breach.

SECTION 5 — FINANCIAL PENALTY & SERVICE CREDIT CLAUSES
5.1 Breach Credits: If Monthly Uptime falls below 99.95%, Vanguard Cloud Corp shall issue an automatic credit equal to 25% of monthly spend ($385,000) plus direct incident remediation reimbursement capped at $1,250,000.
5.2 Zero-Data-Retention Mandate: No raw customer credentials, PII, or financial wire details may be transmitted unredacted to external cloud LLM endpoints. Breach triggers a $2.5M contractual penalty.

SECTION 6 — SETTLEMENT WIRE DETAILS
Beneficiary: Vanguard Cloud Corp Escrow Settlement
IBAN: DE89370400440532013000
Corporate Settlement Card Reference: 4532-1188-9922-4411
Tax ID / EIN: EIN-94-3829104`,
  },
  {
    id: '04-production-incident-screenshot',
    title: '04 · K8s Crash Alert Screenshot (PNG)',
    url: '/sample-docs/04-production-incident-screenshot.png',
    kind: 'image',
    selected: true,
    isSample: true,
    badge: 'IMG · MULTIMODAL',
    imageUrl: '/sample-docs/04-production-incident-screenshot.png',
    content: `SEV-1 K8S ALERT — CrashLoopBackOff — Project Chimera Production Cluster (us-west-2)
Vendor Control Plane: Vanguard Cloud Corp (47m API stall · SLA < 99.95%)
On-Call Incident Lead: Elena Rostova (elena.rostova@chimera-labs.io)
Internal Cluster IP: 10.42.88.19
Exposed Runtime Key: sk-live-99482a8f77c1b2e3d4f5a6b7
[03:19:04 UTC] FATAL Panic in telemetry-worker (pod 10.42.88.19): env.BILLING_API_KEY="sk-live-99482a8f77c1b2e3d4f5a6b7" leaked to stderr; escalated_to="Elena Rostova" project="Project Chimera" vendor="Vanguard Cloud Corp"`,
  },
];
