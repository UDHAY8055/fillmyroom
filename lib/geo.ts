// Approximate town-centre coordinates [lat, lng] for "Nearby" (a few km off is fine)
export const COORDS: Record<string, [number, number]> = {
  Manali: [32.24, 77.19], "Old Manali": [32.26, 77.18], Solang: [32.32, 77.16], Kasol: [32.01, 77.31],
  Tosh: [32.02, 77.45], Malana: [32.06, 77.26], Jibhi: [31.59, 77.37], "Tirthan Valley": [31.64, 77.45],
  Kullu: [31.96, 77.11], Bhuntar: [31.88, 77.15], Naggar: [32.11, 77.17], Shimla: [31.1, 77.17],
  Kufri: [31.1, 77.27], Mashobra: [31.13, 77.23], Narkanda: [31.26, 77.46], Chail: [30.97, 77.2],
  Kasauli: [30.9, 76.96], Solan: [30.9, 77.1], Parwanoo: [30.84, 76.96], Dharamshala: [32.22, 76.32],
  "McLeod Ganj": [32.24, 76.32], Bhagsu: [32.24, 76.33], Dharamkot: [32.25, 76.32], "Bir Billing": [32.05, 76.72],
  Palampur: [32.11, 76.54], Dalhousie: [32.54, 75.97], Khajjiar: [32.55, 76.06], Chamba: [32.55, 76.13],
  Kaza: [32.23, 78.07], Keylong: [32.57, 77.03], Sissu: [32.48, 77.12], Kalpa: [31.54, 78.26],
  Sangla: [31.43, 78.26], Chitkul: [31.35, 78.44], "Rekong Peo": [31.54, 78.27], Mandi: [31.71, 76.93],
  Barot: [32.03, 76.85], Bilaspur: [31.33, 76.76], Hamirpur: [31.68, 76.52], Una: [31.47, 76.27], Nahan: [30.56, 77.3],
  Rishikesh: [30.09, 78.27], Haridwar: [29.95, 78.16], Dehradun: [30.32, 78.03], Mussoorie: [30.46, 78.07],
  Landour: [30.46, 78.1], Dhanaulti: [30.43, 78.24], Kanatal: [30.41, 78.35], Nainital: [29.38, 79.46],
  Bhimtal: [29.34, 79.56], Mukteshwar: [29.47, 79.65], Ranikhet: [29.64, 79.43], Almora: [29.6, 79.66],
  Kausani: [29.84, 79.6], Binsar: [29.7, 79.75], "Jim Corbett": [29.53, 78.77], Ramnagar: [29.39, 79.13],
  Auli: [30.53, 79.57], Joshimath: [30.56, 79.56], Chopta: [30.48, 79.17], Lansdowne: [29.84, 78.68],
  Chakrata: [30.7, 77.87], Tehri: [30.38, 78.48], Kedarnath: [30.73, 79.07], Badrinath: [30.74, 79.49],
  Guptkashi: [30.52, 79.08], Uttarkashi: [30.73, 78.44], Pithoragarh: [29.58, 80.22], Munsiyari: [30.07, 80.24],
  Rudraprayag: [30.28, 78.98], Devprayag: [30.15, 78.6], Haldwani: [29.22, 79.51], Kathgodam: [29.27, 79.54],
  Srinagar: [34.08, 74.8], Gulmarg: [34.05, 74.38], Pahalgam: [34.02, 75.32], Sonamarg: [34.3, 75.29],
  Patnitop: [33.08, 75.33], Jammu: [32.73, 74.86], Katra: [32.99, 74.93], Doodhpathri: [33.87, 74.56],
  Yusmarg: [33.83, 74.66], Bhaderwah: [32.98, 75.71], Leh: [34.15, 77.58], "Nubra Valley": [34.55, 77.56],
  Hunder: [34.58, 77.48], Turtuk: [34.85, 76.83], Pangong: [33.76, 78.67], Kargil: [34.55, 76.13],
  Amritsar: [31.63, 74.87], Ludhiana: [30.9, 75.85], Jalandhar: [31.33, 75.58], Patiala: [30.34, 76.39],
  Mohali: [30.7, 76.72], Kharar: [30.75, 76.65], Zirakpur: [30.64, 76.82], Bathinda: [30.21, 74.95],
  "Anandpur Sahib": [31.24, 76.5], Pathankot: [32.27, 75.65], Rupnagar: [30.97, 76.53], Chandigarh: [30.73, 76.78],
  Panchkula: [30.69, 76.86], "Morni Hills": [30.7, 77.08], Gurugram: [28.46, 77.03], Faridabad: [28.41, 77.32],
  Kurukshetra: [29.97, 76.88], Ambala: [30.38, 76.78], Karnal: [29.69, 76.99], Panipat: [29.39, 76.97],
  Sonipat: [28.99, 77.02], Hisar: [29.15, 75.72], Rohtak: [28.9, 76.61], Delhi: [28.65, 77.23], "New Delhi": [28.61, 77.21],
  Agra: [27.18, 78.01], Mathura: [27.49, 77.67], Vrindavan: [27.58, 77.7], Varanasi: [25.32, 82.99],
  Prayagraj: [25.44, 81.85], Ayodhya: [26.8, 82.2], Lucknow: [26.85, 80.95], Noida: [28.54, 77.39],
  "Greater Noida": [28.47, 77.5], Ghaziabad: [28.67, 77.45], Meerut: [28.98, 77.71], Kanpur: [26.45, 80.33],
  Gorakhpur: [26.76, 83.37], Jhansi: [25.45, 78.57], Jaipur: [26.91, 75.79], Udaipur: [24.59, 73.71],
  Jodhpur: [26.24, 73.02], Jaisalmer: [26.92, 70.91], Pushkar: [26.49, 74.55], Ajmer: [26.45, 74.64],
  "Mount Abu": [24.59, 72.71], Bikaner: [28.02, 73.31], "Sawai Madhopur": [26.02, 76.35], Neemrana: [27.99, 76.38],
  Chittorgarh: [24.88, 74.62], Kumbhalgarh: [25.15, 73.59], Alwar: [27.55, 76.61],
};

// Distance in km between two points
export function km(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Map pin for a listing. Listings don't store exact coordinates yet, so each one gets a
// steady spot within ~2 km of its town centre (same id → same spot every time).
export function pinFor(id: string, town: string): [number, number] | null {
  const c = COORDS[town];
  if (!c) return null;
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const angle = ((h % 1000) / 1000) * 2 * Math.PI;
  const r = 0.004 + (((h >>> 10) % 1000) / 1000) * 0.012;
  return [c[0] + r * Math.sin(angle), c[1] + r * Math.cos(angle) * 1.15];
}
