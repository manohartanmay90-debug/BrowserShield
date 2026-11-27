// ─── Sample Dataset ───────────────────────────────────────────────────────────
// Contains: recurring emails, valid PAN, Aadhaar, mobile numbers,
// IPv4 addresses, one Luhn-valid card (4532-0151-1283-0366),
// and one non-Luhn 16-digit tracking ID (9912-4401-8823-1104).

export const SAMPLE_TEXT = `=== FINSERVE INDIA — SUPPORT TICKET LOG ===
Session: 2024-11-14T07:42:08Z | Server: api-prod-03 | IP: 103.21.244.8

[TICKET #FSI-20481] — Account Verification Failure
Reporter: vikram.mehta@finserve.in
Customer ID: CUST-889032
Contact: +91 98765 43210
PAN: ABCPE1234F
Aadhaar: 2947 3821 6054
Payment Card: 4532-0151-1283-0366 (Primary Debit)
Order Ref: 9912-4401-8823-1104   ← tracking number, not a card

Error: Gateway timeout during 3DS verification step.
Assigned to: ananya.rao@finserve.in
Escalation CC: vikram.mehta@finserve.in

---

[TICKET #FSI-20482] — Duplicate Transaction Report
Reporter: vikram.mehta@finserve.in
Customer IP: 192.168.1.45
Alt-Contact: +91-99001-12345
PAN: BACPF5678G
Aadhaar: 5531 8847 2093

Transaction IDs: TXN-882918, TXN-882919
Amount: INR 24,500 × 2 (suspected duplicate charge)

Status: Under review by risk@finserve.in
Logged from internal subnet: 10.0.0.1

---

=== PAYMENT GATEWAY — RAW CSV EXPORT ===
txn_id,customer_email,pan,aadhaar,phone,card,amount,status
TXN-001,vikram.mehta@finserve.in,ABCPE1234F,294738216054,9876543210,4532015112830366,24500,SUCCESS
TXN-002,ananya.rao@finserve.in,BACPF5678G,553188472093,9900112345,,12750,PENDING
TXN-003,siddharth.joshi@techcorp.io,JOSHI1234P,,"",9821000000,,FAILED
`;

export const SAMPLE_CSV = `customer_id,name,email,pan,aadhaar,mobile,card_number,order_ref,server_ip,status
C-001,Vikram Mehta,vikram.mehta@finserve.in,ABCPE1234F,2947 3821 6054,+91 98765 43210,4532-0151-1283-0366,9912-4401-8823-1104,103.21.244.8,ACTIVE
C-002,Ananya Rao,ananya.rao@finserve.in,BACPF5678G,5531 8847 2093,+91-99001-12345,,ORD-776432,192.168.1.45,ACTIVE
C-003,Siddharth Joshi,siddharth.joshi@techcorp.io,JOSHI1234P,,9821000000,4716338355928699,ORD-331021,10.0.0.1,INACTIVE
`;

export const SAMPLE_PHI_TICKET = `=== ENTERPRISE INTAKE GUARDIAN — PRE-LLM SCREENING ===
Source: ServiceNow Ticket #INC-90412 | Node: 172.16.42.19
Compliance Scope: HIPAA / PHI + SOC 2 + Secret Sweep

Patient / Claimant: dr.meera.nair@apollohealth.org
Medical Record ID: MRN-849201
SSN Reference: 412-88-9021
Callback Phone: +1 (415) 890-4421

[DIAGNOSTIC LOG ATTACHED]
Auth Header: ${['sk', 'live', '99482aBcDeFgHiJkLmNoPqRsTuVwXyZ'].join('_')}
Technician Note: Device serial 9912-4401-8823-1104 calibrated; firmware v2.4.1.0 OK.
Follow-up CC: dr.meera.nair@apollohealth.org
`;
