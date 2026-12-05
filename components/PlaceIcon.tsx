import type { Place } from "@/lib/places";

type Kind = "mountain" | "snow" | "lake" | "river" | "temple" | "city" | "fort" | "desert" | "forest" | "monument" | "nearby" | "recent";

const BY_NAME: Record<string, Kind> = {
  Gulmarg: "snow", Auli: "snow", Solang: "snow", Sonamarg: "snow", Kufri: "snow", Narkanda: "snow", Sissu: "snow",
  Nainital: "lake", Bhimtal: "lake", Udaipur: "lake", Srinagar: "lake", Pangong: "lake", Pushkar: "lake", Khajjiar: "lake",
  Rishikesh: "river", Haridwar: "river", Varanasi: "river", Prayagraj: "river", Devprayag: "river", Kasol: "river",
  Rudraprayag: "river", Tosh: "river",
  Amritsar: "temple", Vrindavan: "temple", Mathura: "temple", Ayodhya: "temple", Kedarnath: "temple", Badrinath: "temple",
  Katra: "temple", "Anandpur Sahib": "temple", "McLeod Ganj": "temple", Kurukshetra: "temple", Guptkashi: "temple",
  Agra: "monument", Lucknow: "monument", "New Delhi": "monument", Delhi: "monument",
  Jaisalmer: "desert", Bikaner: "desert", Sam: "desert", Khuri: "desert", Barmer: "desert", Phalodi: "desert", Osian: "desert",
  Chandratal: "lake", "Prashar Lake": "lake", "Renuka Ji": "lake", Rewalsar: "lake", Sattal: "lake", Naukuchiatal: "lake",
  "Tso Moriri": "lake", Mansar: "lake", Sanasar: "lake",
  Ranthambore: "forest", "Sawai Madhopur": "forest", Sariska: "forest", Dudhwa: "forest", Pangot: "forest", Kotdwar: "forest",
  "Fatehpur Sikri": "monument", Sarnath: "temple", Kushinagar: "temple", Shravasti: "temple", Chitrakoot: "temple",
  Govardhan: "temple", Barsana: "temple", Vindhyachal: "temple", "Khatu Shyam": "temple", Nathdwara: "temple",
  Ranakpur: "temple", Deshnoke: "temple", "Naina Devi": "temple", Jwalamukhi: "temple", Chintpurni: "temple",
  Deotsidh: "temple", Jageshwar: "temple", "Paonta Sahib": "temple", Hemis: "temple", Thiksey: "temple", Alchi: "temple",
  Likir: "temple", Lamayuru: "temple", Diskit: "temple", "Talwandi Sabo": "temple", "Kiratpur Sahib": "temple",
  "Fatehgarh Sahib": "temple", "Sultanpur Lodhi": "temple", "Dera Baba Nanak": "temple", "Tarn Taran": "temple",
  Gangotri: "temple", Barkot: "river", Harsil: "river", Uttarkashi: "river", Manikaran: "river", Chunar: "fort",
  Bhangarh: "fort", "Connaught Place": "monument", "Old Delhi": "monument", Masroor: "temple",
  Kaza: "snow", Kibber: "snow", Langza: "snow", Hanle: "snow", Padum: "snow", Drass: "snow", Gurez: "snow", Mana: "snow",
  "Jim Corbett": "forest", Ramnagar: "forest", "Tirthan Valley": "forest", Jibhi: "forest", Kasauli: "forest",
  Chopta: "forest", Binsar: "forest", Lansdowne: "forest", Dalhousie: "forest", Barot: "forest", "Morni Hills": "forest",
  Landour: "forest", Kanatal: "forest", Dhanaulti: "forest", Chail: "forest",
};

const BY_STATE: Record<string, Kind> = {
  "Himachal Pradesh": "mountain", Uttarakhand: "mountain", "Jammu & Kashmir": "mountain", Ladakh: "mountain",
  Punjab: "city", Chandigarh: "city", Haryana: "city", Delhi: "city", "Uttar Pradesh": "city", Rajasthan: "fort",
};

// Soft background + matching line colour for each kind
const STYLE: Record<Kind, { bg: string; fg: string }> = {
  mountain: { bg: "#EAF1F7", fg: "#3E6E96" },
  snow: { bg: "#EEF3FB", fg: "#4F72B8" },
  lake: { bg: "#E6F4F4", fg: "#2F8582" },
  river: { bg: "#E8F3EC", fg: "#3F8A5A" },
  temple: { bg: "#FBF0E3", fg: "#B26A1E" },
  city: { bg: "#EEF4E9", fg: "#4E7F3A" },
  fort: { bg: "#FBEDE6", fg: "#B0562E" },
  desert: { bg: "#FBF3DF", fg: "#A9791A" },
  forest: { bg: "#E9F3E6", fg: "#3C7A36" },
  monument: { bg: "#F4EEF8", fg: "#7A5596" },
  nearby: { bg: "#F1F1F1", fg: "#222222" },
  recent: { bg: "#F1F1F1", fg: "#222222" },
};

export function placeKind(p: Place): Kind {
  return BY_NAME[p.name] ?? BY_STATE[p.state] ?? "mountain";
}

function Art({ kind }: { kind: Kind }) {
  switch (kind) {
    case "mountain":
      return (
        <>
          <path d="M6 36 L18 18 L25 27 L31 20 L42 36 Z" />
          <path d="M15 22.5 L18 18 L21 22.5 M28.5 23.5 L31 20 L33.5 23.5" />
          <circle cx="36" cy="11" r="3" />
          <path d="M6 40 H42" />
        </>
      );
    case "snow":
      return (
        <>
          <path d="M5 38 L18 19 L26 29 L32 22 L43 38 Z" />
          <path d="M14 25 L18 19 L22 25 L20 24 L18 26 L16 24 Z" />
          <path d="M37 8 V16 M33 12 H41 M34 9 L40 15 M40 9 L34 15" />
        </>
      );
    case "lake":
      return (
        <>
          <path d="M5 26 L14 16 L20 22 L27 14 L37 26" />
          <path d="M6 31 Q10 29 14 31 T22 31 T30 31 T38 31 T44 31" />
          <path d="M8 37 Q12 35 16 37 T24 37 T32 37 T40 37" />
          <path d="M28 30 L33 30 L31 27 Z" />
        </>
      );
    case "river":
      return (
        <>
          <path d="M12 26 V14 L17 9 L22 14 V26" />
          <path d="M15 26 V20 H19 V26" />
          <path d="M29 26 V18 H38 V26 M28 18 L33.5 13 L39 18" />
          <path d="M5 31 Q10 28 15 31 T25 31 T35 31 T44 31" />
          <path d="M5 37 Q10 34 15 37 T25 37 T35 37 T44 37" />
        </>
      );
    case "temple":
      return (
        <>
          <path d="M24 5 V9" />
          <path d="M17 22 Q17 11 24 9 Q31 11 31 22 Z" />
          <path d="M11 22 H37 V38 H11 Z" />
          <path d="M21 38 V30 Q24 26 27 30 V38" />
          <path d="M7 38 H41" />
        </>
      );
    case "city":
      return (
        <>
          <path d="M8 38 V20 H18 V38 M18 38 V12 H29 V38 M29 38 V24 H36 V38" />
          <path d="M11 24 H15 M11 29 H15 M21 17 H26 M21 22 H26 M21 27 H26" />
          <path d="M40 38 V31 M37 31 Q40 22 43 31 Z" />
          <path d="M5 38 H45" />
        </>
      );
    case "fort":
      return (
        <>
          <path d="M8 38 V18 H12 V21 H16 V18 H20 V24 H28 V18 H32 V21 H36 V18 H40 V38" />
          <path d="M20 38 V31 Q24 26 28 31 V38" />
          <path d="M12 27 H15 M33 27 H36" />
          <path d="M5 38 H43" />
        </>
      );
    case "desert":
      return (
        <>
          <circle cx="34" cy="13" r="4" />
          <path d="M4 34 Q14 24 24 31 Q32 26 44 33" />
          <path d="M4 40 Q16 34 28 39 Q36 36 44 39" />
          <path d="M13 30 V22 M10 25 V22 Q10 20 13 21 M16 26 V23 Q16 21 13 22" />
        </>
      );
    case "forest":
      return (
        <>
          <path d="M14 9 L7 22 H11 L5 31 H23 L17 22 H21 Z" />
          <path d="M14 31 V37" />
          <path d="M32 13 L26 24 H29 L24 32 H40 L35 24 H38 Z" />
          <path d="M32 32 V37" />
          <path d="M4 38 H44" />
        </>
      );
    case "monument":
      return (
        <>
          <path d="M16 24 Q16 12 24 10 Q32 12 32 24" />
          <path d="M24 6 V10" />
          <path d="M13 24 H35 V38 H13 Z" />
          <path d="M21 38 V31 Q24 27 27 31 V38" />
          <path d="M8 38 V18 M8 15 V13 M40 38 V18 M40 15 V13" />
          <path d="M5 38 H43" />
        </>
      );
    case "nearby":
      return <path d="M38 10 L10 22 L22 26 L26 38 Z" />;
    case "recent":
      return (
        <>
          <circle cx="24" cy="24" r="14" />
          <path d="M24 16 V24 L30 28" />
        </>
      );
  }
}

// Airbnb-style destination tile: soft colour square with a line drawing
export default function PlaceIcon({
  place,
  kind,
  size = 56,
  fill = false,
}: {
  place?: Place;
  kind?: Kind;
  size?: number;
  fill?: boolean; // stretch to the parent (big destination tiles)
}) {
  const k = kind ?? (place ? placeKind(place) : "mountain");
  const s = STYLE[k];
  return (
    <span
      className={`shrink-0 grid place-items-center ${fill ? "absolute inset-0 rounded-2xl" : "rounded-xl"}`}
      style={fill ? { background: s.bg } : { width: size, height: size, background: s.bg }}
      aria-hidden
    >
      <svg
        width={fill ? "55%" : size * 0.66}
        height={fill ? "55%" : size * 0.66}
        viewBox="0 0 48 48"
        fill="none"
        stroke={s.fg}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Art kind={k} />
      </svg>
    </span>
  );
}
