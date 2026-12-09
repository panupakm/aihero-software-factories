# Hosted notification platforms vs. building the Notification Feed ourselves

Research for issue #3 (map: #2, "Wayfinder: Notifications for Cadence").
All vendor pages read on **2026-12-10**. Prices change often, so re-check them before signing up.

Note on terms: `GLOSSARY.md` calls the in-app list the **Notification Feed** and says to avoid "Inbox". This file uses Notification Feed for Cadence, and "inbox" only where it is a vendor's product name.

## Question

What would a hosted notification platform cost Cadence, and what would it give us, compared with building the Notification Feed and preferences in our own SQLite and Drizzle setup? Budget is about $0–25/month. Email already goes out through Postmark.

## Answer in one line

Every hosted platform has a free tier of 1k–10k messages a month, which fits Cadence's scale. But the next paid step is **$30/month (Novu Pro)** or **$100–$250/month** at every other vendor, and every free tier except Courier's (where this wasn't checked) **shows vendor branding** in the in-app feed. Only **Novu** reaches all three Channels we care about (Postmark, web push and LINE). Building it ourselves costs $0/month and is roughly **3–5 dev days** for the Feed, preferences and email, plus extra days for each outside Channel.

## Comparison

|                                  | Knock                                                                                                                                                      | Novu Cloud                                                                                                                                                                    | MagicBell                                                                        | Courier                                                                            | SuprSend                                                                 |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Free tier                        | 10,000 messages/mo [K1]                                                                                                                                    | 10,000 workflow runs/mo, unlimited subscribers, 5 workflows [N1]                                                                                                              | 1,000 deliveries/mo [M1]                                                         | 10,000 sends/mo [C1]                                                               | 10,000 notifications/mo [S1]                                             |
| First paid tier                  | Starter **$250/mo**, 50k messages [K1]                                                                                                                     | Pro **$30/mo**, 30k runs [N1]                                                                                                                                                 | Startup **$249/mo**, 50k deliveries [M1]                                         | Business, pay as you go [C1]                                                       | Essentials **$100/mo**, 50k [S1]                                         |
| Price per message after that     | $0.005 [K1]                                                                                                                                                | $1.20 per 1k runs ($0.0012) [N1]                                                                                                                                              | $0.0025 [M1]                                                                     | $0.005 per send, **charged from the first send** once you leave the free plan [C1] | $0.002 (Essentials), $0.005 (Business) [S1]                              |
| What counts as one billable unit | 1 message = 1 user × 1 channel, so a feed item plus an email counts as **2**. Messages blocked by preferences aren't billed [K1]                           | 1 workflow run [N1] (how runs relate to subscribers and channels was not checked)                                                                                             | 1 delivery per user per channel [M1]                                             | 1 send = 1 template to 1 recipient, **all channels count as 1** [C1]               | per user per channel [S1]                                                |
| Over the free cap                | "We don't hard cap", and they ask you for billing [K1]                                                                                                     | billed on demand, never throttled [N1]                                                                                                                                        | not stated                                                                       | add a card and move to Business [C1]                                               | upgrade to Essentials [S1]                                               |
| Branding on the free tier        | Knock branding can't be removed [K1]                                                                                                                       | Novu branding can't be removed [N1]                                                                                                                                           | not stated                                                                       | not stated                                                                         | SuprSend branding in the in-app feed [S1]                                |
| Prebuilt React feed              | yes, `@knocklabs/react`, real-time over WebSocket [K2]                                                                                                     | yes, `@novu/react` `<Inbox/>` (bell, list, preferences), real-time unread count, headless hooks [N2]                                                                          | yes, `@magicbell/react` (`FloatingInbox`, `UserPreferences`) [M2]                | yes, `@trycourier/courier-react` `<CourierInbox/>`, real-time [C2]                 | in-app feed included; React SDK not checked [S1]                         |
| Preferences                      | all plans. Per workflow, category, channel type and channel. **Hosted preference page** or your own UI over the API; no React component confirmed [K1][K3] | Preferences component on all plans [N1][N2]                                                                                                                                   | `UserPreferences` component, channel × category [M2]                             | preference center through the SDK [C3]                                             | **only on Business ($250)** [S1]                                         |
| Postmark (our own account)       | yes [K4]                                                                                                                                                   | yes [N3]                                                                                                                                                                      | **not listed** (SMTP is, and Postmark accepts SMTP, but this wasn't tested) [M3] | yes [C4]                                                                           | email through your own provider [S1] (Postmark specifically not checked) |
| Web push (browser)               | no dedicated provider. OneSignal is listed under mobile push [K4]                                                                                          | through OneSignal, Pusher Beams, Pushpad or FCM [N4]                                                                                                                          | yes, native, with your own VAPID keys [M4]                                       | no web push guide. OneSignal and Pusher Beams are listed [C3]                      | yes, native [S1]                                                         |
| LINE                             | **no** [K4]                                                                                                                                                | **yes**, LINE Messaging API provider [N5]                                                                                                                                     | **no** [M3]                                                                      | **no** [C3]                                                                        | **no** [S2]                                                              |
| Self-hosting                     | no                                                                                                                                                         | Community Edition is MIT open source. It needs MongoDB, Redis and 4 services (api, worker, ws, dashboard). The compose file is "not production-ready" as written [N1][N6][N7] | not found                                                                        | no                                                                                 | Enterprise only [S1]                                                     |
| Free-tier log retention          | 30 days [K1]                                                                                                                                               | activity log 24 h, feed 30 days [N1]                                                                                                                                          | not stated                                                                       | not stated                                                                         | 30 days [S1]                                                             |

### What the free tiers mean at Cadence's scale

- With Knock, MagicBell and SuprSend, every Notification that goes to the Feed **and** to email costs 2 units. So 10k units is about 5k such Notifications a month. Courier counts that as 1 send. On MagicBell's free tier of 1,000 deliveries, that is about 500 Notifications.
- Inside the $0–25 budget, every option means staying on a free tier and keeping the vendor's branding in our Feed. The only paid tier near the budget is Novu Pro at $30/month. Every other paid tier costs **4–10× the budget**.
- Courier's free plan has no paid overage. Moving to Business bills every send from the first one ($0.005 each), so 10k sends cost $50/month [C1].

## Lock-in

- **The Feed's data lives with the vendor.** The read/unread state and Notification history sit in their store, not in `data.db`. Free-tier retention is 30 days (Knock, Novu, SuprSend). Moving away later means exporting the history or losing it.
- **The recipient list has to be kept in sync.** Every user, with their email and any push tokens, has to be copied to the vendor as a "user" or "subscriber". That sends personal data to one more processor.
- **Workflows and templates** live in the vendor's dashboard. One exception is Novu's code-first framework, which keeps definitions in our repo (this repo-side detail wasn't checked further).
- **The client SDK and JWT auth** tie the UI to the vendor's components. Novu and MagicBell offer headless hooks, which make a later swap easier.
- Novu is the only option with an exit path to running it ourselves (MIT). But that adds MongoDB and Redis next to our single SQLite file, which goes against the spirit of ADR 0006.

## Building it ourselves

What the repo has today (read from the `live-run-through` branch, where these files live; the branch this note is committed on doesn't contain them):

- `app/lib/mailer.server.ts` defines `sendEmail(email, transport)`, which calls Postmark's HTTP API directly. It uses an `.outbox/` file transport when there's no token. Sending happens inline in the request, with no retry.
- `docs/adr/0006-one-sqlite-file-through-drizzle.md`: one SQLite file through `better-sqlite3` and Drizzle, one process, synchronous queries.
- `app/db/schema.ts` has about 22 tables in plain Drizzle. Adding two more is routine (`database-migrations` skill).
- The UI uses React 19, Tailwind, Radix and `lucide-react` (which has a `Bell` icon). `app/routes/settings.tsx` and `layout.app.tsx` already exist as homes for the preferences page and the bell.

Rough effort for one developer, assuming a loader-refreshed Feed (no real time, which #2 already accepts for v1):

| Piece                                     | Work                                                                                                                                                                           | Estimate                                                      |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| Schema                                    | `notifications` (recipient, event type, title, body, link, `readAt`, `createdAt`) and `notification_preferences` (user, event type, Channel, enabled), plus migration and seed | 0.5 day                                                       |
| `notify()` service                        | write the Feed row, look up preferences (money events always email), call `sendEmail`                                                                                          | 0.5–1 day                                                     |
| Feed UI                                   | bell with unread count in the layout loader, a list route, mark read / mark all read actions                                                                                   | 1–1.5 days                                                    |
| Preferences UI                            | event type × Channel grid in Settings                                                                                                                                          | 0.5–1 day                                                     |
| Tests                                     | integration tests per event and preference                                                                                                                                     | 0.5–1 day                                                     |
| **Subtotal (Feed + preferences + email)** |                                                                                                                                                                                | **~3–5 days**                                                 |
| Web push (optional)                       | VAPID keys, a service worker, a subscriptions table, the `web-push` npm library, dropping expired subscriptions (410). No vendor needed                                        | +1.5–2 days (estimate, not verified against the library docs) |
| LINE (optional)                           | LINE Official Account, Messaging API push, and **account linking** to get a LINE user ID, which is new personal data                                                           | +2–3 days, plus LINE's own message quotas [L1]                |
| Outbox and retries (optional)             | an outbox table and a worker loop. This is the same work whether we buy or build, because a vendor call made inline can fail too                                               | +1–2 days                                                     |

What we give up by building it ourselves: real-time updates, digests and batching, a delivery log or observability dashboard, and the web push and LINE plumbing. Each would have to be built if it's ever wanted.

## Input for the build-vs-buy decision (not the decision)

- **Cost.** Building costs $0 ongoing. Buying costs $0 only on a branded free tier, and the next step is $30 (Novu) or $100–250.
- **Data.** Building keeps all Notification data in `data.db` (ADR 0006) and sends no personal data to a new processor, which fits criterion (2) in #2.
- **What buying would get us.** A ready Feed with real-time updates, a preferences UI, digests, and Channel adapters. Real time is the only thing #2 says it would accept "if free". Knock, Novu and Courier give it on the free tier.
- **If buying, the best fit is Novu Cloud.** It is the only vendor with Postmark, web push and LINE, a React Feed with preferences on the free tier, the cheapest paid tier, and an MIT self-host escape hatch. The cost is a 5-workflow cap and 24-hour activity logs on the free tier, plus Novu branding.
- **Courier's counting is cheapest** when one Notification goes to several Channels (it counts as 1 send). But it has no LINE, no confirmed web push, and its pay-as-you-go plan bills from the first send.
- **A hybrid is possible:** keep the Feed and preferences in-house, and call a free web push library or the LINE API directly. Vendors save the most effort on _Channel plumbing_, which is also the part #2 marks optional.

## Not verified / caveats

- Courier: whether the in-app inbox counts as a send, and whether its free plan has branding or retention limits. The pricing page doesn't say [C1].
- MagicBell: branding, preferences gating, and overage on the free tier aren't on the pricing page. Self-hosting wasn't found.
- Novu: how "workflow runs" map to recipients and channels (one trigger to N subscribers is probably N runs, but this wasn't checked). Minimum self-host resources weren't found.
- Knock: no prebuilt React preferences component was confirmed (a hosted page exists). Web push only through OneSignal, not checked.
- SuprSend: the React SDK and Postmark specifically weren't checked. The "no LINE" finding comes from the channel enum in its docs and a vendor comparison page [S2].
- LINE pricing differs by country. Only Japan's figures were published on the page read (free plan: 200 messages/month) [L1]. Thailand and Taiwan weren't checked.
- The self-build estimates are judgment, not measured.

## Sources (all read 2026-12-10)

- [K1] Knock pricing: https://knock.app/pricing
- [K2] Knock React feed: https://docs.knock.app/in-app-ui/react/feed
- [K3] Knock preferences: https://docs.knock.app/preferences/overview
- [K4] Knock channel integrations: https://knock.app/integrations?type=channel and https://docs.knock.app/integrations/overview
- [N1] Novu pricing: https://novu.co/pricing
- [N2] Novu Inbox: https://docs.novu.co/platform/inbox/overview
- [N3] Novu email providers: https://docs.novu.co/platform/integrations/email
- [N4] Novu push providers: https://docs.novu.co/platform/integrations/push
- [N5] Novu chat providers: https://docs.novu.co/platform/integrations/chat
- [N6] Novu repo (licence): https://github.com/novuhq/novu
- [N7] Novu self-host with Docker: https://docs.novu.co/community/self-hosting-novu/deploy-with-docker
- [M1] MagicBell pricing: https://www.magicbell.com/pricing
- [M2] MagicBell React: https://www.magicbell.com/docs/libraries/magicbell-react
- [M3] MagicBell docs index (channels and providers): https://www.magicbell.com/docs
- [M4] MagicBell web push: https://www.magicbell.com/docs/channels/web_push
- [C1] Courier pricing: https://www.courier.com/pricing
- [C2] Courier Inbox: https://www.courier.com/docs/platform/inbox/inbox-overview
- [C3] Courier docs index (chat, push and preference pages): https://www.courier.com/docs/llms.txt
- [C4] Courier Postmark: https://www.courier.com/docs/external-integrations/email/postmark
- [S1] SuprSend pricing: https://www.suprsend.com/pricing
- [S2] SuprSend channels: https://docs.suprsend.com/docs/delivery-multi-channel and https://www.suprsend.com/compare/suprsend-vs-pushwoosh
- [L1] LINE Messaging API pricing: https://developers.line.biz/en/docs/messaging-api/pricing/
