import type { DocumentSource } from '../lib/types';

export const PROJECT_CHIMERA_SAMPLES: DocumentSource[] = [
  {
    id: 'chimera-board-brief',
    title: 'Project Chimera — Q3 Board Financial Brief',
    url: 'https://intranet.chimera-labs.internal/board/q3-brief',
    kind: 'tab',
    selected: true,
    isSample: true,
    badge: 'CONFIDENTIAL · BOARD',
    content: `# Project Chimera — Q3 Board Financial Brief
Classification: Strictly Confidential — Board of Directors Only
Prepared by: Elena Rostova (Chief Financial Officer) & Marcus Vance (VP Corporate Development)
Contact: elena.rostova@chimera-labs.io | marcus.vance@chimera-labs.io | +1-415-890-4421

## Executive Financial Snapshot
- Q3 Annual Recurring Revenue (ARR) reached $48.6M (+34% YoY), exceeding the $45.0M board plan.
- Enterprise net dollar retention improved to 128%, led by Northstar Aerospace and Helios BioSystems.
- Cash runway stands at $31.4M held in treasury account ACCT-9948201184 (routing ROUTING-021000021).

## Acquisition & Strategic Milestones
- Term sheet drafted to acquire Kestrel Telemetry Inc. for $14.8M in cash plus $3.2M earnout.
- Billing infrastructure migration uses production Stripe key sk_live_51NxChimera98aBcDeFgHiJkLmNoPqRsTuVwXyZ01.
- Board vote scheduled for October 18; public announcement embargoed until November 4.

## Key Risks
- Delayed SOC 2 Type II recertification could defer $6.5M in Q4 enterprise renewals.
- Cloud inference costs grew to $1.9M/quarter; hybrid on-device offloading is projected to cut GPU spend by 41%.`,
  },
  {
    id: 'chimera-sec-postmortem',
    title: 'Chimera Cloud Security & Incident Postmortem',
    url: 'https://secops.chimera-labs.internal/incidents/inc-2026-091',
    kind: 'tab',
    selected: true,
    isSample: true,
    badge: 'SECOPS · P1',
    content: `# Security Incident Postmortem: INC-2026-091
Incident Commander: Devon Brooks (Principal Security Engineer)
Escalation Contact: devon.brooks@chimera-labs.io | +1-206-555-0194
Affected Cluster: prod-us-west-2 (gateway 10.42.18.204, bastion 192.168.140.19)

## Root Cause Summary
On September 29 at 03:14 UTC, an automated CI runner exposed a staging configuration artifact containing:
- AWS IAM Access Key: AKIAIOSFODNN7CHIMERA9
- GitHub Automation PAT: ghp_ChimeraDeployToken9876543210abcdef1234
- Service Database URI: postgresql://chimera_svc:Sup3rS3cr3tPass99@10.42.18.204:5432/telemetry_prod
- Unsigned Session JWT: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJjaGltZXJhX2FkbWluIiwicm9sZSI6InJvb3QifQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c

## Containment & Remediation
1. All exposed credentials were rotated within 19 minutes; zero unauthorized production data exfiltration confirmed.
2. Enforced hardware-backed App Check and zero-PII local redaction before any LLM telemetry summarization.
3. Estimated remediation cost: $420,000 including external penetration testing by Obsidian Red Team.`,
  },
  {
    id: 'chimera-legal-addendum',
    title: 'Chimera Legal & Customer Contract Addendum',
    url: 'https://legal.chimera-labs.internal/contracts/northstar-msa-v4',
    kind: 'tab',
    selected: true,
    isSample: true,
    badge: 'LEGAL · NDA',
    content: `# Master Services Agreement — Enterprise Addendum (v4.2)
Customer: Northstar Aerospace Defense Systems
External Counsel: Priya Nair, Esq. (priya.nair@northstar-legal.com | +1-650-774-8820)
Authorized Signatory Tax Reference: 482-91-7734

## Zero-Data-Retention & AI Processing Clause
- Under Section 14.3, no raw customer PII, financial identifiers, or source credentials may be transmitted to third-party cloud LLM endpoints.
- Any AI-assisted executive summarization MUST sanitize sensitive entities locally on-device prior to cloud reasoning.
- Breach of Section 14.3 triggers an immediate SLA penalty of $2.5M per incident and contract termination rights.

## Commercial Commitments
- Annual contract value: $8.4M across 4,200 seats, renewing December 15.
- Mandatory quarterly privacy audit deliverable signed by Elena Rostova and Devon Brooks.`,
  },
];
