# Togethere

Cars set off every day with empty seats while buses and shared cars are full. Togethere puts the two together: drivers post trips they are already making, riders going the same way ask for a seat, and they chat before they travel.

It is meant to take pressure off public transport, move more people in the cars already on the road, let drivers earn from seats that would sit empty, and help people meet others who travel their way. The driver sets one price per seat. Riders see it before they ask, and there is no bargaining.

Built for the AWS "Amplify Your Ideas" hackathon with the new AWS Amplify (Gen 3).

It is an installable web app: it can be added to a phone's home screen or a laptop's dock, and it opens without a connection (trips need one).

It works in any country. Place search answers from a built-in list first (about 25,000 places, including nearly 10,000 towns, villages and areas of Ghana), then adds streets, schools and landmarks from [Photon](https://photon.komoot.io), a free search over OpenStreetMap. What people type is sent there. The public server is for light use only; run your own copy and change `PHOTON` in `src/lib/geocode.ts` if you outgrow it. You can also drop a pin on the map. Every trip is priced in the currency its owner chooses.

## How a trip works

1. A driver adds a car and posts a trip: places, time, seats and the price of a seat.
2. A rider asks for a seat. That opens a private chat, so they can get to know each other, send pictures or their location, and choose a meeting point.
3. The driver says yes or no. A yes takes the seat and shares phone numbers and the number plate.
4. At pickup the rider reads out a four-digit code, and the driver checks them in.
5. The driver sets off, then marks the trip as arrived.

Plans change, so a driver can edit a trip until someone is in the car. Anyone who has a seat, or has asked for one, is told in their chat what changed and keeps the price they asked at. A trip that was cancelled, or that never left, can be posted again with a new time.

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

`scripts/check-rules.mjs` signs up four test users and tries to break the rules: naming your own price, reading someone else's chat, accepting your own request, taking a seat that has gone, changing someone else's trip, guessing at a boarding code. Run it against the local stack or preview, never production.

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
| Tables, access rules and trip logic | `migrations/` |
| Hosting and sign-in settings | `amplify.jsonc` |

There is no server code. The browser talks to Amplify's Data API as the signed-in user, and Postgres row level security decides which rows that user can read. Anything that changes a trip, a request or a seat is a Postgres function that locks the trip first, so two riders cannot both get the last seat.

| Data | Who can read it |
|---|---|
| Open trips | Anyone signed in |
| A seat request and its chat | That rider and that driver |
| Pictures in a chat | That rider and that driver. They are shrunk on the phone, lose any saved location, and are kept in the database |
| Phone number and plate | The two of them, once the driver says yes |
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
