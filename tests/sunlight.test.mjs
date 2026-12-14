import test from 'node:test';
import assert from 'node:assert/strict';
import { sunlight } from '../sunflower/solar.js';
import { onRequestGet } from '../functions/api/sky.js';

// USNO Complete Sun and Moon Data for One Day, Seattle and Indianapolis.
// https://aa.usno.navy.mil/api/rstt/oneday?date=2026-12-13&coords=47.61,-122.33&tz=-8
// Compare the apparent horizon at published local times, including DST.
for (const [city, lat, lon, rise, set] of [
    ['Seattle', 47.6, -122.3, '2026-12-13T07:49-08:00', '2026-12-13T16:18-08:00'],
    ['Seattle', 47.6, -122.3, '2026-06-21T05:12-07:00', '2026-06-21T21:11-07:00'],
    ['Indianapolis', 39.8, -86.2, '2026-12-13T07:57-05:00', '2026-12-13T17:20-05:00'],
    ['Indianapolis', 39.8, -86.2, '2026-06-21T06:17-04:00', '2026-06-21T21:16-04:00'],
]) {
    test(city + ' ' + rise.slice(0, 10), () => {
        for (const time of [rise, set]) {
            const light = sunlight(new Date(time), lat, lon);
            assert.ok(Math.abs(light.altitude + .833) < .25);
            assert.equal(light.evening, time === set);
            assert.ok(light.warm > .95);
        }
    });
}

test('a December evening in Indiana is still golden hour in Seattle', () => {
    const date = new Date('2026-12-13T23:57Z');
    assert.equal(sunlight(date, 39.8, -86.2).night, 1);
    assert.ok(sunlight(date, 47.6, -122.3).warm > .9);
});

test('polar day and night keep a finite sky position', () => {
    const date = new Date('2026-12-13T12:00Z');
    assert.equal(sunlight(date, 90, 0).night, 1);
    assert.equal(sunlight(date, -90, 0).night, 0);
    for (const lat of [90, -90]) assert.ok(Number.isFinite(sunlight(date, lat, 0).phase));
});

test('location hints are rounded, uncacheable and optional', async () => {
    const response = onRequestGet({ request: { cf: { latitude: '47.61', longitude: '-122.33' } } });
    assert.match(response.headers.get('cache-control'), /no-store/);
    assert.deepEqual(await response.json(), { lat: 47.6, lon: -122.3 });
    assert.equal(await onRequestGet({ request: {} }).json(), null);
});
