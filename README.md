# ArthAI

[**Live deployment**](https://arth-ai-nu.vercel.app/) · [Request a report](https://arth-ai-nu.vercel.app/form) · [View the sample report](https://arth-ai-nu.vercel.app/#sample-report) · [Staff login](https://arth-ai-nu.vercel.app/login)

ArthAI is an inbound research and CRM platform. A prospect shares a company website, their role, and a business challenge. ArthAI researches public sources and creates a private report with cited findings, evidence gaps, and practical next steps. Staff can track the request, delivery status, and sales outcome in the CRM.

## Try the live demo

1. Open **View the sample report** to see how a finding links to a source quote and a recommended next step.
2. Submit one request with a public company website and a business question. Keep the status page in the same browser. The hosted pilot makes the report available on that page, where you can open the PDF and ask a question in chat. The report worker must be running for new requests to complete.
3. Sign in as staff. Open the report, qualify the lead using a saved source, then create a deal and record its next action. For the location-based workflow, start in **Lead Discovery → Open CSV catalogue**.

## How it works

1. **Capture the request.** The form saves the lead and report together in PostgreSQL. A submission ID lets the browser retry without creating a duplicate report for the same request.
2. **Collect evidence.** A BullMQ worker reads up to four relevant pages from the company site and records their URLs, excerpts, and retrieval dates.
3. **Generate and check the report.** The configured model writes recommendations for the prospect's challenge, and a review pass checks the draft against the original excerpts. If the evidence is insufficient, the pipeline records that outcome.
4. **Deliver it privately.** Puppeteer renders a PDF, and Resend can deliver it with a report-scoped access link. The report also supports follow-up questions in chat.
5. **Follow up in the CRM.** Staff track report and email status, qualify leads against report evidence, and record lead-level sales outcomes. Automated follow-up requires opt-in. Optional Slack alerts use experimental prospect-intent scoring.

The landing-page sample illustrates the link between a finding, its source quote, and a recommended next step. It uses a fictional company.

## Staff discovery and qualification

1. In **Lead Discovery → Open CSV catalogue**, import a permitted business list. Use the [sample CSV](public/business-catalogue.csv) to check the format. Staff can filter by country, region, city, or industry.
2. Shortlist a location and select **Request research**. The worker produces one linked private report per catalogue entry. Staff open it from the catalogue, and the report stays in the dashboard with email and outreach disabled for this lead.
3. Open **Report-based lead qualification** on a catalogue or inbound lead report. Choose **Qualified**, **Needs more evidence**, or **Rejected**, and enter a reason. A qualified decision requires at least one source from that report. The CRM saves the selected excerpts and review time under the shared staff identity for that report attempt.

The catalogue and report-based qualification are opt-in features. Apply the relevant [database migrations](DEPLOYMENT.md#preserve-and-migrate-existing-data) before setting `ENABLE_CSV_CATALOGUE=true` and `ENABLE_LEAD_QUALIFICATION=true` for the web app. Qualification is a human decision. Optional intent scoring measures signals in prospect messages and has its own review workflow.

### Deals

After saving a **Qualified** decision on a completed report, choose **Create deal**. Enter a title, a next action, and an optional due date. The **Deals** workspace tracks open deals and lets staff close them as **Won** or **Lost** with a reason. Each saved change adds an activity entry. A lead can have multiple deals. Enable `ENABLE_DEAL_TRACKING=true` after applying the deal migrations and enabling report qualification.

Use **Due today** or **Overdue** to find pending actions by UTC date. Open a deal to mark its saved action complete, then enter a new action when there is more work. The completion stays in the deal history.

## Run locally

You'll need Node.js **22.12 or later**, PostgreSQL with **pgvector**, and Redis with both a connection URL and a REST endpoint for rate limits. Configure Gemini for report generation and Resend for email delivery. The optional Python intent scorer has its own setup.

1. Install the dependencies from the repository root:

   ```sh
   npm ci
   npm --prefix worker ci
   ```

2. Copy [`.env.example`](.env.example) to `.env.local` and fill in the settings. Set `NEXT_PUBLIC_APP_URL=http://localhost:3000` for this local address. The web app and worker share the same signing secret. Use `REPORT_STORAGE=local` to store development PDFs under `.data/reports`.

3. Apply migrations to a **new development database** and start the app:

   ```sh
   node --env-file=.env.local ./node_modules/prisma/build/index.js migrate deploy
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000). The request form is at `/form`, and staff sign in at `/login`.

`npm run dev` starts the web app and worker together. To run them separately, use `npm run dev:web` and `npm --prefix worker start`. For existing databases, production storage, worker deployment, and optional services, follow [DEPLOYMENT.md](DEPLOYMENT.md).

## Stack and repository layout

| Directory | Role |
| --- | --- |
| `app/`, `components/` | Next.js and React frontend, report chat, staff CRM with inline SVG charts, and API routes |
| `worker/` | BullMQ and Redis job processing, research, report generation, delivery, and recovery |
| `shared/` | Evidence validation, scoped access, storage, and other web and worker contracts |
| `prisma/` | Shared PostgreSQL schema and migrations |
| `ml/` | Optional experimental intent scoring and offline evaluation |
| `tests/` | Pipeline, access, delivery, and browser regression checks |

The report pipeline supports Gemini and Groq through the AI SDK. Report chat can fall back between them when configured. Hosted PDFs can use a private Supabase Storage bucket, and legacy Google Drive artifacts remain readable with the corresponding credentials. The landing page uses Framer Motion and supports reduced motion.

## Testing and report quality

```sh
npm test
npm run typecheck
npm run lint
npm run build
```

GitHub Actions also runs the workflow against isolated PostgreSQL and Redis with simulated providers. Follow [DEPLOYMENT.md](DEPLOYMENT.md) to run that suite locally.

Live report accuracy is still being evaluated. The [pilot runner](scripts/report-quality-pilot.mjs) saves source excerpts and review templates. A reviewer checks whether each cited excerpt supports its claim, and the [benchmark](scripts/report-quality-benchmark.mjs) summarizes claim support, citation coverage, and case outcomes. Company statements remain self-reported, and recommendations and readiness scores are assessments.

Run the [IQVIA and Marvell starter cases](tests/fixtures/report-quality-starter.json) with the report provider configured in your local environment.

```sh
node --env-file=.env.local scripts/report-quality-pilot.mjs tests/fixtures/report-quality-starter.json --live
```

The runner uses synthetic buyer questions and public company pages. Review the resulting packets for expected facts, what remains unknown, and whether the next steps address the buyer's decision. These two cases are a starting point for the broader launch benchmark.

The [chat benchmark](scripts/report-chat-benchmark.mjs) measures retrieval, claim support, and when chat declines to answer. Its `--compare` mode compares two runs on the same reviewer-labelled question set without calling a model.

See [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) for scope and remaining validation.
