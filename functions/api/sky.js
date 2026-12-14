// Use the approximate network location already available to Pages. Keep
// the response private to this visitor and discard sub-city precision.
export function onRequestGet({ request }) {
    const { latitude, longitude, timezone } = request.cf || {};
    const lat = Number.parseFloat(latitude), lon = Number.parseFloat(longitude);
    const valid = Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
    return Response.json(valid ? {
        lat: Math.round(lat * 10) / 10, lon: Math.round(lon * 10) / 10, timezone,
    } : null, {
        headers: { 'Cache-Control': 'private, no-store', 'Cross-Origin-Resource-Policy': 'same-origin' },
    });
}
