# PROMPT_LOG.md — Scrubbed v1.0 Engineering Log

## Problem Statement

Enterprise support teams, data analysts, and security engineers routinely handle raw text blobs—support tickets, payment logs, database exports—that contain sensitive PII including credit card numbers, government-issued identity numbers (Indian PAN, Aadhaar), personal contact data (email, phone, IP address). Sharing these files for debugging, QA handoffs, or analytics pipelines without sanitization is a data-breach risk.

**Scrubbed** solves this by executing every sanitization step—parsing, detection, redaction, export—entirely inside the browser's JavaScript runtime. Zero bytes cross the network.

---

## Architectural Constraints

| Constraint | Implementation |
|---|---|
| **Zero Egress** | All processing via browser `FileReader` and `Blob` APIs. No `fetch()`, `XMLHttpRequest`, or WebSocket calls permitted. |
| **Pure TypeScript** | No third-party NLP or cloud OCR dependencies. Deterministic regex + checksum pipelines. |
| **In-Memory Audit** | Session audit log maintained in React state only; never persisted to `localStorage` or remote. |
| **Stateless Per-Session** | Each document load produces an independent pseudonym map. Cross-session entity re-use is out of scope. |

---

## Regex Design Decisions

### Credit Card Numbers
- **Pattern**: `\b(\d{4}[\s\-]?\d{4}[\s\-]?\d{4}[\s\-]?\d{1,7}|\d{13,19})\b`
- **Mandatory Luhn Filter**: Every digit-only candidate string runs the Luhn mod-10 checksum. Candidates failing Luhn are rejected and counted as `rejectedNonLuhn`. This eliminates false positives on 16-digit order/tracking IDs like `9912-4401-8823-1104`.
- **Luhn mod-10 implementation**: Right-to-left iteration, every second digit doubled, subtract 9 if > 9, sum divisible by 10 → valid.

### Indian PAN
- **Pattern**: `\b([A-Z]{5}[0-9]{4}[A-Z])\b` with 4th character validated against ITD holder codes: `{P,C,H,A,B,G,J,L,F,T}`.
- Uppercase-only match prevents false positives on lowercase product codes.

### Indian Aadhaar
- **Pattern**: Supports `XXXX XXXX XXXX`, `XXXX-XXXX-XXXX`, and continuous 12-digit forms not starting with 0 or 1.
- **Two modes**: "Format + word boundary" (default, works with standard test Aadhaar values) and "Format + Verhoeff checksum" (strict mode toggle in UI). The Verhoeff checksum uses the standard 10×10 multiplication and permutation tables.
- Starting digit filter (`[2-9]`) follows UIDAI assignment range.

### Email
- RFC-5322 practical subset: `[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}` with `\b` boundaries.

### Phone
- Matches international format (`+countrycode ...`) and Indian 10-digit mobiles starting `[6-9]`.
- `(?<!\d)` and `(?!\d)` negative lookarounds prevent collisions with Aadhaar/card spans.

### IP Address
- **IPv4**: Per-octet strict validation (`0–255`) using alternation rather than a simple `\d{1,3}` to prevent `v2.4.1.0` version strings from matching.
- **IPv6**: Standard full and compressed notations.

---

## Overlap Resolution Algorithm

1. Collect all candidate spans from all matchers (runs in order: CC → PAN → Aadhaar → Email → Phone → IPv4 → IPv6).
2. Sort by `start` ascending, then by `length` descending (longer entity wins tie-breaking).
3. Linear scan: accept a span only if `entity.start >= lastEnd`. This ensures every character index belongs to at most one entity.

---

## Redaction Mode Specifications

### Full Mask
- Entity → `[REDACTED]`
- With label toggle: `[EMAIL_REDACTED]`, `[CARD_REDACTED]`, etc.

### Partial Mask
| Category | Rule | Example |
|---|---|---|
| CREDIT_CARD | Retain last 4 digits | `XXXX-XXXX-XXXX-4242` |
| IN_AADHAAR | Retain last 4 digits | `XXXX-XXXX-6054` |
| IN_PAN | Retain first 2 + last 1 | `AB*******F` |
| EMAIL | Retain first char + full domain | `v***@finserve.in` |
| PHONE | Retain CC + last 4 | `+91-XXXXXX3210` |
| IP_ADDRESS | Mask last two octets | `103.21.XXX.XXX` |

### Consistent Pseudonymization
- One pass builds a `PseudonymMap: { [originalValue]: { alias, occurrences, category } }`.
- Alias scheme: `USER_01` (email), `PAN_01`, `AADHAAR_01`, `CARD_01`, `PHONE_01`, `IP_01`.
- Zero-padded counter per category ensures consistent re-use across document occurrences.
- Map is exportable as JSON for downstream key management.

---

## UI Design Choices

**Palette**: Tactile Archival Paper & Ink — warm off-white canvas (`#FAF9F6`), crisp white elevated surfaces (`#FFFFFF`), recessed trays (`#F3F2EE`), hairline borders (`1px solid #E4E2DC`). Avoids glassmorphism, neon gradients, and dark-mode-only templates.

**Typography**: Inter / Plus Jakarta Sans for UI copy; JetBrains Mono for code, diffs, counters, regex badges, and line numbers. Tabular-nums for metric counters.

**Motion**: Framer Motion spring physics (`stiffness: 420, damping: 34`) for mode switcher shared-element sliding pill (`layoutId`). Drawer slide-in. Tactile button press (`whileTap: scale: 0.985`). AnimatePresence for view transitions. No slow floaty fades or particle effects.

**Entity Highlighter Colors** (pastel highlighter-ink feel):
- `CREDIT_CARD`: Amber
- `IN_PAN` / `IN_AADHAAR`: Rose/Terracotta
- `EMAIL` / `PHONE`: Sky/Cobalt
- `IP_ADDRESS`: Emerald/Sage

---

## Sample Dataset Specification

The bundled sample dataset (`src/data/sampleData.ts`) contains:
- `vikram.mehta@finserve.in` × 3 occurrences → maps to `USER_01` under pseudonymization
- `ananya.rao@finserve.in` × 1 → `USER_02`
- Valid PAN: `ABCPE1234F` (holder code `P`), `BACPF5678G` (holder code `F`)
- Valid Aadhaar test sequences: `2947 3821 6054`, `5531 8847 2093`
- Indian mobiles: `+91 98765 43210`, `+91-99001-12345`
- IPv4 entries: `103.21.244.8`, `192.168.1.45`, `10.0.0.1`
- Luhn-valid card: `4532-0151-1283-0366` (Visa test number, passes mod-10)
- Non-Luhn 16-digit tracking ID: `9912-4401-8823-1104` (fails Luhn → correctly ignored and counted)

---

## Verification Checklist

- [x] TypeScript strict compilation passes (`npm run build`)
- [x] Zero network requests during operation
- [x] `vikram.mehta@finserve.in` appears 3× → all resolve to `USER_01`
- [x] `9912-4401-8823-1104` rejected by Luhn → "1 non-Luhn ID ignored" badge shown
- [x] `4532-0151-1283-0366` accepted by Luhn → tagged as `CREDIT_CARD`
- [x] Mode switcher slides with spring physics
- [x] Pseudonym drawer shows Alias / Original / Count table
- [x] Audit log captures load, detect, mode-change, export, copy, clear events
- [x] File download preserves original extension
- [x] Responsive layout on desktop and tablet without horizontal overflow

---

*Generated 2024-11-14 by the Scrubbed engineering team.*
