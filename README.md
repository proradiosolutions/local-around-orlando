# Local Around Orlando — mobile app

A native iPhone + Android app for localaroundorlando.com. The app does **not** load web pages.
It has its own screens (Home, Directory, Events, Specials, business/event/special pages)
and reads data from the website through a small data feed, so anything published on the
directory shows up in the app automatically (within about 15 minutes).

```
lao-app/
├── feed/   Cloudflare Worker: reads Brilliant Directories, serves app data, sends push alerts
└── (root) Expo (React Native) app for the App Store and Google Play
```

## How data flows

1. Every 15 minutes the **feed** calls the Brilliant Directories API with your API key (kept secret on Cloudflare).
2. It keeps only **public** fields (business name, phone, address, hours, photos, events, specials, blog posts).
   Emails, passwords, tokens, billing data and inactive/sample listings are never sent to phones.
3. The **app** downloads that snapshot, keeps a copy for offline use, and refreshes when opened or pulled down.
4. When a new event or special is published, subscribed phones get a push notification
   (only between 8 AM and 9 PM Orlando time, filtered by the user's chosen area). On Friday mornings, subscribers get a weekend-picks alert.

What stays on the website (opened in an in-app browser sheet): claiming a listing, joining/upgrading,
sending a message or quote request, and writing reviews. Those flows rely on the website's accounts, payments and lead rules.

---

## Part 1 — Deploy the data feed (≈15 minutes)

You need a free Cloudflare account and Node.js 20+ on your computer.

```bash
cd feed
npm install
npx wrangler login
npx wrangler kv namespace create LAO        # copy the "id" it prints into wrangler.toml
npx wrangler secret put BD_API_KEY          # paste a BD API key (BD Admin → Developer Hub)
npx wrangler secret put ADMIN_TOKEN         # make up a long random password
npm test                                     # runs the feed test suite
npx wrangler deploy                          # prints your URL, e.g. https://lao-feed.<you>.workers.dev
```

**API key permissions.** In BD Admin → Developer Hub, create a separate key for the app with **read** access to:
Users (`/api/v2/user/get`), Data Posts (`/api/v2/data_posts/get`) and `/api/v2/list_professions/get`.

Load the data right away instead of waiting for the first 15-minute run:

```bash
curl -X POST https://lao-feed.<you>.workers.dev/v1/admin/refresh -H "Authorization: Bearer <ADMIN_TOKEN>"
curl https://lao-feed.<you>.workers.dev/v1/health
```

Send a one-off announcement to app users (optionally only one area):

```bash
curl -X POST https://lao-feed.<you>.workers.dev/v1/admin/notify \
  -H "Authorization: Bearer <ADMIN_TOKEN>" -H "Content-Type: application/json" \
  -d '{"title":"Holiday parade guide is live","body":"Every parade around Orlando this month","area":"Kissimmee"}'
```

Cloudflare's free plan covers this comfortably. The paid Workers plan ($5/mo) is only needed at very high traffic.

## Part 2 — Run the app on your phone

```bash
cd local-around-orlando
npm install
npx expo install --fix        # aligns package versions with the current Expo SDK
```

1. In `app.json`, set `extra.feedUrl` to your worker URL from Part 1.
2. `npm install -g eas-cli && eas login` (free Expo account), then `eas init`. This fills in `extra.eas.projectId`, which push notifications need.
3. `npx expo start` and scan the QR code with the Expo Go app to try it.
   Push notifications only work in a real build (step 3 below), not in Expo Go.

## Part 3 — Publish

The app is set up for **EAS Build**, which builds the iOS app in the cloud. You don't need a Mac.

**Identifiers** (already set): bundle id / package `com.localaroundorlando.app`, name "Local Around Orlando".
Change them in `app.json` before the first build if you want different ones. They can't be changed after publishing.

### Apple App Store
1. In App Store Connect → Apps → **+** → New App: iOS, name "Local Around Orlando", bundle id `com.localaroundorlando.app`, SKU `lao-ios`.
2. `eas build --platform ios --profile production`. EAS creates the certificates and the push key for you when it asks.
3. Copy the App Store Connect **Apple ID** of the app (App Information page) into `eas.json → submit.production.ios.ascAppId`.
4. `eas submit --platform ios --latest`. The build appears in TestFlight. Test it, then submit for review.
5. Store listing checklist:
   - Category: Travel or Lifestyle. Age rating: 4+.
   - Privacy policy URL: `https://www.localaroundorlando.com/about/privacy`. Add a short paragraph about the app: the app stores a push-notification token and area preference, and there is no tracking or ads SDK.
   - App Privacy questionnaire: **Data not collected**, except "Device ID → push token, not linked to identity, not used for tracking".
   - Screenshots: 6.9" iPhone (1320×2868) and 13" iPad if you keep tablet support (`supportsTablet` in app.json; set it to `false` to skip iPad screenshots).
   - Review notes: "Native local guide for Greater Orlando: directory, events and specials. Data comes from localaroundorlando.com. No login required."

### Google Play
1. Play Console → Create app "Local Around Orlando".
2. Push on Android needs Firebase: create a Firebase project, add the Android app `com.localaroundorlando.app`, then run
   `eas credentials` → Android → Push Notifications → upload the **FCM V1 service-account key**.
3. `eas build --platform android --profile production` (creates an .aab).
4. The first upload must be done by hand in Play Console (Testing → Internal testing). After that, `eas submit --platform android --latest` works.
   For that you need a Google Cloud service-account JSON with Play access; see the "eas submit" docs.
5. Complete Data safety (same answers as Apple), content rating, target audience 13+, store listing graphics (512×512 icon is `assets/icon.png` resized, plus a 1024×500 feature graphic).

### Updating the app later
- **Content** (businesses, events, specials) updates on its own from the website. You never need a new app build for it.
- **App changes**: bump `version` in `app.json`, then build and submit again. `autoIncrement` handles build numbers.

---

## Developer notes
- Plan → badge mapping is in `feed/src/transform.ts` (`tierFor`): 3 = Category Partner, 2/6 = Featured, 1 = Basic, 7 = Unclaimed.
  The same order (Partner → Featured → Basic) sorts listings in the app, matching the website.
- Areas: `AREAS` in `feed/src/transform.ts`. Add a town there and it appears in the app's area picker.
- Post type ids: events 8, coupons/specials 7, blog 14 (`feed/src/bd.ts`).
- `src/types.ts` is a copy of `feed/src/types.ts`. Keep them in sync.
- Brand colours (from the icon): navy `#01072C`, teal `#11E8C0`, coral `#FD5D4B`, plus the site's blue `#0B5FC4` and gold `#FFC53D`.
