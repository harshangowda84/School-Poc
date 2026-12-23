# Zoho School Demo Portal (UI & Mock Integration)

A lightweight **Dummy School Application** built to design, demonstrate, and test Zoho ecosystem workflows **before** wiring up live Zoho OAuth 2.0 credentials.

## Modules Covered in This Demo
* **Admissions (Zoho CRM + Zoho Sign + Zoho Cliq):** Submit student inquiries, view admission pipeline, and simulate a CRM `Enrolled` webhook.
* **Fee Invoicing (Zoho Books):** Auto-generate Term 1 fee invoices when an admission is approved, and simulate a `Paid` payment webhook.
* **Parent Support (Zoho Desk):** Raise and track parent support tickets.
* **Zoho API & Webhook Console:** Live monitor showing mocked outbound API calls, incoming webhooks, HTTP status codes, and remaining daily API credits.

## How to Run
```bash
npm start
```
Then open `http://localhost:3000` in your browser.

## Where to Plug In Real Zoho APIs Later
Open `server.js` and look for the `// TODO: Replace with real Zoho ...` comments in:
* `POST /api/admissions` &rarr; Zoho CRM API v8 (`/crm/v8/Leads`) + Zoho Cliq Webhook
* `POST /api/workflows/approve-admission` &rarr; Zoho CRM Webhook Listener + Zoho Books API v3 (`/books/v3/invoices`)
* `POST /api/workflows/pay-invoice` &rarr; Zoho Books Webhook Listener
* `POST /api/tickets` &rarr; Zoho Desk API v1 (`/api/v1/tickets`)
