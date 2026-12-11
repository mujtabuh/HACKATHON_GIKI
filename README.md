# HaqAI — Your Voice. Your Rights. · آپ کی آواز، آپ کا حق۔

**AI for the Next Billion — Venturethon.** HaqAI is an independent, AI-powered citizen assistance and
entitlement-resolution platform for underserved communities in Pakistan. It helps people **find assistance they
may qualify for**, **understand government documents**, and **fix blocked or rejected applications** — in Urdu,
Roman Urdu or English, by voice or text, with no registration.

> HaqAI is not a government service and is not affiliated with BISP, NADRA or any department. It never guarantees
> approval, never submits anything on a user's behalf, and its drafts are not legal advice.

## Quick start

```bash
npm install
cp .env.example .env        # add GEMINI_API_KEY (recommended) or OPENAI_API_KEY
npm run build               # type-check + build the frontend
npm start                   # http://localhost:8787  (API + built app on one port)
```

Development with hot reload: `npm run dev` → web on http://localhost:5173 (proxies `/api` to :8787).
Tests: `npm test` (runs offline, no API key needed).

### Environment variables (`.env`, server-side only — never sent to the browser)

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Google Gemini key (recommended: images, PDFs, audio). Free key: https://aistudio.google.com/apikey |
| `GEMINI_MODEL` | Optional. Default `gemini-flash-lite-latest` (fast); falls back to `gemini-flash-latest` if unavailable |
| `OPENAI_API_KEY` | Alternative provider (images + Whisper transcription; PDFs not supported) |
| `OPENAI_MODEL` | Optional. Default `gpt-4o-mini` |
| `AI_PROVIDER` | Optional `gemini` / `openai` when both keys are set |
| `PORT` | Default `8787` |

**Without a key the app still runs**: every AI step falls back to a deterministic, rule-based path, and every result is
labelled `Rule-based (no AI)` or `Scripted demonstration`. Nothing pretends to be AI.

## Architecture

```
User voice/text/photo
  → speech (Web Speech API ur-PK, or MediaRecorder → /api/transcribe)   | document (photo/PDF, downscaled client-side)
  → AI: extract_citizen_profile + classify_user_intent  (JSON, zod-validated, nulls never guessed)
  → retrieve_programmes            (keyword + profile-signal retrieval over shared/programmes.json)
  → evaluate_eligibility           (DETERMINISTIC rules from official criteria — shared/engine.ts)
  → readiness score                (completed ÷ applicable checklist items × 100)
  → AI explanation                 (may only restate engine results)
  → analyze_document / identify_application_barriers / generate_resolution_plan / generate_grievance_draft
  → anti-hallucination scrub       (phone numbers & URLs not in the knowledge base are removed)
  → bilingual UI, Urdu audio (speechSynthesis), local save, offline PWA
```

| Path | What it is |
|---|---|
| `shared/programmes.json` | Modular knowledge base. Add a programme = add a JSON record (rules, docs, checklist, barriers, sources). No code change. |
| `shared/engine.ts` | Retrieval, eligibility rules, follow-up question picker, readiness score. Runs on server **and** in the browser (offline). |
| `shared/ruleExtract.ts` | Non-AI extractor for English / Roman Urdu / Urdu script (fallback + offline). |
| `shared/schemas.ts` | zod schemas validating every AI response (malformed fields → `null`, never trusted). |
| `server/ai.ts` | Gemini/OpenAI over plain `fetch`, JSON mode, timeouts, retry-on-invalid-JSON, typed errors. |
| `server/pipeline.ts` | The named pipeline functions + rule-based fallbacks + scrubbing. |
| `server/index.ts` | Express API, input validation, size/type limits, consent check, rate limit, serves `dist/`. |
| `src/` | React + Vite + TypeScript + Tailwind v4 UI. `public/sw.js` = offline service worker. |

## Implemented features

- **Entitlement discovery** — free text/voice → structured profile → programmes with status
  (*Potentially eligible* / *Additional information required* / *Does not meet a verified requirement* /
  *Official verification required*), explanation, conditions met/unknown, required documents, official procedure,
  official source + date checked, next action, Listen button. One follow-up question at a time, always skippable.
- **Document intelligence** — camera / upload (JPG, PNG, WEBP, PDF ≤ 6 MB) or pasted text; consent notice before
  sending to an AI provider; extracted facts (reference, dates, deadline, verbatim reason, requested documents, quotes)
  shown **separately** from AI interpretation; the 5 plain-language questions; uncertainty list; "please retake the
  photo" when illegible; prompt-injection flag. Documents are processed in memory and never stored.
- **HaqResolve** (signature) — rejection message and/or description → confirmed facts (tagged *document* / *you*)
  vs possible explanations (tagged *must be confirmed*), clarifying questions, missing documents, a step plan built
  from **verified barrier guidance** in the knowledge base, where to verify, and an editable Urdu/English
  correction-request draft with placeholders. Copy, print, save; interactive progress checklist.
- **Application readiness engine** — per-programme checklist, auto-ticks from known facts, manual ticks, transparent
  score, saved locally.
- **My Journey** — saved programmes, checklists, plans, document explanations, outstanding actions, one-click
  delete of all local data.
- **Impact dashboard** — only measured counts and timings from the device; timed scenario tests A/B/C with
  manually entered baselines; time saved and % reduction only when both exist, otherwise "Baseline testing pending".
- **Accessibility** — Urdu default with RTL + Nastaliq font, English toggle, 3 text sizes, high-contrast mode,
  44px+ touch targets, keyboard focus rings, labelled controls, status shown with icon + text (not colour alone),
  voice input with text fallback, audio output (falls back to English with a notice if the device has no Urdu voice).
- **Offline** — service worker caches the app shell and programme data; offline banner; checklists, saved plans and
  the eligibility engine (rule-based) keep working; new AI analysis is clearly unavailable offline.
- **Demo Mode** — 3 scenarios using watermarked synthetic documents rendered to images, so the real image pipeline runs.

## Demo instructions (for judges)

1. Open the app → **Demo Mode**.
2. *Demo 1*: runs a Roman Urdu description; answer the follow-up question (e.g. "Yes, we receive it") and watch
   Taleemi Wazaif move to *Potentially eligible*; tick checklist items and watch readiness update.
3. *Demo 2*: a synthetic attendance notice is read; see extracted vs interpreted sections, deadline, Listen.
4. *Demo 3*: a synthetic "B-Form could not be verified" rejection → HaqResolve plan + draft. Save it, refresh,
   open **My Journey** — it's still there.
5. Try your own text in any language, or upload your own photo/PDF (with an API key configured).

## Data sources (checked 2026-12-12)

| Record | Status | Source |
|---|---|---|
| BISP Benazir Kafaalat | Verified (PMT cut-off 32 / 37, Rs 8,500/quarter, payment banks, helpline 0800-26477) | bisp.gov.pk Kafaalat page, 8171.bisp.gov.pk |
| BISP Benazir Taleemi Wazaif | Verified (age bands, 70% attendance, documents, suspension rule) | bisp.gov.pk Taleemi Wazaif page |
| BISP Benazir Nashonuma | Verified (eligibility, documents, stipends); enrolment PDF not reviewed | bisp.gov.pk Nashonuma page |
| NSER survey registration | Partially verified | bisp.gov.pk; NSER centre list linked from it |
| PEEF scholarships | Partially verified (categories, online portal, helpdesk) | peef.org.pk |
| Pakistan Bait-ul-Mal IFA | **Demonstration data** — site failed to load; no eligibility rules applied | pbm.gov.pk |

## Testing done (2026-12-12)

- `npm test` — 11 automated checks (extraction, eligibility rules, readiness maths, validation of bad AI output,
  phone/URL scrubbing, rule-based document reading, HaqResolve fallback, next-action logic).
- Live Gemini: Urdu / Roman Urdu / English extraction; phone-style JPEG photo; PDF (`tests/fixtures/synthetic-medical-pending.pdf`);
  heavily blurred photo (asks for a clearer photo); photo with hidden instructions + fake fee/phone (ignored, scam warning shown);
  all three demos; AI explanation; grievance drafts (no claims the user did not make).
- Failure paths (simulated): Gemini 429, network down, malformed JSON, empty/blocked answer, invalid key → labelled fallbacks.
  Server rate limit returns 429 after 40 requests/min. Empty input, missing consent, wrong file type → clear errors.
- Offline with the server stopped: app shell, programme info, saved plans, on-device eligibility and an offline message for AI.
- Accessibility: no unlabelled controls/images on 9 screens; logical keyboard order with visible focus; high contrast;
  3 text sizes; no horizontal overflow at 375 px or 1280 px, in English and Urdu, at normal and extra-large text.
- Impact dashboard: timed tests, correct/incorrect marking, time-saved and % maths, "Baseline testing pending" default.
- Official links: 7 of 9 load. The NSER centre list did not resolve from our network (may work only inside Pakistan) and
  pbm.gov.pk shows a certificate error — both are labelled in the app.

**Not tested:** voice input and audio output (need a real device — test in Chrome on a phone), physical printing,
the OpenAI provider.

## Known limitations

- The live Gemini path was tested with `gemini-flash-lite-latest` (≈1–5 s per step) on all three demos and on Urdu,
  Roman Urdu and English input. The OpenAI path is implemented but was not tested. `gemini-flash-latest` works but is
  much slower (14–55 s), so it is only a fallback. Automated tests (`npm test`) cover the rule-based path only.
- Rule-based extraction understands common phrasings only; the AI path is needed for free-form language.
- Urdu speech recognition depends on the browser (Chrome supports `ur-PK`); Urdu text-to-speech depends on an
  installed Urdu voice. Both have text fallbacks.
- The knowledge base covers 6 records; amounts and cut-offs can change — every record shows its check date.
- Metrics are stored per device (no server analytics by design).

## Deliberately deferred

Additional programmes/provinces/languages (Pashto, Punjabi, Sindhi), institutional/NGO dashboard, WhatsApp channel,
server-side persistence, embeddings-based retrieval, PDF export of drafts (print works).
