// Checks who can see and change what, as real users through the Data API.
// Creates four test users. Run it against the local stack or preview, never
// production, and delete the users it prints afterwards. See README.md.
import { createClientFromEnv } from '@aws-amplifygen3/backend-client-js'

const password = process.env.CHECK_LOGIN_PASSWORD
if (!password) throw new Error('Set CHECK_LOGIN_PASSWORD to a throwaway password.')

let failed = 0
const check = (name, ok, extra = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${ok ? '' : `  ${extra}`}`)
}
const must = (r) => { if (r.error) throw new Error(`${r.error.code}: ${r.error.message}`); return r.data }

async function user(name, car) {
  const b = createClientFromEnv()
  const email = `check-${name.toLowerCase()}-${Date.now()}@example.com`
  console.log('test user:', email)
  must(await b.auth.signUp.email({ email, password, name }))
  must(await b.auth.signIn.email({ email, password }))
  must(await b.from('profiles').insert({ full_name: `${name} Test`, phone: '+233200000000', ...car }))
  return b
}

const driver = await user('Driver', { car: 'Blue Toyota Vitz', plate: 'GT 1234-26' })
const ama = await user('Ama')
const kofi = await user('Kofi')
const outsider = await user('Esi')
const anon = createClientFromEnv()

const post = (b, over = {}) => b.rpc('post_trip', {
  p_origin: 'KNUST', p_destination: 'Accra', p_origin_lat: 6.6745, p_origin_lng: -1.5716,
  p_dest_lat: 5.6037, p_dest_lng: -0.187, p_departs_at: new Date(Date.now() + 864e5).toISOString(),
  p_seats: 2, p_asking_price: 120, p_currency: 'GHS', p_trip_cost: 240, ...over })
const offer = (b, trip, seats, price) => b.rpc('make_offer', { p_trip: trip, p_seats: seats, p_price: price })
const answer = (b, id, a, price = null) => b.rpc('answer_offer', { p_request: id, p_answer: a, p_price: price })
const one = async (b, table, col, id) => (await b.from(table).select('*').eq(col, id)).data?.[0]

check('no car, no posting', (await post(ama)).error)
check('departure in the past is refused', (await post(driver, { p_departs_at: '2020-01-01T00:00:00Z' })).error)
check('a made-up currency is refused', (await post(driver, { p_currency: 'cedis' })).error)
const trip = must(await post(driver))
check('signed-in users see an open trip', !!(await one(ama, 'trips', 'id', trip)))
check('signed-out visitors see no trips', !(await anon.from('trips').select('id')).data?.length)
check('a trip cannot be edited directly', (await driver.from('trips').update({ seats_taken: 0 }).eq('id', trip)).error)
check('driver cannot ride on own trip', (await offer(driver, trip, 1, 100)).error)

const r1 = must(await offer(ama, trip, 1, 80))
check('a second live offer is refused', (await offer(ama, trip, 1, 90)).error)
check('rider cannot accept their own offer', (await answer(ama, r1, 'accept')).error)
check('an outsider cannot answer', (await answer(outsider, r1, 'accept')).error)
check('an outsider cannot see the offer', !(await one(outsider, 'seat_requests', 'id', r1)))
check('another rider cannot see the price', !(await one(kofi, 'offers', 'request_id', r1)))
must(await answer(driver, r1, 'counter', 100))
check('driver cannot accept their own counter', (await answer(driver, r1, 'accept')).error)
check('no contacts before agreeing', !(await ama.rpc('trip_contacts', { p_request: r1 })).data?.length)
check('no chat before agreeing', (await ama.from('messages').insert({ request_id: r1, body: 'hi' })).error)
must(await answer(ama, r1, 'accept'))
check('agreed at the last price', Number((await one(ama, 'seat_requests', 'id', r1)).price) === 100)
check('one seat is taken', (await one(driver, 'trips', 'id', trip)).seats_taken === 1)
check('rider now gets the plate', (await ama.rpc('trip_contacts', { p_request: r1 })).data?.[0]?.plate === 'GT 1234-26')
check('outsider gets no contacts', !(await outsider.rpc('trip_contacts', { p_request: r1 })).data?.length)

// Two riders race for the last seat.
const [rk, re] = [must(await offer(kofi, trip, 1, 110)), must(await offer(outsider, trip, 1, 115))]
const race = await Promise.all([answer(driver, rk, 'accept'), answer(driver, re, 'accept')])
check('only one of two riders gets the last seat', race.filter((x) => !x.error).length === 1)
check('seats never exceed the car', (await one(driver, 'trips', 'id', trip)).seats_taken === 2)

must(await ama.from('messages').insert({ request_id: r1, body: 'At the main gate' }))
check('driver reads the chat', (await one(driver, 'messages', 'request_id', r1))?.body === 'At the main gate')
check('others cannot read the chat', !(await one(kofi, 'messages', 'request_id', r1)))

const code = (await ama.from('boarding_codes').select('code').eq('request_id', r1)).data[0].code
check('driver cannot read the boarding code', !(await driver.from('boarding_codes').select('code').eq('request_id', r1)).data?.length)
check('cannot set off with nobody checked in', (await driver.rpc('move_trip', { p_trip: trip, p_to: 'departed' })).error)
const wrong = code === '0000' ? '1111' : '0000'
check('a wrong code is refused', (await driver.rpc('board_rider', { p_request: r1, p_code: wrong })).data === false)
check('the right code checks the rider in', (await driver.rpc('board_rider', { p_request: r1, p_code: code })).data === true)
check('a checked-in rider cannot drop the seat', (await ama.rpc('leave_trip', { p_request: r1 })).error)
check('a rider cannot move the trip', (await ama.rpc('move_trip', { p_trip: trip, p_to: 'departed' })).error)
must(await driver.rpc('move_trip', { p_trip: trip, p_to: 'departed' }))
must(await driver.rpc('move_trip', { p_trip: trip, p_to: 'completed' }))
check('contacts close when the trip ends', !(await ama.rpc('trip_contacts', { p_request: r1 })).data?.length)

const t2 = must(await post(driver))
const r2 = must(await offer(ama, t2, 2, 120))
must(await answer(driver, r2, 'accept'))
must(await ama.rpc('leave_trip', { p_request: r2 }))
check('leaving gives the seats back', (await one(driver, 'trips', 'id', t2)).seats_taken === 0)
check('and the rider can offer again', !(await offer(ama, t2, 1, 100)).error)
must(await driver.rpc('move_trip', { p_trip: t2, p_to: 'cancelled' }))
check('cancelling closes open offers', !(await ama.from('seat_requests').select('id').eq('trip_id', t2).eq('status', 'negotiating')).data.length)

// What someone sees before joining: real trips, no names or notes.
const t3 = must(await post(driver))
const visitor = createClientFromEnv()
const shown = await visitor.rpc('next_trips')
check('visitors see the next trips', !shown.error && shown.data.length > 0, shown.error?.message)
check('and nothing that identifies anyone', shown.data?.every((t) => Object.keys(t).sort().join() === 'asking_price,car,currency,departs_at,destination,origin,seats_free'))
check('visitors cannot read trips directly', !(await visitor.from('trips').select('*')).data?.length)
must(await driver.rpc('move_trip', { p_trip: t3, p_to: 'cancelled' }))

console.log(failed ? `\n${failed} failed` : '\nAll checks passed')
process.exit(failed ? 1 : 0)
