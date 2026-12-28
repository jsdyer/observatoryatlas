export const provinces = {
  AB: 'Alberta', BC: 'British Columbia', MB: 'Manitoba', NB: 'New Brunswick',
  NL: 'Newfoundland and Labrador', NT: 'Northwest Territories', NS: 'Nova Scotia',
  NU: 'Nunavut', ON: 'Ontario', PE: 'Prince Edward Island', QC: 'Québec',
  SK: 'Saskatchewan', YT: 'Yukon'
};
export const programs = {
  observe: 'Telescope viewing', tour: 'Tours', online: 'Online viewing',
  visit: 'Visitor enquiries', research: 'Private research', members: 'Members only'
};
export const costs = {
  free: 'Free', donation: 'By donation', paid: 'Paid admission', check: 'Confirm cost',
  none: 'No public program'
};
export const bookings = {
  drop: 'Drop-in', book: 'Reserve ahead', check: 'Check with host', none: 'Restricted'
};
export const isPublic = site => site.booking !== 'none';

// Only send the reviewed public program ID. A missing zone means the site
// isn't yet part of Nightfinder's offline directory.
export function nightfinderLink(site) {
  if (!isPublic(site) || !site.zone) return null;
  return 'https://coolcode.ca/nightfinder/?observatory=' + encodeURIComponent(site.id) + '#sky-summary';
}

export function normalize(str) {
  return str.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

export function available(items, key, labels) {
  const seen = new Set(items.flatMap(item => item[key]));
  return Object.entries(labels).filter(([key]) => seen.has(key));
}

// Approximate straight-line distance on a sphere, rounded only for presentation.
const rad = x => x * Math.PI / 180;
export function distance(a, b) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2
    + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export function origin(lat, lon) {
  if (!lat.trim() || !lon.trim() || !Number.isFinite(+lat) || !Number.isFinite(+lon)
      || Math.abs(+lat) > 90 || Math.abs(+lon) > 180) return null;
  return {lat: +lat, lon: +lon};
}

export function matches(sites, {query = '', province, program, cost, booking, start} = {}) {
  const terms = normalize(query).split(' ');
  const list = sites.filter(s => {
    if (province && province !== s.province) return false;
    if (program === 'public' ? !isPublic(s) : program && !s.types.includes(program)) return false;
    if (cost && cost !== s.cost) return false;
    if (booking && booking !== s.booking) return false;
    const text = normalize([s.name, s.city, s.operator, s.aliases, s.province, provinces[s.province],
      s.mpc && 'MPC ' + s.mpc, ...s.types.map(t => programs[t]), s.about, s.plan].join(' '));
    return terms.every(t => text.includes(t));
  });
  return start ? list.sort((a,b) => distance(a,start) - distance(b,start)) : list;
}

// Same spherical Lambert projection and viewBox as scripts/make_map.py.
const tangent = x => Math.tan(Math.PI/4 + rad(x)/2);
const n = Math.log(Math.cos(rad(49))/Math.cos(rad(77)))/Math.log(tangent(77)/tangent(49));
const factor = Math.cos(rad(49)) * tangent(49)**n / n;
export function position({lat, lon}) {
  const r = 6371 * factor / tangent(lat)**n;
  const a = n * rad(lon+94);
  return {x:(r * Math.sin(a) + 2500) / 5600, y:(r * Math.cos(a) - 2600) / 2900};
}

// If several sites fall under one tap, show all of them as distinct choices.
export function nearbyPins(sites, x, y, w, h) {
  return sites.map(site => {
    const point = position(site);
    return {site, d:Math.hypot(point.x * w - x, point.y * h - y)};
  }).filter(({d})=>d <= 18).sort((a,b)=>a.d-b.d).map(r=>r.site);
}
