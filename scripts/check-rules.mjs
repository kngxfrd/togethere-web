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
  p_seats: 2, p_price: 80, p_currency: 'GHS', ...over })
const ask = (b, trip, seats = 1, message = null) => b.rpc('request_seat', { p_trip: trip, p_seats: seats, p_message: message })
const answer = (b, id, yes) => b.rpc('answer_request', { p_request: id, p_accept: yes })
const one = async (b, table, col, id) => (await b.from(table).select('*').eq(col, id)).data?.[0]

check('no car, no posting', (await post(ama)).error)
check('departure in the past is refused', (await post(driver, { p_departs_at: '2020-01-01T00:00:00Z' })).error)
check('a made-up currency is refused', (await post(driver, { p_currency: 'cedis' })).error)
const trip = must(await post(driver))
check('signed-in users see an open trip', !!(await one(ama, 'trips', 'id', trip)))
check('signed-out visitors see no trips', !(await anon.from('trips').select('id')).data?.length)
check('a trip cannot be edited directly', (await driver.from('trips').update({ seats_taken: 0 }).eq('id', trip)).error)
check('driver cannot ride on own trip', (await ask(driver, trip)).error)

const r1 = must(await ask(ama, trip, 1, 'Hi, is there room for one bag?'))
check('the rider pays the price the driver set', Number((await one(ama, 'seat_requests', 'id', r1)).price) === 80)
check('a rider cannot name their own price', (await ama.rpc('request_seat', { p_trip: trip, p_seats: 1, p_price: 1 })).error)
check('or change it afterwards', (await ama.from('seat_requests').update({ price: 1 }).eq('id', r1)).error)
check('a second live request is refused', (await ask(ama, trip)).error)
check('rider cannot accept their own request', (await answer(ama, r1, true)).error)
check('an outsider cannot answer', (await answer(outsider, r1, true)).error)
check('an outsider cannot see the request', !(await one(outsider, 'seat_requests', 'id', r1)))
check('the first message reaches the driver', (await one(driver, 'messages', 'request_id', r1))?.body === 'Hi, is there room for one bag?')
check('the driver can chat before saying yes', !(await driver.from('messages').insert({ request_id: r1, body: 'One is fine' })).error)
check('an outsider cannot read it', !(await one(outsider, 'messages', 'request_id', r1)))
check('or join in', (await outsider.from('messages').insert({ request_id: r1, body: 'hi' })).error)
// a tiny but real JPEG
const jpeg = '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='
const pic = (b, data = jpeg, caption = '') => b.rpc('send_photo', { p_request: r1, p_data: data, p_w: 1, p_h: 1, p_caption: caption })
const shot = must(await pic(ama, jpeg, 'The gate'))
check('the driver sees the picture', (await one(driver, 'message_photos', 'message_id', shot))?.data === jpeg)
check('an outsider does not', !(await one(outsider, 'message_photos', 'message_id', shot)))
check('an outsider cannot send one', (await pic(outsider)).error)
check('only pictures are accepted', (await pic(ama, Buffer.from('<svg onload=alert(1)>'.repeat(20)).toString('base64'))).error)
check('and not huge ones', (await pic(ama, '/9j/' + 'A'.repeat(480000))).error)
check('nobody can write to the picture table directly', (await ama.from('message_photos').insert({ message_id: shot, request_id: r1, data: jpeg })).error)
check('a message cannot pretend to hold a picture', (await ama.from('messages').insert({ request_id: r1, body: 'x', photo: true })).error)
const listed = async (b) => must(await b.rpc('my_chats')).find((c) => c.request_id === r1)
check('the chat list counts what is new', (await listed(driver))?.unread === 2 && (await listed(driver)).last_photo)
must(await driver.rpc('read_chat', { p_request: r1, p_last: shot }))
check('reading clears it, and the sender sees that', (await listed(driver)).unread === 0 && (await listed(ama)).last_seen === true)
check('an outsider does not have the chat', !(await listed(outsider)))
check('and cannot mark it read', (await outsider.rpc('read_chat', { p_request: r1, p_last: shot })).error)
check('nobody signed out can list chats', (await createClientFromEnv().rpc('my_chats')).error)
check('nobody can write as someone else', (await driver.from('messages').insert({ request_id: r1, body: 'hi', sender_id: 'x' })).error)
check('no phone or plate before the driver says yes', !(await ama.rpc('trip_contacts', { p_request: r1 })).data?.length)
must(await answer(driver, r1, true))
check('one seat is taken', (await one(driver, 'trips', 'id', trip)).seats_taken === 1)
check('rider now gets the plate', (await ama.rpc('trip_contacts', { p_request: r1 })).data?.[0]?.plate === 'GT 1234-26')
must(await driver.from('profiles').update({ car: 'White Kia Bongo', plate: 'GR 9-26' }).eq('full_name', 'Driver Test'))
check('and still the posted plate if the driver changes car', (await ama.rpc('trip_contacts', { p_request: r1 })).data?.[0]?.plate === 'GT 1234-26')
check('plates cannot be read directly', !(await ama.from('trip_plates').select('plate')).data?.length)
check('outsider gets no contacts', !(await outsider.rpc('trip_contacts', { p_request: r1 })).data?.length)

// Two riders race for the last seat.
const [rk, re] = [must(await ask(kofi, trip)), must(await ask(outsider, trip))]
const race = await Promise.all([answer(driver, rk, true), answer(driver, re, true)])
check('only one of two riders gets the last seat', race.filter((x) => !x.error).length === 1)
check('seats never exceed the car', (await one(driver, 'trips', 'id', trip)).seats_taken === 2)

must(await ama.from('messages').insert({ request_id: r1, body: 'At the main gate' }))
check('driver reads the chat', (await driver.from('messages').select('body').eq('request_id', r1)).data.some((m) => m.body === 'At the main gate'))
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
const r2 = must(await ask(ama, t2, 2))
must(await answer(driver, r2, true))
must(await ama.rpc('leave_trip', { p_request: r2 }))
check('leaving gives the seats back', (await one(driver, 'trips', 'id', t2)).seats_taken === 0)
check('giving up a seat keeps the chat for both', must(await driver.rpc('my_chats')).some((c) => c.request_id === r2 && c.open) && must(await ama.rpc('my_chats')).some((c) => c.request_id === r2 && c.open))
check('and the driver can still write', !(await driver.from('messages').insert({ request_id: r2, body: 'No problem' })).error)
check('but no longer gets the phone number', !(await driver.rpc('trip_contacts', { p_request: r2 })).data?.length)
check('an outsider cannot end it', (await outsider.rpc('end_chat', { p_request: r2 })).error)
must(await ama.rpc('end_chat', { p_request: r2 }))
check('once ended, nobody can write', (await driver.from('messages').insert({ request_id: r2, body: 'Hello?' })).error && (await ama.from('messages').insert({ request_id: r2, body: 'Hello?' })).error)
const r3 = must(await ask(ama, t2))
must(await answer(driver, r3, false))
check('no more messages after a no', (await ama.from('messages').insert({ request_id: r3, body: 'please' })).error)
check('no pictures after a no', (await ama.rpc('send_photo', { p_request: r3, p_data: jpeg, p_w: 1, p_h: 1 })).error)
check('and the rider can ask again', !(await ask(ama, t2)).error)
must(await driver.rpc('move_trip', { p_trip: t2, p_to: 'cancelled' }))
check('cancelling closes open requests', !(await ama.from('seat_requests').select('id').eq('trip_id', t2).eq('status', 'asked')).data.length)

// What someone sees before joining: real trips, no names or notes.
const t3 = must(await post(driver))
const visitor = createClientFromEnv()
const shown = await visitor.rpc('next_trips')
check('visitors see the next trips', !shown.error && shown.data.length > 0, shown.error?.message)
check('and nothing that identifies anyone', shown.data?.every((t) => Object.keys(t).sort().join() === 'car,currency,departs_at,destination,origin,price,seats_free'))
check('visitors cannot read trips directly', !(await visitor.from('trips').select('*')).data?.length)

// Changing a posted trip.
const change = (b, over = {}) => b.rpc('edit_trip', {
  p_trip: t3, p_origin: 'KNUST', p_destination: 'Accra', p_origin_lat: 6.6745, p_origin_lng: -1.5716, p_dest_lat: 5.6037, p_dest_lng: -0.187,
  p_departs_at: new Date(Date.now() + 2 * 864e5).toISOString(), p_seats: 2, p_price: 95, p_currency: 'GHS', ...over })
const r4 = must(await ask(ama, t3))
check('nobody else can change a trip', (await change(outsider)).error && (await change(ama)).error)
check('the driver can', !(await change(driver, { p_news: 'We now leave a day later.' })).error && Number((await one(driver, 'trips', 'id', t3)).price) === 95)
check('the rider is told', (await ama.from('messages').select('body').eq('request_id', r4)).data.some((m) => m.body === 'We now leave a day later.'))
check('and keeps the price they asked at', Number((await one(ama, 'seat_requests', 'id', r4)).price) === 80)
check('nobody can ask on an old version of it', (await kofi.rpc('request_seat', { p_trip: t3, p_seats: 1, p_edits: 0 })).error)
must(await answer(driver, r4, true))
check('seats people have cannot be taken away', (await change(driver, { p_seats: 0 })).error)
check('the currency stays once someone has asked', (await change(driver, { p_currency: 'NGN' })).error)
must(await driver.rpc('move_trip', { p_trip: t3, p_to: 'cancelled' }))
check('a cancelled trip cannot be changed', (await change(driver)).error)
check('and nobody else can find it', !(await one(outsider, 'trips', 'id', t3)))

console.log(failed ? `\n${failed} failed` : '\nAll checks passed')
process.exit(failed ? 1 : 0)
