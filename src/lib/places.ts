export type Place = { name: string; lat: number; lng: number }

// Approximate centres, enough to draw a trip. Drivers can move either pin.
export const PLACES: Place[] = [
  ['Accra', 5.6037, -0.187], ['Accra, Circle', 5.5703, -0.2151], ['Accra, Madina', 5.6685, -0.1663],
  ['Accra, Kaneshie', 5.5669, -0.2364], ['Accra, Achimota', 5.6148, -0.2297], ['Accra, Airport', 5.6052, -0.1718],
  ['Legon, University of Ghana', 5.6506, -0.187], ['East Legon', 5.6358, -0.1614], ['Spintex', 5.6363, -0.0966],
  ['Tema', 5.6698, -0.0166], ['Kasoa', 5.5345, -0.4168], ['Adenta', 5.7090, -0.1540],
  ['Aburi', 5.8480, -0.1740], ['Koforidua', 6.0941, -0.2591], ['Nkawkaw', 6.5512, -0.7662],
  ['Kumasi', 6.6885, -1.6244], ['KNUST', 6.6745, -1.5716], ['Kumasi, Adum', 6.6919, -1.6287],
  ['Kumasi, Kejetia', 6.6979, -1.6217], ['Ejisu', 6.7200, -1.4700], ['Obuasi', 6.2060, -1.6620],
  ['Mampong', 7.0627, -1.4001], ['Cape Coast', 5.1053, -1.2466], ['Cape Coast, UCC', 5.1155, -1.2909],
  ['Elmina', 5.0847, -1.3509], ['Winneba', 5.3511, -0.6231], ['Mankessim', 5.2700, -1.0200],
  ['Takoradi', 4.8980, -1.7600], ['Sekondi', 4.9340, -1.7137], ['Tarkwa', 5.3000, -1.9900],
  ['Ho', 6.6119, 0.4703], ['Hohoe', 7.1519, 0.4738], ['Aflao', 6.1190, 1.1900], ['Akosombo', 6.2900, 0.0500],
  ['Sunyani', 7.3399, -2.3268], ['Techiman', 7.5830, -1.9340], ['Kintampo', 8.0563, -1.7306],
  ['Tamale', 9.4008, -0.8393], ['Yendi', 9.4427, -0.0099], ['Bolgatanga', 10.7856, -0.8514],
  ['Navrongo', 10.8956, -1.0921], ['Wa', 10.0601, -2.5099],
].map(([name, lat, lng]) => ({ name, lat, lng }) as Place)
