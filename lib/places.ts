export type Place = { name: string; state: string };

const RAW: Record<string, string[]> = {
  "Himachal Pradesh": [
    "Manali", "Old Manali", "Solang", "Kasol", "Tosh", "Malana", "Jibhi", "Tirthan Valley",
    "Kullu", "Bhuntar", "Naggar", "Shimla", "Kufri", "Mashobra", "Narkanda", "Chail",
    "Kasauli", "Solan", "Parwanoo", "Dharamshala", "McLeod Ganj", "Bhagsu", "Dharamkot",
    "Bir Billing", "Palampur", "Dalhousie", "Khajjiar", "Chamba", "Kaza", "Keylong",
    "Sissu", "Kalpa", "Sangla", "Chitkul", "Rekong Peo", "Mandi", "Barot", "Bilaspur",
    "Hamirpur", "Una", "Nahan",
  ],
  Uttarakhand: [
    "Rishikesh", "Haridwar", "Dehradun", "Mussoorie", "Landour", "Dhanaulti", "Kanatal",
    "Nainital", "Bhimtal", "Mukteshwar", "Ranikhet", "Almora", "Kausani", "Binsar",
    "Jim Corbett", "Ramnagar", "Auli", "Joshimath", "Chopta", "Lansdowne", "Chakrata",
    "Tehri", "Kedarnath", "Badrinath", "Guptkashi", "Uttarkashi", "Pithoragarh",
    "Munsiyari", "Rudraprayag", "Devprayag", "Haldwani", "Kathgodam",
  ],
  "Jammu & Kashmir": [
    "Srinagar", "Gulmarg", "Pahalgam", "Sonamarg", "Patnitop", "Jammu", "Katra",
    "Doodhpathri", "Yusmarg", "Bhaderwah",
  ],
  Ladakh: ["Leh", "Nubra Valley", "Hunder", "Turtuk", "Pangong", "Kargil"],
  Punjab: [
    "Amritsar", "Ludhiana", "Jalandhar", "Patiala", "Mohali", "Kharar", "Zirakpur",
    "Bathinda", "Anandpur Sahib", "Pathankot", "Rupnagar",
  ],
  Chandigarh: ["Chandigarh"],
  Haryana: [
    "Panchkula", "Morni Hills", "Gurugram", "Faridabad", "Kurukshetra", "Ambala",
    "Karnal", "Panipat", "Sonipat", "Hisar", "Rohtak",
  ],
  Delhi: ["Delhi", "New Delhi"],
  "Uttar Pradesh": [
    "Agra", "Mathura", "Vrindavan", "Varanasi", "Prayagraj", "Ayodhya", "Lucknow",
    "Noida", "Greater Noida", "Ghaziabad", "Meerut", "Kanpur", "Gorakhpur", "Jhansi",
  ],
  Rajasthan: [
    "Jaipur", "Udaipur", "Jodhpur", "Jaisalmer", "Pushkar", "Ajmer", "Mount Abu",
    "Bikaner", "Sawai Madhopur", "Neemrana", "Chittorgarh", "Kumbhalgarh", "Alwar",
  ],
};

export const PLACES: Place[] = Object.entries(RAW).flatMap(([state, names]) =>
  names.map((name) => ({ name, state }))
);

// "McLeod Ganj" -> "mcleod-ganj" (used in page links)
export function slugify(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export function findPlace(slug: string) {
  return PLACES.find((p) => slugify(p.name) === slug);
}

// Best matches first: starts with what you typed, then any word starts with it, then anything containing it
export function searchPlaces(query: string, limit = 6): Place[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const starts = PLACES.filter((p) => p.name.toLowerCase().startsWith(q));
  const word = PLACES.filter(
    (p) => !starts.includes(p) && p.name.toLowerCase().split(/[\s-]+/).some((w) => w.startsWith(q))
  );
  const contains = PLACES.filter(
    (p) =>
      !starts.includes(p) &&
      !word.includes(p) &&
      (p.name.toLowerCase().includes(q) || p.state.toLowerCase().includes(q))
  );
  return [...starts, ...word, ...contains].slice(0, limit);
}

export const POPULAR: Place[] = [
  "Manali", "Shimla", "Rishikesh", "Kasol", "Mussoorie", "Dharamshala",
  "Nainital", "Srinagar", "Leh", "Amritsar", "Jaipur", "Udaipur",
]
  .map((n) => PLACES.find((p) => p.name === n))
  .filter((p): p is Place => Boolean(p));

// Earthy colour per state, used for place tiles until we have photos
export const STATE_COLORS: Record<string, [string, string]> = {
  "Himachal Pradesh": ["#C98B6B", "#7A3E22"],
  Uttarakhand: ["#8FA77F", "#4E6B43"],
  "Jammu & Kashmir": ["#A7B3C2", "#5B6878"],
  Ladakh: ["#B9C4CF", "#6E7E8F"],
  Punjab: ["#E0B48A", "#A65A35"],
  Chandigarh: ["#C9B48F", "#7A6142"],
  Haryana: ["#D6A77A", "#9A6235"],
  Delhi: ["#B79C85", "#6E5543"],
  "Uttar Pradesh": ["#D9B39A", "#8C4A2B"],
  Rajasthan: ["#E2B07A", "#B0602E"],
};
// Short "why go" lines for suggestions, like Airbnb's destination hints
export const TAGLINES: Record<string, string> = {
  Manali: "Snow, cafés and late Volvo arrivals",
  "Old Manali": "Backpacker lanes and riverside cafés",
  Kasol: "Riverside stays in Parvati Valley",
  Shimla: "Classic hill station",
  Dharamshala: "Mountains and monasteries",
  "McLeod Ganj": "Little Lhasa, great views",
  "Bir Billing": "Paragliding capital",
  Kasauli: "Quiet pine-forest getaway",
  Rishikesh: "Ganga, yoga and rafting",
  Haridwar: "Ganga aarti town",
  Mussoorie: "Queen of the hills",
  Nainital: "Lakeside hill town",
  Auli: "Ski slopes and Himalayan views",
  Srinagar: "Houseboats on Dal Lake",
  Gulmarg: "Meadows and gondola rides",
  Leh: "High-altitude adventure",
  Amritsar: "Golden Temple city",
  Chandigarh: "A planned city of gardens",
  Jaipur: "The Pink City",
  Udaipur: "City of lakes",
  Jaisalmer: "Golden fort and desert camps",
  Pushkar: "Holy lake and camel fair",
  Agra: "Home of the Taj Mahal",
  Varanasi: "Ghats and evening aarti",
  Delhi: "The capital, late flights welcome",
  "New Delhi": "The capital, late flights welcome",
  Katra: "Base for Vaishno Devi",
  Dalhousie: "Colonial charm in the pines",
  Jibhi: "Wooden homestays by the stream",
  "Tirthan Valley": "Trout streams and forests",
};

export const tagline = (p: Place) => TAGLINES[p.name] ?? p.state;
