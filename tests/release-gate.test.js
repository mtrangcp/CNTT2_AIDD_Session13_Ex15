import assert from 'node:assert/strict';
import {test} from 'node:test';
import {setTimeout as delay} from 'node:timers/promises';
import {isDeepStrictEqual} from 'node:util';
import {startServer} from './server-helper.js';

const bookingsPath = '/api/bookings';
const fixture = {
  roomId: 1,
  owner: 'Nam',
  title: 'Họp kiểm tra',
  date: '2099-05-06',
  startTime: '09:00',
  endTime: '10:00',
};
const newTime = {startTime: '10:00', endTime: '11:00'};
const bodyLimit = 16 * 1024;

async function isolatedServer(t, options) {
  const server = await startServer(options);
  t.after(server.stop);
  return server.api;
}

function write(api, method, path, body) {
  return api(path, {method, body});
}

async function listBookings(api) {
  const response = await api(bookingsPath);
  assert.equal(response.status, 200);
  return response.body;
}

async function bookedSlots(api, booking) {
  const response = await api(`/api/rooms?date=${booking.date}`);
  assert.equal(response.status, 200);
  return response.body.find((room) => room.id === booking.roomId).bookedSlots;
}

async function placeBooking(api, fields) {
  const booking = {...fixture, ...fields};
  const response = await write(api, 'POST', bookingsPath, JSON.stringify(booking));
  assert.equal(response.status, 201);
  const created = (await listBookings(api)).find((row) =>
    Object.entries(booking).every(([key, value]) => row[key] === value),
  );
  assert.ok(created);
  return created;
}

const routeCases = [
  {
    method: 'POST',
    name: 'create',
    path: () => bookingsPath,
    payload: {...fixture, ...newTime, title: 'Lịch mới'},
    success: 201,
  },
  {
    method: 'PATCH',
    name: 'cancel',
    path: (id) => `${bookingsPath}/${id}/cancel`,
    payload: {scope: 'single'},
    success: 200,
  },
  {
    method: 'PATCH',
    name: 'reschedule',
    path: (id) => `${bookingsPath}/${id}/reschedule`,
    payload: newTime,
    success: 200,
  },
];

test('G1 rejects broken JSON and arrays without disrupting booking', async (t) => {
  const cancel = routeCases.find(({name}) => name === 'cancel');
  const routes = [...routeCases, {...cancel, method: 'POST'}];
  for (const route of routes) {
    for (const [label, invalidBody] of [['incomplete object', '{"scope":"single"'], ['array', '[]']]) {
      await t.test(`${route.method} ${route.name} rejects ${label}`, async (t) => {
        const api = await isolatedServer(t);
        const target = await placeBooking(api);
        const before = await listBookings(api);

        const response = await write(api, route.method, route.path(target.id), invalidBody);
        assert.deepEqual({
          status: response.status,
          health: (await api('/api/health')).status,
          bookingsUnchanged: isDeepStrictEqual(await listBookings(api), before),
        }, {status: 400, health: 200, bookingsUnchanged: true});
        await placeBooking(api, newTime);
      });
    }
  }

  await t.test('PATCH cancel accepts an empty body', async (t) => {
    const api = await isolatedServer(t);
    const target = await placeBooking(api);
    const response = await write(api, 'PATCH', cancel.path(target.id));
    assert.equal(response.status, 200);
    const current = (await listBookings(api)).find(({id}) => id === target.id);
    assert.deepEqual(current, {...target, status: 'cancelled'});
  });
});

function sizedJson(payload, bytes) {
  const available = bytes - Buffer.byteLength(JSON.stringify({...payload, padding: ''}));
  const multibyte = 'ệ';
  const width = Buffer.byteLength(multibyte);
  const padding = multibyte.repeat(Math.floor(available / width)) + 'a'.repeat(available % width);
  const json = JSON.stringify({...payload, padding});
  assert.equal(Buffer.byteLength(json, 'utf8'), bytes);
  assert.ok(json.length < bytes);
  return json;
}

async function* bodyChunks(json) {
  const bytes = Buffer.from(json);
  const midpoint = Math.floor(bytes.length / 2);
  yield bytes.subarray(0, midpoint);
  await delay(15);
  yield bytes.subarray(midpoint, bytes.length - 1);
  await delay(15);
  yield bytes.subarray(bytes.length - 1);
}

test('G2 enforces a 16 KiB UTF-8 request limit', async (t) => {
  for (const route of routeCases) {
    for (const bytes of [bodyLimit, bodyLimit + 1]) {
      await t.test(`${route.method} ${route.name} with ${bytes} bytes`, async (t) => {
        const api = await isolatedServer(t);
        const target = await placeBooking(api);
        const before = await listBookings(api);
        const response = await write(api, route.method, route.path(target.id), sizedJson(route.payload, bytes));

        if (bytes > bodyLimit) {
          await assertRejectedBody(api, response, before);
          return;
        }

        assert.equal(response.status, route.success);
        const after = await listBookings(api);
        if (route.name === 'create') {
          const added = after.filter(({id}) => !before.some((row) => row.id === id));
          assert.equal(added.length, 1);
          assert.deepEqual(added[0], {...target, ...route.payload, id: added[0].id});
          assert.deepEqual(after.filter(({id}) => id !== added[0].id), before);
        } else {
          const changes = route.name === 'cancel' ? {status: 'cancelled'} : newTime;
          assert.deepEqual(after, before.map((row) => row.id === target.id ? {...row, ...changes} : row));
        }
      });
    }
  }

  await t.test('POST create with 16385 bytes sent in chunks', async (t) => {
    const api = await isolatedServer(t);
    const before = await listBookings(api);
    const response = await api(bookingsPath, {
      method: 'POST',
      body: bodyChunks(sizedJson(fixture, bodyLimit + 1)),
      duplex: 'half',
    });
    await assertRejectedBody(api, response, before);
  });
});

async function assertRejectedBody(api, response, before) {
  assert.deepEqual({
    status: response.status,
    health: (await api('/api/health')).status,
    bookingsUnchanged: isDeepStrictEqual(await listBookings(api), before),
  }, {status: 413, health: 200, bookingsUnchanged: true});
}

test('G3 uses Vietnam time in every server time zone', async (t) => {
  const instant = '2030-05-06T17:01:00Z';
  const freezeClock = [
    "import {mock} from 'node:test';",
    `mock.timers.enable({apis: ['Date'], now: new Date('${instant}')});`,
  ].join('\n');
  const nodeArgs = ['--import', `data:text/javascript,${encodeURIComponent(freezeClock)}`];
  const cases = [
    {date: '2030-05-06', startTime: '23:58', endTime: '23:59'},
    {date: '2030-05-07', startTime: '00:00', endTime: '00:01'},
    {date: '2030-05-07', startTime: '00:01', endTime: '00:02'},
    {date: '2030-05-07', startTime: '00:02', endTime: '00:03'},
  ];

  for (const TZ of ['UTC', 'America/Los_Angeles', 'Asia/Ho_Chi_Minh']) {
    await t.test(TZ, async (t) => {
      const api = await isolatedServer(t, {env: {TZ}, nodeArgs});
      const targets = [];
      for (const fields of cases) targets.push(await placeBooking(api, fields));
      const statuses = [];
      for (const {id} of targets) {
        const response = await write(api, 'PATCH', `${bookingsPath}/${id}/cancel`);
        statuses.push(response.status);
      }

      const after = await listBookings(api);
      assert.deepEqual(statuses, [409, 409, 409, 200]);
      assert.deepEqual(targets.map(({id}) => after.find((row) => row.id === id).status), [
        'booked', 'booked', 'booked', 'cancelled',
      ]);
    });
  }
});

test('G4 preserves booking records through conflicts, changes and cancellation', async (t) => {
  const api = await isolatedServer(t);
  const target = await placeBooking(api);
  const blockerTime = {startTime: '11:00', endTime: '12:00'};
  await placeBooking(api, {...blockerTime, owner: 'Hà', title: 'Lịch chắn'});
  const before = await listBookings(api);
  const originalTime = {startTime: target.startTime, endTime: target.endTime};
  const updatePath = `${bookingsPath}/${target.id}/reschedule`;

  const conflict = await write(api, 'PATCH', updatePath, JSON.stringify({
    startTime: '10:30', endTime: '11:30',
  }));
  assert.equal(conflict.status, 409);
  assert.deepEqual(await listBookings(api), before);
  assert.deepEqual(await bookedSlots(api, target), [originalTime, blockerTime]);

  const rescheduled = await write(api, 'PATCH', updatePath, JSON.stringify(newTime));
  assert.equal(rescheduled.status, 200);
  assert.deepEqual(await listBookings(api), before.map((row) => row.id === target.id ? {...row, ...newTime} : row));
  assert.deepEqual(await bookedSlots(api, target), [newTime, blockerTime]);

  const cancelled = await write(api, 'PATCH', `${bookingsPath}/${target.id}/cancel`);
  assert.equal(cancelled.status, 200);
  assert.deepEqual(await listBookings(api), before.map((row) =>
    row.id === target.id ? {...row, ...newTime, status: 'cancelled'} : row,
  ));
  assert.deepEqual(await bookedSlots(api, target), [blockerTime]);
});
