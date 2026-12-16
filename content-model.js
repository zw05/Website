export function webUrl(value) {
  if (typeof value !== 'string') return null;
  try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) ? url.href : null; } catch { return null; }
}

export function mapsUrl(value) {
  const safe = webUrl(value);
  if (!safe) return null;
  const url = new URL(safe);
  const host = url.hostname;
  const googleMaps = ['google.com', 'www.google.com'].includes(host) && /^\/maps(?:\/|$)/.test(url.pathname);
  const mapsHost = ['maps.google.com', 'maps.app.goo.gl'].includes(host);
  const legacy = host === 'goo.gl' && url.pathname.startsWith('/maps/');
  return googleMaps || mapsHost || legacy ? safe : null;
}

export function imageUrl(value) {
  if (typeof value !== 'string') return null;
  if (/^assets\/[a-zA-Z0-9_./-]+$/.test(value) && !value.includes('..')) return value;
  return webUrl(value);
}

export function normalizeBurgers(input) {
  return [1, 2, 3].map(rank => {
    const item = Array.isArray(input) ? input.find(value => value?.rank === rank) : null;
    return {
      rank,
      name: item?.name || `Burger pick ${String(rank).padStart(2, '0')}`,
      location: [item?.restaurant, item?.city].filter(Boolean).join(' · ') || 'Restaurant + city coming soon',
      note: item?.tastingNote || 'Saving this spot for a favorite.',
      maps: mapsUrl(item?.googleMapsUrl),
      image: imageUrl(item?.image),
    };
  });
}
