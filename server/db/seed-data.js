// The starting data for the database: areas, lanes and slots, plus the "other drivers" for live demos.
// It is made up for the demo (Nagpur area centres are approximate). Before a real pilot, confirm with NMC and the
// traffic police which lanes may be used, then replace these rows.
//
// This file is only used by `npm run db:seed` / `db:demo`. The API itself never imports it.

export const AREAS = [
  // id, code prefix, name, landmark, lat, lng
  ['sitabuldi', 'SIT', 'Sitabuldi', 'Sitabuldi Main Road', 21.1466, 79.0849],
  ['dharampeth', 'DHA', 'Dharampeth', 'Dharampeth Main Road', 21.1349, 79.0643],
  ['sadar', 'SAD', 'Sadar', 'Sadar Bazaar', 21.16, 79.0812],
  ['ramdaspeth', 'RAM', 'Ramdaspeth', 'Ramdaspeth Main Road', 21.138, 79.071],
  ['civillines', 'CIV', 'Civil Lines', 'Civil Lines Road', 21.153, 79.079],
  ['itwari', 'ITW', 'Itwari', 'Itwari Market Road', 21.15, 79.105],
  ['dhantoli', 'DHT', 'Dhantoli', 'Dhantoli Main Road', 21.1245, 79.0735],
  ['laxminagar', 'LAX', 'Laxmi Nagar', 'Laxmi Nagar Square', 21.1283, 79.0562],
];

// Demo hosts. A host is just a device id (there is no sign-in). The website uses these ids for its host screens.
export const HOSTS = {
  kulkarni: { deviceId: 'demo-host-kulkarni', name: 'Kulkarni Residence', upi: 'kulkarni@upi' },
  joshi: { deviceId: 'demo-host-joshi', name: 'Joshi Cloth House', upi: 'joshi@upi' },
  deshmukh: { deviceId: 'demo-host-deshmukh', name: 'Deshmukh Residence', upi: 'deshmukh@upi' },
  patil: { deviceId: 'demo-host-patil', name: 'Patil Clinic', upi: 'patil@upi' },
  agrawal: { deviceId: 'demo-host-agrawal', name: 'Agrawal Sweets', upi: 'agrawal@upi' },
  bhoyar: { deviceId: 'demo-host-bhoyar', name: 'Bhoyar Residence', upi: 'bhoyar@upi' },
};

// id, area, name, hint, kind, host (private lanes only), lat, lng
export const LANES = [
  ['L-SIT-3', 'sitabuldi', 'Lane 3', 'Behind the main road shops', 'public', null, 21.1471, 79.0861],
  ['L-SIT-5', 'sitabuldi', 'Lane 5', 'Two-wheeler lane off the main road', 'public', null, 21.1459, 79.0838],
  ['L-SIT-8', 'sitabuldi', 'Lane 8', 'Behind the electronics market', 'public', null, 21.1478, 79.0872],
  ['L-DHA-7', 'dharampeth', 'Lane 7', 'Home compound off the main road', 'private', 'kulkarni', 21.1352, 79.0657],
  ['L-DHA-2', 'dharampeth', 'Lane 2', 'Behind the cafés', 'public', null, 21.1341, 79.063],
  ['L-DHA-5', 'dharampeth', 'Lane 5', 'Two-wheeler lane beside the temple road', 'public', null, 21.1362, 79.0631],
  ['L-SAD-2', 'sadar', 'Lane 2', 'Shop-front space in the bazaar', 'private', 'joshi', 21.1594, 79.0821],
  ['L-SAD-4', 'sadar', 'Lane 4', 'Two-wheeler lane by the bazaar', 'public', null, 21.1608, 79.0797],
  ['L-SAD-6', 'sadar', 'Lane 6', 'Behind the grain market', 'public', null, 21.1587, 79.0804],
  ['L-RAM-1', 'ramdaspeth', 'Lane 1', 'Off Ramdaspeth main road', 'public', null, 21.1384, 79.0718],
  ['L-RAM-4', 'ramdaspeth', 'Lane 4', 'Home compound near the square', 'private', 'deshmukh', 21.1372, 79.0699],
  ['L-CIV-2', 'civillines', 'Lane 2', 'Beside the court road', 'public', null, 21.1534, 79.0797],
  ['L-CIV-6', 'civillines', 'Lane 6', 'Clinic visitor parking inside the gate', 'private', 'patil', 21.1523, 79.0781],
  ['L-ITW-3', 'itwari', 'Lane 3', 'Narrow two-wheeler lane by the market', 'public', null, 21.1505, 79.1058],
  ['L-ITW-5', 'itwari', 'Lane 5', 'Shop-front space behind the sweet shop', 'private', 'agrawal', 21.1493, 79.1041],
  // more car lanes
  ['L-SIT-10', 'sitabuldi', 'Lane 10', 'Behind the cinema road', 'public', null, 21.1452, 79.0866],
  ['L-DHA-9', 'dharampeth', 'Lane 9', 'By the school road', 'public', null, 21.1337, 79.0655],
  ['L-SAD-8', 'sadar', 'Lane 8', 'Behind the cloth market', 'public', null, 21.1601, 79.0829],
  ['L-RAM-2', 'ramdaspeth', 'Lane 2', 'Beside the bookshops', 'public', null, 21.1391, 79.0724],
  ['L-CIV-4', 'civillines', 'Lane 4', 'Behind the club', 'public', null, 21.1541, 79.0805],
  ['L-ITW-7', 'itwari', 'Lane 7', 'Behind the wholesale market', 'public', null, 21.1511, 79.1049],
  ['L-DHT-1', 'dhantoli', 'Lane 1', 'Off Dhantoli main road', 'public', null, 21.1249, 79.0741],
  ['L-DHT-3', 'dhantoli', 'Lane 3', 'Home compound near the park', 'private', 'bhoyar', 21.1238, 79.0729],
  ['L-LAX-2', 'laxminagar', 'Lane 2', 'Behind the shopping lane', 'public', null, 21.1287, 79.0568],
  ['L-LAX-5', 'laxminagar', 'Lane 5', 'Two-wheeler lane by the square', 'public', null, 21.1279, 79.0553],
];

// code, lane, bay label, vehicle, walk minutes, distance metres, price per hour (0 = free)
export const SLOTS = [
  ['GP-SIT-011', 'L-SIT-3', '11', 'car', 3, 210, 0],
  ['GP-SIT-012', 'L-SIT-3', '12', 'car', 3, 215, 0],
  ['GP-SIT-014', 'L-SIT-3', '14', 'car', 3, 225, 0],
  ['GP-SIT-015', 'L-SIT-3', '15', 'car', 4, 240, 0],
  ['GP-SIT-021', 'L-SIT-5', '21', 'bike', 2, 150, 0],
  ['GP-SIT-022', 'L-SIT-5', '22', 'bike', 2, 155, 0],
  ['GP-SIT-023', 'L-SIT-5', '23', 'bike', 2, 160, 0],
  ['GP-SIT-024', 'L-SIT-5', '24', 'bike', 3, 170, 0],
  ['GP-SIT-031', 'L-SIT-8', '31', 'car', 5, 330, 0],
  ['GP-SIT-032', 'L-SIT-8', '32', 'car', 5, 335, 0],
  ['GP-SIT-033', 'L-SIT-8', '33', 'car', 5, 340, 0],
  ['GP-SIT-034', 'L-SIT-8', '34', 'bike', 5, 345, 0],

  ['GP-DHA-101', 'L-DHA-7', '101', 'car', 4, 280, 20],
  ['GP-DHA-102', 'L-DHA-7', '102', 'car', 4, 285, 20],
  ['GP-DHA-103', 'L-DHA-7', '103', 'bike', 4, 290, 10],
  ['GP-DHA-104', 'L-DHA-7', '104', 'car', 4, 295, 20],
  ['GP-DHA-201', 'L-DHA-2', '201', 'car', 2, 140, 0],
  ['GP-DHA-202', 'L-DHA-2', '202', 'car', 2, 145, 0],
  ['GP-DHA-203', 'L-DHA-2', '203', 'car', 3, 150, 0],
  ['GP-DHA-051', 'L-DHA-5', '51', 'bike', 3, 190, 0],
  ['GP-DHA-052', 'L-DHA-5', '52', 'bike', 3, 195, 0],
  ['GP-DHA-053', 'L-DHA-5', '53', 'bike', 3, 200, 0],

  ['GP-SAD-206', 'L-SAD-2', '206', 'bike', 3, 200, 10],
  ['GP-SAD-207', 'L-SAD-2', '207', 'bike', 3, 205, 10],
  ['GP-SAD-208', 'L-SAD-2', '208', 'car', 3, 210, 30],
  ['GP-SAD-401', 'L-SAD-4', '401', 'bike', 5, 350, 0],
  ['GP-SAD-402', 'L-SAD-4', '402', 'bike', 5, 355, 0],
  ['GP-SAD-601', 'L-SAD-6', '601', 'car', 4, 260, 0],
  ['GP-SAD-602', 'L-SAD-6', '602', 'car', 4, 265, 0],
  ['GP-SAD-603', 'L-SAD-6', '603', 'car', 4, 270, 0],

  ['GP-RAM-101', 'L-RAM-1', '101', 'car', 2, 130, 0],
  ['GP-RAM-102', 'L-RAM-1', '102', 'car', 2, 135, 0],
  ['GP-RAM-103', 'L-RAM-1', '103', 'car', 3, 140, 0],
  ['GP-RAM-201', 'L-RAM-4', '201', 'car', 3, 220, 20],
  ['GP-RAM-202', 'L-RAM-4', '202', 'car', 3, 225, 20],
  ['GP-RAM-203', 'L-RAM-4', '203', 'bike', 3, 230, 10],

  ['GP-CIV-201', 'L-CIV-2', '201', 'car', 3, 190, 0],
  ['GP-CIV-202', 'L-CIV-2', '202', 'car', 3, 195, 0],
  ['GP-CIV-203', 'L-CIV-2', '203', 'car', 4, 205, 0],
  ['GP-CIV-601', 'L-CIV-6', '601', 'car', 2, 120, 30],
  ['GP-CIV-602', 'L-CIV-6', '602', 'car', 2, 125, 30],

  ['GP-ITW-301', 'L-ITW-3', '301', 'bike', 2, 110, 0],
  ['GP-ITW-302', 'L-ITW-3', '302', 'bike', 2, 115, 0],
  ['GP-ITW-303', 'L-ITW-3', '303', 'bike', 3, 125, 0],
  ['GP-ITW-304', 'L-ITW-3', '304', 'bike', 3, 130, 0],
  ['GP-ITW-501', 'L-ITW-5', '501', 'bike', 3, 160, 10],
  ['GP-ITW-502', 'L-ITW-5', '502', 'bike', 3, 165, 10],
  ['GP-ITW-503', 'L-ITW-5', '503', 'car', 3, 170, 20],
];

// bays in a row: lane, first number, how many, vehicle, price. Walk time and distance grow a little along the lane.
function bays(prefix, laneId, first, count, vehicle, price = 0, walk = 3, dist = 200) {
  return Array.from({ length: count }, (_, i) =>
    [`GP-${prefix}-${String(first + i).padStart(3, '0')}`, laneId, String(first + i), vehicle, walk + Math.floor(i / 3), dist + i * 6, price]);
}

SLOTS.push(
  ...bays('SIT', 'L-SIT-10', 41, 6, 'car', 0, 4, 300),
  ...bays('DHA', 'L-DHA-9', 91, 5, 'car', 0, 3, 180),
  ...bays('SAD', 'L-SAD-8', 801, 5, 'car', 0, 4, 240),
  ...bays('RAM', 'L-RAM-2', 111, 5, 'car', 0, 2, 150),
  ...bays('CIV', 'L-CIV-4', 401, 5, 'car', 0, 3, 210),
  ...bays('ITW', 'L-ITW-7', 701, 4, 'car', 0, 4, 280),
  ...bays('DHT', 'L-DHT-1', 101, 5, 'car', 0, 2, 140),
  ...bays('DHT', 'L-DHT-3', 301, 3, 'car', 20, 3, 190),
  ...bays('LAX', 'L-LAX-2', 201, 5, 'car', 0, 3, 170),
  ...bays('LAX', 'L-LAX-5', 501, 3, 'bike', 0, 2, 120),
);

export const PUBLIC_RULES = [
  'Park only inside the marked bay',
  'Keep gates and lane entrances clear',
  'Leave when your time is up, or extend it in the app',
  'No overnight parking',
];

export const PRIVATE_RULES = [
  'This space belongs to the host. Use only the marked bay',
  'Pay the host in the app before you leave',
  'Drive in slowly and keep the gate clear',
  'No overnight parking unless the host allows it',
];

// ---------- live demo activity (made again relative to "now" every time `npm run db:demo` runs) ----------

// slot, plate, vehicle, started N minutes ago, ends in N minutes (negative = time already ended)
export const OTHER_DRIVERS = [
  ['GP-SIT-011', 'MH31AB4821', 'car', 38, 22],
  ['GP-SIT-012', 'MH49CD1273', 'car', 20, 300], // long stay: the "occupied" demo QR
  ['GP-SIT-022', 'MH31EF7712', 'bike', 25, 15],
  ['GP-SIT-023', 'MH31GH3305', 'bike', 64, -4], // time just ended: "frees soon"
  ['GP-SIT-031', 'MH40ZA4471', 'car', 15, 45],
  ['GP-DHA-101', 'MH31JK9018', 'car', 55, 65],
  ['GP-DHA-202', 'MH49LM2246', 'car', 95, -25], // past the grace period: an overstay
  ['GP-SAD-206', 'MH31NP5590', 'bike', 30, 30],
  ['GP-SAD-402', 'MH31QR8841', 'bike', 20, 40],
  ['GP-RAM-101', 'MH31PQ1180', 'car', 50, 10],
  ['GP-RAM-201', 'MH31UW9034', 'car', 30, 90],
  ['GP-CIV-201', 'MH49RS7421', 'car', 70, -18], // another overstay
  ['GP-ITW-301', 'MH31TV5502', 'bike', 12, 48],
  ['GP-SIT-041', 'MH31CC2001', 'car', 25, 35],
  ['GP-SIT-042', 'MH49DD3002', 'car', 40, 20],
  ['GP-DHA-091', 'MH31EE4003', 'car', 10, 80],
  ['GP-SAD-801', 'MH40FF5004', 'car', 55, 5],
  ['GP-SAD-802', 'MH31GG6005', 'car', 80, -3], // frees soon
  ['GP-RAM-111', 'MH49HH7006', 'car', 22, 58],
  ['GP-CIV-401', 'MH31JJ8007', 'car', 35, 25],
  ['GP-DHT-101', 'MH31KK9008', 'car', 18, 42],
  ['GP-DHT-102', 'MH40LL1009', 'car', 90, -35], // overstay
  ['GP-LAX-201', 'MH31MM2010', 'car', 45, 15],
];

export const OTHER_DRIVERS_DEVICE = 'demo-other-drivers';
