export interface GeocodedLocationResult {
  label: string;
  city: string;
  latitude: number;
  longitude: number;
}

export interface ReverseGeocodedLocationResult {
  label: string;
  city: string;
  address: string;
  latitude: number;
  longitude: number;
}

const CZECH_CITIES: GeocodedLocationResult[] = [
  { city: 'Praha', label: 'Praha, Hlavní město Praha', latitude: 50.0755, longitude: 14.4378 },
  { city: 'Brno', label: 'Brno, Jihomoravský kraj', latitude: 49.1951, longitude: 16.6068 },
  { city: 'Ostrava', label: 'Ostrava, Moravskoslezský kraj', latitude: 49.8209, longitude: 18.2625 },
  { city: 'Plzeň', label: 'Plzeň, Plzeňský kraj', latitude: 49.7384, longitude: 13.3736 },
  { city: 'Liberec', label: 'Liberec, Liberecký kraj', latitude: 50.7663, longitude: 15.0543 },
  { city: 'Olomouc', label: 'Olomouc, Olomoucký kraj', latitude: 49.5938, longitude: 17.2509 },
  { city: 'České Budějovice', label: 'České Budějovice, Jihočeský kraj', latitude: 48.9745, longitude: 14.4743 },
  { city: 'Hradec Králové', label: 'Hradec Králové, Královéhradecký kraj', latitude: 50.2104, longitude: 15.8252 },
  { city: 'Ústí nad Labem', label: 'Ústí nad Labem, Ústecký kraj', latitude: 50.6607, longitude: 14.0323 },
  { city: 'Pardubice', label: 'Pardubice, Pardubický kraj', latitude: 50.0343, longitude: 15.7812 },
  { city: 'Zlín', label: 'Zlín, Zlínský kraj', latitude: 49.2265, longitude: 17.6666 },
  { city: 'Havířov', label: 'Havířov, Moravskoslezský kraj', latitude: 49.7798, longitude: 18.4369 },
  { city: 'Kladno', label: 'Kladno, Středočeský kraj', latitude: 50.1473, longitude: 14.1028 },
  { city: 'Most', label: 'Most, Ústecký kraj', latitude: 50.503, longitude: 13.6362 },
  { city: 'Opava', label: 'Opava, Moravskoslezský kraj', latitude: 49.9387, longitude: 17.9026 },
  { city: 'Frýdek-Místek', label: 'Frýdek-Místek, Moravskoslezský kraj', latitude: 49.6854, longitude: 18.3484 },
  { city: 'Karviná', label: 'Karviná, Moravskoslezský kraj', latitude: 49.854, longitude: 18.5417 },
  { city: 'Jihlava', label: 'Jihlava, Kraj Vysočina', latitude: 49.3961, longitude: 15.5912 },
  { city: 'Teplice', label: 'Teplice, Ústecký kraj', latitude: 50.6404, longitude: 13.8245 },
  { city: 'Děčín', label: 'Děčín, Ústecký kraj', latitude: 50.7821, longitude: 14.2148 },
  { city: 'Karlovy Vary', label: 'Karlovy Vary, Karlovarský kraj', latitude: 50.2327, longitude: 12.8712 },
  { city: 'Chomutov', label: 'Chomutov, Ústecký kraj', latitude: 50.4605, longitude: 13.4178 },
  { city: 'Jablonec nad Nisou', label: 'Jablonec nad Nisou, Liberecký kraj', latitude: 50.7243, longitude: 15.1711 },
  { city: 'Mladá Boleslav', label: 'Mladá Boleslav, Středočeský kraj', latitude: 50.4113, longitude: 14.9032 },
  { city: 'Prostějov', label: 'Prostějov, Olomoucký kraj', latitude: 49.4719, longitude: 17.1128 },
  { city: 'Přerov', label: 'Přerov, Olomoucký kraj', latitude: 49.4551, longitude: 17.4509 },
  { city: 'Třebíč', label: 'Třebíč, Kraj Vysočina', latitude: 49.2149, longitude: 15.8817 },
  { city: 'Tábor', label: 'Tábor, Jihočeský kraj', latitude: 49.4144, longitude: 14.6578 },
  { city: 'Znojmo', label: 'Znojmo, Jihomoravský kraj', latitude: 48.8555, longitude: 16.0488 },
  { city: 'Kolín', label: 'Kolín, Středočeský kraj', latitude: 50.0281, longitude: 15.2006 },
];

export function normalizeGeoText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function haversineDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export function getEffectiveCoordinates(venue: {
  latitude: number | null;
  longitude: number | null;
  city: string | null;
}): { latitude: number; longitude: number } | null {
  if (typeof venue.latitude === 'number' && typeof venue.longitude === 'number') {
    return { latitude: venue.latitude, longitude: venue.longitude };
  }
  if (!venue.city) return null;
  const normalizedCity = normalizeGeoText(venue.city);
  const matched = CZECH_CITIES.find((entry) => {
    const candidate = normalizeGeoText(entry.city);
    return normalizedCity === candidate || normalizedCity.startsWith(candidate);
  });
  return matched ? { latitude: matched.latitude, longitude: matched.longitude } : null;
}

interface NominatimItem {
  display_name?: string;
  lat?: string;
  lon?: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    suburb?: string;
    road?: string;
    pedestrian?: string;
    footway?: string;
    square?: string;
    house_number?: string;
    conscriptionnumber?: string;
    street_number?: string;
  };
}

export async function geocodeLocationQuery(query: string): Promise<GeocodedLocationResult[]> {
  const needle = normalizeGeoText(query);
  const localMatches = CZECH_CITIES.filter(
    (item) => normalizeGeoText(item.city).includes(needle) || needle.includes(normalizeGeoText(item.city))
  ).slice(0, 5);

  if (process.env.NODE_ENV === 'test') {
    return localMatches;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&countrycodes=cz,sk&q=${encodeURIComponent(query)}`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Deskoverz/1.0 (boardgame-venues)',
        'Accept-Language': 'cs',
      },
    });
    clearTimeout(timer);

    if (!response.ok) return localMatches;
    const items = (await response.json()) as NominatimItem[];
    const remoteMatches: GeocodedLocationResult[] = [];
    for (const item of items) {
      const latitude = Number(item.lat);
      const longitude = Number(item.lon);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || !item.display_name) continue;
      const city =
        item.address?.city ||
        item.address?.town ||
        item.address?.village ||
        item.address?.municipality ||
        query.trim();
      remoteMatches.push({ label: item.display_name, city, latitude, longitude });
    }
    return remoteMatches.length > 0 ? remoteMatches : localMatches;
  } catch {
    return localMatches;
  }
}

function findNearestCzechCity(latitude: number, longitude: number): ReverseGeocodedLocationResult | null {
  let nearest: GeocodedLocationResult | null = null;
  let nearestDistance = Number.POSITIVE_INFINITY;

  for (const city of CZECH_CITIES) {
    const distance = haversineDistanceKm(latitude, longitude, city.latitude, city.longitude);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = city;
    }
  }

  if (!nearest || nearestDistance > 35) return null;
  return {
    label: nearest.label,
    city: nearest.city,
    address: '',
    latitude,
    longitude,
  };
}

export async function reverseGeocodeCoordinates(
  latitude: number,
  longitude: number
): Promise<ReverseGeocodedLocationResult | null> {
  const fallback = findNearestCzechCity(latitude, longitude);

  if (process.env.NODE_ENV === 'test') {
    return fallback;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${encodeURIComponent(String(latitude))}&lon=${encodeURIComponent(String(longitude))}`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Deskoverz/1.0 (boardgame-venues)',
        'Accept-Language': 'cs',
      },
    });
    clearTimeout(timer);

    if (!response.ok) return fallback;
    const item = (await response.json()) as NominatimItem;
    const addr = item.address;
    const city =
      addr?.city ||
      addr?.town ||
      addr?.village ||
      addr?.municipality ||
      fallback?.city ||
      '';
    const streetName = addr?.road || addr?.pedestrian || addr?.footway || addr?.square || '';
    const houseNumber = addr?.house_number || addr?.conscriptionnumber || addr?.street_number || '';
    const streetAddress = [streetName, houseNumber].filter(Boolean).join(' ').trim();
    const address = streetAddress || addr?.suburb || '';
    const label = item.display_name || [address, city].filter(Boolean).join(', ');

    if (!city && !address && !label) return fallback;

    return {
      label,
      city,
      address,
      latitude,
      longitude,
    };
  } catch {
    return fallback;
  }
}
