# Notification Channel costs and requirements

**Question.** For each candidate Channel (Postmark email, browser Web Push, LINE Messaging API, Telegram Bot API) that Cadence could use for event-triggered Notifications: what does each message cost, how big is the free quota at small scale, what personal data and setup does each recipient need, what are the reach and limits, and what must the server do to send?

**Date read:** all sources read on 2026-12-10. This includes every pricing page.

**Scope.** These are facts only. This note does not choose Channels for v1. Prices are as published. Currency conversions were not checked against a primary source and are omitted.

## Summary

| Channel | Cost per message | Free quota | Recipient data needed | Reach and limits | Server work |
| --- | --- | --- | --- | --- | --- |
| Email (Postmark) | Free tier: $0, no overage. Basic $15/mo; overage $1.80 per 1,000 | 100 emails/mo (Developer) | Email address only, which Cadence already collects | Any inbox. 50 recipients per message, 10 MB per message. Before account approval, sends only to verified domains | Already built: `POST /email`. Needs a verified sender signature or domain (DKIM, Return-Path) and account approval |
| Web Push (VAPID) | $0. No vendor publishes a per-message fee (see Could not verify) | No quota is published | A per-device subscription: endpoint URL plus `p256dh` and `auth` keys. No PII | Chrome 42+, Edge 17+, Firefox 44+, Safari 16 on macOS 13+. iOS/iPadOS 16.4+ only for Home Screen web apps. Payload of 4096 bytes or less is always accepted. Prompt needs a user gesture | Service worker, VAPID key pair, ES256 JWT, aes128gcm encryption, POST with TTL. Drop expired subscriptions (404/410) |
| LINE (Thailand) | Free plan has no paid overage. Basic THB 0.1/msg, Pro THB 0.06/msg over quota (ex 7% VAT) | Free: 300/mo. Basic THB 1,280/mo: 15,000. Pro THB 1,780/mo: 35,000 | LINE `userId`. The user must add the Official Account as a friend; account linking maps it to a Cadence user | Push, multicast, broadcast and narrowcast count toward the quota; reply does not. Multicast: 500 IDs/request. Push 2,000 req/s | Channel access token, webhook (follow and accountLink events), link token, nonce, `POST /v2/bot/message/push` |
| LINE (Japan) | Communication and Light plans can't buy extra messages. Standard: about ¥3/msg over quota (ex tax), lower at higher volume | Communication ¥0: 200/mo. Light ¥5,000: 5,000. Standard ¥15,000: 30,000 | Same as Thailand | Same as Thailand | Same as Thailand |
| Telegram (fallback) | $0. Paid broadcasts (0.1 Stars/msg) apply only above 30 msg/s | Free within rate limits | `chat_id`. The user must message the bot first, for example with `/start` from a deep link | About 1 msg/s per chat; about 30 msg/s bulk. TH/JP reach not verified | Bot token from @BotFather, a handler for `/start <payload>`, `sendMessage` |

## 1. Email via Postmark

**Existing integration.** `app/lib/mailer.server.ts` posts to `https://api.postmarkapp.com/email` with `X-Postmark-Server-Token`, a `TextBody` and `MessageStream: "outbound"`, from `Cadence <hello@cadence.dev>`. Without `POSTMARK_SERVER_TOKEN` it writes each message as JSON to `.outbox/`. Note: this file exists on `upstream/live-run-through`, not on this repo's `main` (initial commit 7f5c20f).

**Pricing** ([postmarkapp.com/pricing](https://postmarkapp.com/pricing), read 2026-12-10)

| Plan | Monthly price | Included | Overage |
| --- | --- | --- | --- |
| Free (Developer) | $0.00 | 100 emails/mo | "No overages allowed in this plan"; the plan "doesn't expire" |
| Basic | $15.00 | 10,000 emails/mo | $1.80 per 1,000 |
| Pro | $16.50 | 10,000 emails/mo | $1.30 per 1,000 |
| Platform | $18.00 | 10,000 emails/mo | $1.20 per 1,000 |

- **Streams.** The pricing page does not price transactional and broadcast streams separately. Its FAQ says bulk email goes through separate transactional and broadcast streams ([pricing](https://postmarkapp.com/pricing)).
- **Stream types.**
  - Transactional streams are for "one-to-one" email triggered by user actions, such as password resets and receipts.
  - Broadcast streams are for one-to-many sends, such as announcements and newsletters, and run on separate infrastructure.
  - A send without a `MessageStream` uses the server's default transactional stream ([message streams](https://postmarkapp.com/support/article/1207-how-to-create-and-send-through-message-streams); [send API](https://postmarkapp.com/developer/user-guide/send-email-with-api)).
  - Cadence's event-triggered Notifications fit the transactional `outbound` stream that the Refund email already uses.
- **Sender requirements.**
  - The From address must be "a registered and confirmed sender signature"; otherwise the API returns HTTP 422 ([send API](https://postmarkapp.com/developer/user-guide/send-email-with-api)).
  - Domain verification allows sending "from any email address on a particular domain." It uses a DKIM TXT record and a Return-Path CNAME. The CNAME hostname defaults to `pm_bounces` and points to `pm.mtasv.net`. Verification can take up to 48 hours.
  - A verified DKIM record means Postmark DKIM-signs the mail; a verified Return-Path gives SPF alignment ([verify a domain](https://postmarkapp.com/support/article/1046-how-do-i-verify-a-domain)).
- **Account approval.**
  - Until approval, "you won't be able to send to any email address outside the domains you've added and verified."
  - Only the Account Owner can request approval. The review takes "less than 24 hours on weekdays" ([account approval](https://postmarkapp.com/support/article/1084-how-does-the-account-approval-process-work)).
- **Recipient data.** An email address, which Cadence already collects.
- **Limits.**
  - 50 recipients per message (To, Cc and Bcc combined).
  - `TextBody` up to 5 MB; whole message up to 10 MB.
  - Batch endpoint: 500 messages per call ([send API](https://postmarkapp.com/developer/user-guide/send-email-with-api)).
- **Server work.** `POST https://api.postmarkapp.com/email` with the `X-Postmark-Server-Token` header. Cadence already does this.

## 2. Browser Web Push (VAPID)

- **Cost.** The protocol RFCs, MDN, web.dev and the WebKit posts below state no per-message fee. Push services are run by browser vendors; Apple's endpoints are on `*.push.apple.com` ([WebKit: Meet Web Push](https://webkit.org/blog/12945/meet-web-push/)). No Apple Developer Program membership is required ([WebKit macOS](https://webkit.org/blog/12945/meet-web-push/), [WebKit iOS 16.4](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)). An explicit "free" statement or pricing from Google or Mozilla was not found; see Could not verify.
- **Protocol.**
  - The app needs an active service worker, which calls `PushManager.subscribe()`. The returned `PushSubscription` carries "an endpoint and the encryption key needed for sending data."
  - Messages arrive at the service worker's `push` handler.
  - The endpoint is a "capability URL" that "needs to be kept secret" ([MDN Push API](https://developer.mozilla.org/en-US/docs/Web/API/Push_API)).
  - Delivery follows [RFC 8030](https://www.rfc-editor.org/rfc/rfc8030.html). The server identifies itself with VAPID ([RFC 8292](https://www.rfc-editor.org/rfc/rfc8292.html)). The payload is encrypted with aes128gcm ([RFC 8291](https://www.rfc-editor.org/rfc/rfc8291.html)).
- **Browser and OS support.** Version data for `PushManager.subscribe` comes from MDN browser-compat-data ([BCD PushManager.json](https://github.com/mdn/browser-compat-data/blob/main/api/PushManager.json)).
  - Chrome 42+ and Edge 17+ require `applicationServerKey`.
  - Firefox 44+. From Firefox 72, `subscribe()` works only in response to a user gesture.
  - Firefox Android 48+. From version 79, it also needs a user gesture.
  - Safari 16 on macOS Ventura or later ([WebKit](https://webkit.org/blog/12945/meet-web-push/)).
  - iOS/iPadOS 16.4+, only for web apps added to the Home Screen. The manifest must set `display` to `standalone` or `fullscreen`. The permission request must come from a direct user interaction ([WebKit iOS 16.4](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)).
  - MDN marks the Push API "Widely available … since March 2023" ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Push_API)).
  - Secure context (HTTPS) only ([MDN subscribe](https://developer.mozilla.org/en-US/docs/Web/API/PushManager/subscribe)).
- **Permission and visibility.**
  - "`subscribe()` calls should be done in response to a user gesture" ([MDN subscribe](https://developer.mozilla.org/en-US/docs/Web/API/PushManager/subscribe)).
  - Safari requires `userVisibleOnly: true` and a visible notification for every push. Violations get the subscription revoked ([WebKit](https://webkit.org/blog/12945/meet-web-push/)).
  - In Chrome and Edge, `subscribe()` rejects unless `userVisibleOnly` is `true` ([MDN subscribe](https://developer.mozilla.org/en-US/docs/Web/API/PushManager/subscribe)).
- **Payload limit.** A push service "MUST NOT return a 413" for a body of 4096 bytes or less ([RFC 8030 §7.2](https://www.rfc-editor.org/rfc/rfc8030.html)). After encryption overhead, that leaves at most 3993 octets of plaintext ([RFC 8291](https://www.rfc-editor.org/rfc/rfc8291.html)).
- **Expiry.**
  - `pushsubscriptionchange` fires when a subscription "has been invalidated, or is about to be invalidated (e.g., when a push service sets an expiration time)" ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Push_API)).
  - 404 signals an expired subscription ([RFC 8030](https://www.rfc-editor.org/rfc/rfc8030.html)).
  - web.dev says to delete the subscription on 404 and 410 ([web.dev](https://web.dev/articles/push-notifications-web-push-protocol)). RFC 8030 itself defines 410 as a push-receipt failure, not as an expired subscription; see Could not verify.
- **What the server stores.** One row per device: `endpoint`, `p256dh` (a P-256 ECDH public key) and `auth` (an authentication secret) ([MDN getKey](https://developer.mozilla.org/en-US/docs/Web/API/PushSubscription/getKey)). The server also keeps one VAPID key pair. No new PII is needed, but the endpoint should be treated as a secret.
- **What the server does.**
  1. Signs an ES256 JWT with `aud` set to the push resource origin, `exp` at most 24 hours ahead, and an optional `sub` of the form `mailto:` or `https:`.
  2. Sends it as `Authorization: vapid t=<jwt>, k=<public key>` ([RFC 8292](https://www.rfc-editor.org/rfc/rfc8292.html)).
  3. Encrypts the payload with aes128gcm using `p256dh` and `auth` ([RFC 8291](https://www.rfc-editor.org/rfc/rfc8291.html)).
  4. POSTs to the endpoint with the required `TTL` header and the optional `Urgency` and `Topic` headers ([RFC 8030 §5](https://www.rfc-editor.org/rfc/rfc8030.html)).
  5. Treats 201 as accepted. On 429, it honours `Retry-After`. On 404 or 410, it drops the subscription ([web.dev](https://web.dev/articles/push-notifications-web-push-protocol)).
  - The web.dev article shows the older `aesgcm` encoding and `WebPush` auth scheme. The RFCs specify `aes128gcm` and `vapid`.

## 3. LINE Messaging API

**Thailand plans** ([lineforbusiness.com/th](https://lineforbusiness.com/th/service/line-oa-features/broadcast-message), read 2026-12-10; fees exclude 7% VAT)

| Plan | Monthly fee | Free messages/mo | Additional message |
| --- | --- | --- | --- |
| Free (ฟรี) | — | 300 | — (not available) |
| Basic (เบสิก) | THB 1,280 | 15,000 | THB 0.1 |
| Pro (โปร) | THB 1,780 | 35,000 | THB 0.06 |

**Japan plans** ([lycbiz.com/jp plan page](https://www.lycbiz.com/jp/service/line-official-account/plan/), read 2026-12-10; fees exclude tax and are expressed as monthly amounts)

| Plan | Monthly fee | Free messages/mo | Additional message |
| --- | --- | --- | --- |
| Communication (コミュニケーション) | ¥0 | 200 | Not allowed |
| Light (ライト) | ¥5,000 | 5,000 | Not allowed |
| Standard (スタンダード) | ¥15,000 | 30,000 | "~¥3/通", varies by volume |

- **Japan plan notes.**
  - New accounts start on the Communication plan.
  - Only Standard can buy additional messages, and only after setting a cap on them.
  - The page says the additional-message rates were revised on 2026-10-01. The tiered rates are published only as an image ([JP plan page](https://www.lycbiz.com/jp/service/line-official-account/plan/)).
  - The developer pricing page matches these plan figures ([LINE pricing](https://developers.line.biz/en/docs/messaging-api/pricing/)).
- **What counts toward the quota.**
  - Push, multicast, broadcast and narrowcast messages count. "Reply messages" are listed as not counted.
  - The count is "the number of people you send a message to." Sends to blocked users or nonexistent IDs are not counted ([LINE pricing](https://developers.line.biz/en/docs/messaging-api/pricing/)).
  - A reply token "must be used within one minute" of the webhook, so replies can't carry event-triggered Notifications ([API reference](https://developers.line.biz/en/reference/messaging-api/)).
  - Exceeding the free messages returns `429` ([API reference](https://developers.line.biz/en/reference/messaging-api/)).
- **Getting a userId.**
  - Push works only to users who added the Official Account as a friend, or who messaged it within the last 7 days.
  - Push to a user who blocked the account, deleted their LINE account, or isn't a friend returns `200`, but the message is not delivered ([API reference: push](https://developers.line.biz/en/reference/messaging-api/)).
  - The `follow` webhook event fires when a user adds the account as a friend or unblocks it ([API reference: follow event](https://developers.line.biz/en/reference/messaging-api/)).
- **Account linking.** The user must already be a friend, and no LINE Login channel is needed ([linking accounts](https://developers.line.biz/en/docs/messaging-api/linking-accounts/)).
  1. The server calls `POST /v2/bot/user/{userId}/linkToken`. The token is single-use and valid for 10 minutes.
  2. The bot sends the user a URL on Cadence that carries the token.
  3. The user logs in to Cadence.
  4. The server stores a nonce tied to the Cadence user. The nonce must be 10–255 characters, unpredictable and single-use; at least 128 bits, Base64-encoded, is recommended.
  5. The server redirects to `https://access.line.me/dialog/bot/accountLink?linkToken=…&nonce=…`.
  6. An `accountLink` webhook event arrives with `result: ok` plus the userId and nonce, and the server maps them.
  7. Users must be able to unlink at any time and be told so at linking.
- **LINE Login option.**
  - A LINE Login channel can show an "add friend option" through `bot_prompt` (`normal` or `aggressive`).
  - The callback receives `friendship_status_changed`.
  - The Login channel and the Messaging API channel must be under the same provider, with one Official Account per Login channel ([link a bot](https://developers.line.biz/en/docs/line-login/link-a-bot/)).
  - That page doesn't confirm whether the LINE Login userId equals the Messaging API userId; see Could not verify.
- **Recipient data.** A LINE `userId`, which is a new identifier but not one the user types in. The user also has to take a friend-add action. Cadence doesn't need email or a phone number for this.
- **Rate limits.** All limits are per channel and use a token bucket ([API reference: rate limits](https://developers.line.biz/en/reference/messaging-api/)).
  - Push and reply: 2,000 requests/s.
  - Multicast: 200 requests/s, up to 500 user IDs per request.
  - Broadcast and narrowcast: 60 requests/hour.
  - Up to 5 message objects per request.
  - Text messages: up to 5,000 characters.
- **Server work.**
  - Create a Messaging API channel and get a channel access token.
  - Run an HTTPS webhook that verifies signatures and handles `follow`, `unfollow` and `accountLink` events.
  - Implement the account-linking flow.
  - Send with `POST https://api.line.me/v2/bot/message/push` (optionally with an `X-Line-Retry-Key` header).

## 4. Telegram Bot API (fallback note)

- **Cost.** By default, bots "are able to message their users at no cost." Paid broadcasts cost 0.1 Stars per delivered message above the free 30 msg/s. They are available only to bots holding at least 100,000 Stars with at least 100,000 MAU ([Bots FAQ](https://core.telegram.org/bots/faq)). The platform is "free for both users and developers" ([Bots intro](https://core.telegram.org/bots)).
- **Rate limits.**
  - Single chat: "avoid sending more than one message per second."
  - Groups: 20 messages/min.
  - Bulk sending: about 30 messages/s.
  - Exceeding these returns 429 ([Bots FAQ](https://core.telegram.org/bots/faq)).
- **Recipient setup.**
  - "Bots can't start conversations with users. A user must … send them a message first" ([Bots intro](https://core.telegram.org/bots)).
  - Linking uses a deep link, `https://t.me/<bot>?start=<payload>`. The payload allows `A-Z a-z 0-9 _ -` and up to 64 characters. The bot receives it as `/start <payload>` ([Bot features: deep linking](https://core.telegram.org/bots/features)).
  - The server stores the `chat_id` from that update.
- **Server work.** Create a bot with @BotFather to get a token. Receive updates by webhook or polling, map the start payload to a Cadence user, then call `sendMessage` with `chat_id` ([Bot API](https://core.telegram.org/bots/api)).
- **Reach in Thailand and Japan.** Not verified; no primary source was consulted.

## Could not verify

1. **Web Push price.** No browser vendor page states an explicit "no charge" for their push service (FCM for Chrome/Edge, Mozilla autopush, Apple). The $0 figure comes only from the absence of any pricing in the specs, MDN, web.dev and the WebKit posts.
2. **Web Push 410 meaning.** RFC 8030 defines 410 only for push receipts. That push services return 410 for unsubscribed endpoints comes from web.dev, not from vendor push-service docs.
3. **Web Push subscription lifetime.** No source gives a concrete expiry period; it depends on each push service.
4. **Web Push in Safari on iOS outside the Home Screen.** It is not supported according to WebKit. The current status in the EU was not checked.
5. **LINE Japan additional-message tiers.** The rates after the 2026-10-01 revision exist only as an image on the JP plan page. Only "~¥3/通" was verified as text.
6. **LINE across countries.** Not checked: whether one Official Account can serve both Thai and Japanese students, and which country's plan applies, given that plans are country-specific.
7. **LINE Login userId.** Whether it equals the Messaging API userId under the same provider is not stated on the page read.
8. **LINE Thailand counting rules.** The Thailand pricing page was read only for prices. Counting rules come from the global developer pricing doc.
9. **Telegram reach.** Usage in Thailand and Japan is unverified.
10. **Budget comparison.** THB and JPY prices were not converted to USD, because no primary FX source was used.
11. **Postmark stream limits.** The per-plan message-stream limits are in a pricing feature table whose layout could not be read reliably.

## Sources (all read 2026-12-10)

- Postmark pricing: https://postmarkapp.com/pricing
- Postmark send API: https://postmarkapp.com/developer/user-guide/send-email-with-api
- Postmark verify a domain: https://postmarkapp.com/support/article/1046-how-do-i-verify-a-domain
- Postmark account approval: https://postmarkapp.com/support/article/1084-how-does-the-account-approval-process-work
- Postmark message streams: https://postmarkapp.com/support/article/1207-how-to-create-and-send-through-message-streams
- MDN Push API: https://developer.mozilla.org/en-US/docs/Web/API/Push_API
- MDN PushManager.subscribe: https://developer.mozilla.org/en-US/docs/Web/API/PushManager/subscribe
- MDN PushSubscription.getKey: https://developer.mozilla.org/en-US/docs/Web/API/PushSubscription/getKey
- MDN browser-compat-data: https://github.com/mdn/browser-compat-data/blob/main/api/PushManager.json
- WebKit, Meet Web Push: https://webkit.org/blog/12945/meet-web-push/
- WebKit, Web Push for Web Apps on iOS and iPadOS: https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
- web.dev, Web Push Protocol: https://web.dev/articles/push-notifications-web-push-protocol
- RFC 8030: https://www.rfc-editor.org/rfc/rfc8030.html
- RFC 8291: https://www.rfc-editor.org/rfc/rfc8291.html
- RFC 8292: https://www.rfc-editor.org/rfc/rfc8292.html
- LINE Messaging API pricing: https://developers.line.biz/en/docs/messaging-api/pricing/
- LINE Messaging API reference: https://developers.line.biz/en/reference/messaging-api/ (Markdown copy: https://developers.line.biz/en/reference/messaging-api/index.html.md)
- LINE linking accounts: https://developers.line.biz/en/docs/messaging-api/linking-accounts/
- LINE Login, link a bot: https://developers.line.biz/en/docs/line-login/link-a-bot/
- LINE for Business Thailand: https://lineforbusiness.com/th/service/line-oa-features/broadcast-message
- LY Corporation Japan plans: https://www.lycbiz.com/jp/service/line-official-account/plan/
- Telegram Bots intro: https://core.telegram.org/bots
- Telegram Bots FAQ: https://core.telegram.org/bots/faq
- Telegram bot features (deep linking): https://core.telegram.org/bots/features
- Telegram Bot API: https://core.telegram.org/bots/api
