# Togethere

Share a car, anywhere. Car owners post trips they are already making, commuters offer a price for a seat, and both sides agree before anyone sets off.

Bargaining is the heart of it, so the app draws it as two people closing a gap. The rider sits on the left at their offer, the car owner on the right at theirs, and every answer brings them closer until they agree. A marker shows an even split of the trip's cost.

Built for the AWS "Amplify Your Ideas" hackathon with the new AWS Amplify (Gen 3).

It is an installable web app: it can be added to a phone's home screen or a laptop's dock, and it opens without a connection (trips need one).

It works in any country. Place search answers from a built-in list first (about 25,000 places, including nearly 10,000 towns, villages and areas of Ghana), then adds streets, schools and landmarks from [Photon](https://photon.komoot.io), a free search over OpenStreetMap. What people type is sent there. The public server is for light use only; run your own copy and change `PHOTON` in `src/lib/geocode.ts` if you outgrow it. You can also drop a pin on the map. Every trip is priced in the currency its owner chooses.

## How a trip works

1. A driver adds a car and posts a trip: places, time, seats, asking price, and optionally what the trip costs.
2. A rider drags to a price and offers it. The two sides take turns to accept, counter or decline.
3. Agreeing takes the seat and opens chat, phone numbers and the number plate.
4. At pickup the rider reads out a four-digit code, and the driver checks them in.
5. The driver sets off, then marks the trip as arrived.

**Trying it alone?** There are no sample trips or simulated people: the app shows only what real accounts have posted. Make two accounts, one with a car and one without, and open them in two different browsers.

## Run it on your computer

You need Node.js 22.12+, Docker (running) and the latest [AWS CLI v2](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html).

```bash
npm install
aws amplifygen3 local run
```

That starts Postgres, sign-in and the Data API in Docker, applies `migrations/`, and opens the app on the address it prints.

## Deploy

```bash
aws login
aws amplifygen3 app get --app togethere   # should say the app is not found the first time
aws amplifygen3 deploy                    # preview
aws amplifygen3 deploy --env production   # after you have checked preview
```

The app name in `amplify.jsonc` becomes the web address. Change `name` if you want another one.

## Check the rules

`scripts/check-rules.mjs` signs up four test users and tries to break the rules: reading another rider's price, accepting your own offer, taking a seat that has gone, guessing at a boarding code. Run it against the local stack or preview, never production.

```bash
AMPLIFY_BACKEND_URL=<address> AMPLIFY_BACKEND_PUBLISHABLE_KEY=<key> \
CHECK_LOGIN_PASSWORD=<throwaway password> node scripts/check-rules.mjs
```

It prints each test user. Remove them afterwards with `aws amplifygen3 local backend user delete --email <email> --yes`.

## How it is built

| Part | Where |
|---|---|
| Web app: React, Vite, TypeScript | `src/` |
| The landing page and its motion | `src/pages/Landing.tsx`, `src/components/MapTrip.tsx` |
| Loading animation and first-visit intro | `src/components/Loader.tsx`, `src/components/Splash.tsx` |
| Installing and offline | `public/manifest.webmanifest`, `public/sw.js`, `src/lib/install.tsx` |
| The opening shot and its camera move | `src/components/Dusk.tsx` |
| The cars: colour and shape read from what the owner typed | `src/lib/car.ts`, `src/components/Car.tsx` |
| First-time tour | `src/components/Tour.tsx` |
| Step-by-step forms: joining, posting, boarding codes | `src/components/Flow.tsx` |
| Place search | `src/components/PlaceInput.tsx`, `src/lib/places.ts`, `src/lib/geocode.ts` |
| The bargaining line | `src/components/MeetLine.tsx` |
| Tables, access rules and trip logic | `migrations/` |
| Hosting and sign-in settings | `amplify.jsonc` |

There is no server code. The browser talks to Amplify's Data API as the signed-in user, and Postgres row level security decides which rows that user can read. Anything that changes a trip, an offer or a seat is a Postgres function that locks the trip first, so two riders cannot both get the last seat.

| Data | Who can read it |
|---|---|
| Open trips | Anyone signed in |
| An offer and its history | That rider and that driver |
| Phone number, plate, chat | The two people who agreed |
| Boarding code | The rider only |

## Known limits

- Riders pay drivers directly. The app takes no payments and does not check licences or identity.
- Screens refresh every few seconds, because Amplify Gen 3 has no live subscriptions yet. They stop after five minutes without a touch, so an open tab does not keep the free backend awake.
- `npm audit` reports an issue in the phone-number sign-in of `better-auth`, which Amplify's SDK brings in. Togethere uses email and password only and leaves that feature off.
- Departure times show in the time zone of the device you are reading on.
- The interface is in English only.
- Place pins are approximate town centres. Drivers can move them on the map.

Set in [Mona Sans](https://github.com/github/mona-sans); currency signs it lacks come from [Archivo](https://github.com/Omnibus-Type/Archivo). Both are under the SIL Open Font License.

The photos are by [Kylo](https://unsplash.com/@kylo8), [Annie Williams](https://unsplash.com/@annietheby) and [Tobias Nii Kwatei Quartey](https://unsplash.com/@kingtobie), recoloured, under the [Unsplash License](https://unsplash.com/license). The phone frame in `src/stageshow` is from [Stageshow](https://github.com/benjitaylor/skills) by Benji Taylor, MIT. The dotted maps use Natural Earth coastlines and borders. Place names and positions are from [Who's On First](https://whosonfirst.org/docs/licenses) and [GeoNames](https://www.geonames.org), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Map data © OpenStreetMap contributors. Code under the [MIT License](LICENSE).
