const rad = Math.PI / 180;
const { sin, cos, asin, acos, atan2, min, max, PI } = Math;

function smooth(a, b, value) {
    const t = min(1, max(0, (value - a) / (b - a)));
    return t * t * (3 - 2 * t);
}

// US Naval Observatory solar coordinates and equation of time, in radians.
// https://aa.usno.navy.mil/faq/sun_approx
// https://gml.noaa.gov/grad/solcalc/solareqns.PDF
export function sunlight(date, lat, lon) {
    const days = (date.getTime() - Date.UTC(2000, 0, 1, 12)) / 86400000;
    const anomaly = (357.529 + .98560028 * days) * rad;
    const mean = (280.459 + .98564736 * days) * rad;
    const ecliptic = mean + rad * (1.915 * sin(anomaly) + .020 * sin(2 * anomaly));
    const tilt = (23.439 - .00000036 * days) * rad;
    const ascension = atan2(cos(tilt) * sin(ecliptic), cos(ecliptic));
    const declination = asin(sin(tilt) * sin(ecliptic));

    // UTC plus east longitude and the equation of time gives local solar
    // time, independent of clock changes or which side of a zone line you sit on.
    const angle = 2 * PI * (days % 1) + lon * rad + mean - ascension;
    const hour = atan2(sin(angle), cos(angle));
    const base = sin(lat * rad) * sin(declination);
    const range = cos(lat * rad) * cos(declination);
    const altitude = asin(min(1, max(-1, base + range * cos(hour)))) / rad;

    // The apparent horizon is about -0.83 degrees. Let the last colour
    // fade through civil twilight, including during long polar twilights.
    const night = 1 - smooth(-7, 3, altitude);
    const warm = smooth(-8, -1, altitude) * (1 - smooth(0, 16, altitude));
    const sun = smooth(-3, 0, altitude);
    const moon = 1 - smooth(-9, -3, altitude);

    // Map the visible arc into the composition. The crescent is decorative.
    // Clamp the hour angle for dates with no sunrise or no sunset.
    const edge = acos(min(1, max(-1, (sin(-3 * rad) - base) / max(range, 1e-8))));
    const distance = sun ? hour : hour - Math.sign(hour) * PI;
    const halfArc = sun ? edge : PI - edge;
    const phase = .5 + .5 * distance / max(.001, halfArc);
    return { altitude, night, warm, sun, moon, phase, evening: hour > 0 };
}
