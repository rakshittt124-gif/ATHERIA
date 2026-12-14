/**
 * Offline gazetteer for India: major cities, well-known neighbourhoods and PIN codes.
 *
 * Used to turn what a person types ("Indiranagar", "bandra west", "110016", "Gurgaon")
 * into coordinates for distance search, without sending their location to a third party.
 * Coordinates are approximate area centres. For full national coverage, plug a geocoder
 * into `geocode()` in routes/therapists.ts and keep this table as the fast path.
 *
 * This file has no imports so the web preview build can reuse it.
 */

export interface Place {
  label: string;
  city: string;
  lat: number;
  lng: number;
  precision: 'locality' | 'city' | 'pin-area' | 'device';
}

type City = [name: string, state: string, lat: number, lng: number, pinPrefixes: string[], aliases?: string[]];
type Locality = [name: string, city: string, pin: string, lat: number, lng: number, aliases?: string[]];

export const CITIES: City[] = [
  ['Delhi', 'Delhi', 28.6139, 77.209, ['110'], ['new delhi', 'ncr']],
  ['Mumbai', 'Maharashtra', 19.076, 72.8777, ['400'], ['bombay']],
  ['Bengaluru', 'Karnataka', 12.9716, 77.5946, ['560'], ['bangalore', 'blr']],
  ['Chennai', 'Tamil Nadu', 13.0827, 80.2707, ['600'], ['madras']],
  ['Kolkata', 'West Bengal', 22.5726, 88.3639, ['700'], ['calcutta']],
  ['Hyderabad', 'Telangana', 17.385, 78.4867, ['500'], ['secunderabad']],
  ['Pune', 'Maharashtra', 18.5204, 73.8567, ['411'], ['poona']],
  ['Ahmedabad', 'Gujarat', 23.0225, 72.5714, ['380'], ['amdavad']],
  ['Jaipur', 'Rajasthan', 26.9124, 75.7873, ['302']],
  ['Lucknow', 'Uttar Pradesh', 26.8467, 80.9462, ['226']],
  ['Kochi', 'Kerala', 9.9312, 76.2673, ['682'], ['cochin', 'ernakulam']],
  ['Chandigarh', 'Chandigarh', 30.7333, 76.7794, ['160'], ['mohali', 'panchkula']],
  ['Gurugram', 'Haryana', 28.4595, 77.0266, ['122'], ['gurgaon']],
  ['Noida', 'Uttar Pradesh', 28.5355, 77.391, ['201'], ['greater noida', 'ghaziabad']],
  ['Indore', 'Madhya Pradesh', 22.7196, 75.8577, ['452']],
  ['Bhopal', 'Madhya Pradesh', 23.2599, 77.4126, ['462']],
  ['Nagpur', 'Maharashtra', 21.1458, 79.0882, ['440']],
  ['Coimbatore', 'Tamil Nadu', 11.0168, 76.9558, ['641']],
  ['Thiruvananthapuram', 'Kerala', 8.5241, 76.9366, ['695'], ['trivandrum']],
  ['Bhubaneswar', 'Odisha', 20.2961, 85.8245, ['751']],
  ['Guwahati', 'Assam', 26.1445, 91.7362, ['781']],
  ['Patna', 'Bihar', 25.5941, 85.1376, ['800']],
  ['Dehradun', 'Uttarakhand', 30.3165, 78.0322, ['248']],
  ['Goa', 'Goa', 15.4909, 73.8278, ['403'], ['panaji', 'panjim']],
  ['Visakhapatnam', 'Andhra Pradesh', 17.6868, 83.2185, ['530'], ['vizag']],
  ['Vijayawada', 'Andhra Pradesh', 16.5062, 80.648, ['520']],
  ['Mysuru', 'Karnataka', 12.2958, 76.6394, ['570'], ['mysore']],
  ['Mangaluru', 'Karnataka', 12.9141, 74.856, ['575'], ['mangalore']],
  ['Surat', 'Gujarat', 21.1702, 72.8311, ['395']],
  ['Vadodara', 'Gujarat', 22.3072, 73.1812, ['390'], ['baroda']],
  ['Nashik', 'Maharashtra', 19.9975, 73.7898, ['422']],
  ['Amritsar', 'Punjab', 31.634, 74.8723, ['143']],
  ['Ludhiana', 'Punjab', 30.901, 75.8573, ['141']],
  ['Kanpur', 'Uttar Pradesh', 26.4499, 80.3319, ['208']],
  ['Varanasi', 'Uttar Pradesh', 25.3176, 82.9739, ['221'], ['banaras', 'kashi']],
  ['Ranchi', 'Jharkhand', 23.3441, 85.3096, ['834']],
  ['Raipur', 'Chhattisgarh', 21.2514, 81.6296, ['492']],
  ['Madurai', 'Tamil Nadu', 9.9252, 78.1198, ['625']],
  ['Shimla', 'Himachal Pradesh', 31.1048, 77.1734, ['171']],
  ['Srinagar', 'Jammu and Kashmir', 34.0837, 74.7973, ['190']],
  ['Jammu', 'Jammu and Kashmir', 32.7266, 74.857, ['180']]
];

export const LOCALITIES: Locality[] = [
  ['Connaught Place', 'Delhi', '110001', 28.6315, 77.2167, ['cp']],
  ['Karol Bagh', 'Delhi', '110005', 28.6519, 77.1909],
  ['Hauz Khas', 'Delhi', '110016', 28.5494, 77.2001],
  ['Saket', 'Delhi', '110017', 28.5245, 77.2066],
  ['Lajpat Nagar', 'Delhi', '110024', 28.5677, 77.2433],
  ['Rajouri Garden', 'Delhi', '110027', 28.6492, 77.122],
  ['Greater Kailash', 'Delhi', '110048', 28.5482, 77.238, ['gk']],
  ['Vasant Kunj', 'Delhi', '110070', 28.52, 77.158],
  ['Dwarka', 'Delhi', '110075', 28.5921, 77.046],
  ['Rohini', 'Delhi', '110085', 28.7383, 77.0822],
  ['Colaba', 'Mumbai', '400005', 18.9067, 72.8147],
  ['Lower Parel', 'Mumbai', '400013', 18.9953, 72.8302],
  ['Juhu', 'Mumbai', '400049', 19.1075, 72.8263],
  ['Bandra West', 'Mumbai', '400050', 19.0596, 72.8295, ['bandra']],
  ['Andheri West', 'Mumbai', '400053', 19.1364, 72.8296, ['andheri']],
  ['Malad West', 'Mumbai', '400064', 19.1874, 72.8484, ['malad']],
  ['Chembur', 'Mumbai', '400071', 19.0522, 72.9005],
  ['Powai', 'Mumbai', '400076', 19.1176, 72.906],
  ['Thane West', 'Mumbai', '400601', 19.1972, 72.9722, ['thane']],
  ['Vashi', 'Mumbai', '400703', 19.0771, 72.9986, ['navi mumbai']],
  ['Malleshwaram', 'Bengaluru', '560003', 13.0031, 77.5643],
  ['Hebbal', 'Bengaluru', '560024', 13.0358, 77.597],
  ['Koramangala', 'Bengaluru', '560034', 12.9352, 77.6245],
  ['Indiranagar', 'Bengaluru', '560038', 12.9784, 77.6408],
  ['Jayanagar', 'Bengaluru', '560041', 12.925, 77.5938],
  ['Whitefield', 'Bengaluru', '560066', 12.9698, 77.75],
  ['JP Nagar', 'Bengaluru', '560078', 12.9063, 77.5857],
  ['Electronic City', 'Bengaluru', '560100', 12.8452, 77.6602],
  ['HSR Layout', 'Bengaluru', '560102', 12.9116, 77.6474, ['hsr']],
  ['Mylapore', 'Chennai', '600004', 13.0368, 80.2676],
  ['T. Nagar', 'Chennai', '600017', 13.0418, 80.2341, ['t nagar', 'thyagaraya nagar']],
  ['Adyar', 'Chennai', '600020', 13.0012, 80.2565],
  ['Anna Nagar', 'Chennai', '600040', 13.085, 80.2101],
  ['Velachery', 'Chennai', '600042', 12.9815, 80.218],
  ['Park Street', 'Kolkata', '700016', 22.553, 88.352],
  ['Ballygunge', 'Kolkata', '700019', 22.527, 88.365],
  ['Behala', 'Kolkata', '700034', 22.498, 88.31],
  ['Salt Lake', 'Kolkata', '700064', 22.5867, 88.4171, ['bidhannagar']],
  ['New Town', 'Kolkata', '700156', 22.5958, 88.4795, ['rajarhat']],
  ['Secunderabad', 'Hyderabad', '500003', 17.4399, 78.4983],
  ['Gachibowli', 'Hyderabad', '500032', 17.4401, 78.3489],
  ['Jubilee Hills', 'Hyderabad', '500033', 17.4326, 78.4071],
  ['Banjara Hills', 'Hyderabad', '500034', 17.4126, 78.4482],
  ['Madhapur', 'Hyderabad', '500081', 17.4483, 78.3915, ['hitec city']],
  ['Kondapur', 'Hyderabad', '500084', 17.47, 78.357],
  ['Koregaon Park', 'Pune', '411001', 18.5362, 73.894, ['kp']],
  ['Aundh', 'Pune', '411007', 18.558, 73.8075],
  ['Viman Nagar', 'Pune', '411014', 18.5679, 73.9143],
  ['Kothrud', 'Pune', '411038', 18.5074, 73.8077],
  ['Baner', 'Pune', '411045', 18.559, 73.7868],
  ['Hinjewadi', 'Pune', '411057', 18.5913, 73.7389],
  ['DLF Phase 1', 'Gurugram', '122002', 28.472, 77.093, ['dlf']],
  ['Golf Course Road', 'Gurugram', '122009', 28.449, 77.099],
  ['Sohna Road', 'Gurugram', '122018', 28.412, 77.043],
  ['Sector 18', 'Noida', '201301', 28.57, 77.326],
  ['Sector 62', 'Noida', '201309', 28.627, 77.372],
  ['Fort Kochi', 'Kochi', '682001', 9.9658, 76.2421],
  ['Edappally', 'Kochi', '682024', 10.0261, 76.3125],
  ['Kakkanad', 'Kochi', '682030', 10.0159, 76.3419],
  ['Navrangpura', 'Ahmedabad', '380009', 23.0365, 72.5611],
  ['Satellite', 'Ahmedabad', '380015', 23.03, 72.517],
  ['Bodakdev', 'Ahmedabad', '380054', 23.039, 72.51],
  ['C-Scheme', 'Jaipur', '302001', 26.911, 75.798, ['c scheme']],
  ['Malviya Nagar', 'Jaipur', '302017', 26.854, 75.815],
  ['Vaishali Nagar', 'Jaipur', '302021', 26.911, 75.743],
  ['Sector 17', 'Chandigarh', '160017', 30.7398, 76.7827],
  ['Hazratganj', 'Lucknow', '226001', 26.85, 80.946],
  ['Gomti Nagar', 'Lucknow', '226010', 26.85, 81.0]
];

const norm = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

const cityPlace = (c: City): Place => ({ label: c[0], city: c[0], lat: c[2], lng: c[3], precision: 'city' });
const localityPlace = (l: Locality): Place => ({ label: `${l[0]}, ${l[1]}`, city: l[1], lat: l[3], lng: l[4], precision: 'locality' });

export const isPincode = (s: string) => /^[1-9][0-9]{5}$/.test(s.replace(/\s/g, ''));

/** Resolve free text (area, city, "area, city" or a 6-digit PIN) to coordinates, or null. */
export function resolvePlace(input: string): Place | null {
  const raw = input.trim();
  if (!raw) return null;
  const pin = raw.replace(/\s/g, '');
  if (isPincode(pin)) {
    const exact = LOCALITIES.find((l) => l[2] === pin);
    if (exact) return { ...localityPlace(exact), label: `${exact[0]}, ${exact[1]} ${pin}` };
    const city = CITIES.find((c) => c[4].includes(pin.slice(0, 3)));
    return city ? { ...cityPlace(city), label: `${pin}, ${city[0]}`, precision: 'pin-area' } : null;
  }

  const q = norm(raw); // commas and dots become spaces: "Bandra West, Mumbai" -> "bandra west mumbai"
  const cityNames = (c: City) => [norm(c[0]), ...(c[5] ?? [])];
  const locNames = (l: Locality) => [norm(l[0]), ...(l[5] ?? [])];

  // Exact names first: "Koramangala", "Bangalore"
  const loc = LOCALITIES.find((l) => locNames(l).includes(q));
  if (loc) return localityPlace(loc);
  const city = CITIES.find((c) => cityNames(c).includes(q));
  if (city) return cityPlace(city);
  // "Indiranagar, Bangalore": a locality name at the start, its city name at the end
  for (const l of LOCALITIES) {
    for (const n of locNames(l)) {
      if (q.startsWith(n + ' ') && cityNames(CITIES.find((c) => c[0] === l[1])!).some((cn) => q.endsWith(cn))) return localityPlace(l);
    }
  }
  // Prefix match as a last resort: "kora", "hyder"
  if (q.length >= 3) {
    const lp = LOCALITIES.find((l) => locNames(l).some((n) => n.startsWith(q)));
    if (lp) return localityPlace(lp);
    const cp = CITIES.find((c) => cityNames(c).some((n) => n.startsWith(q)));
    if (cp) return cityPlace(cp);
  }
  return null;
}

/** Labels for the search box's suggestion list, localities first within each city. */
export function placeSuggestions(): string[] {
  const out: string[] = [];
  for (const c of CITIES) {
    out.push(c[0]);
    for (const l of LOCALITIES) if (l[1] === c[0]) out.push(`${l[0]}, ${l[1]}`);
  }
  return out;
}

/** Great-circle distance in kilometres. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}
