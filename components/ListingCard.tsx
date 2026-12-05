import Link from "next/link";
import HeartButton from "@/components/HeartButton";
import { discount, isWholePlace, rupees, typeStyle } from "@/lib/listing";
import { ratingText, type Rating } from "@/lib/ratings";

export type ListingCardData = {
  offerId?: string | null; // tonight's offer (if any)
  propertyId: string;
  name: string;
  propertyType: string;
  town: string;
  photo?: string | null;
  normalPrice: number;
  price?: number | null; // tonight's price (if available)
  roomsLeft?: number | null;
  maxGuests?: number | null;
  latestCheckin?: string | null;
  rating?: Rating | null;
};

export default function ListingCard({
  data,
  className = "",
}: {
  data: ListingCardData;
  className?: string;
}) {
  const s = typeStyle(data.propertyType);
  const available = !!data.offerId && data.price != null;
  const off = available ? discount(data.price!, data.normalPrice) : 0;

  const body = (
    <>
      <div
        className="relative aspect-square rounded-2xl overflow-hidden grid place-items-center text-5xl transition group-hover:brightness-95"
        style={{ backgroundImage: `linear-gradient(135deg, ${s.from}, ${s.to})` }}
      >
        {data.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={data.photo} alt={data.name} loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          s.emoji
        )}
        {available && off > 0 && (
          <span className="absolute top-3 left-3 bg-white text-ink text-xs font-semibold rounded-full px-3 py-1 shadow">
            {off}% off tonight
          </span>
        )}
        {!available && (
          <span className="absolute top-3 left-3 bg-white/90 text-muted text-xs font-semibold rounded-full px-3 py-1 shadow">
            Not posted tonight
          </span>
        )}
        {available && !isWholePlace(data.propertyType) && data.roomsLeft != null && data.roomsLeft <= 2 && (
          <span className="absolute bottom-3 left-3 bg-black/60 text-white text-xs font-semibold rounded-full px-3 py-1">
            Only {data.roomsLeft} left
          </span>
        )}
        <HeartButton propertyId={data.propertyId} className="absolute top-3 right-3" />
      </div>
      <div className="mt-3 flex items-start justify-between gap-2">
        <h3 className="text-sm font-semibold truncate">
          {s.label} in {data.town}
        </h3>
        <span className="shrink-0 text-sm">{ratingText(data.rating)}</span>
      </div>
      <p className="text-sm text-muted truncate">{data.name}</p>
      {(data.maxGuests || data.latestCheckin) && (
        <p className="text-sm text-muted truncate">
          {data.maxGuests ? `Up to ${data.maxGuests} guests` : ""}
          {data.maxGuests && data.latestCheckin && available ? " · " : ""}
          {available && data.latestCheckin ? `check in by ${data.latestCheckin}` : ""}
        </p>
      )}
      <p className="text-sm mt-0.5">
        {available ? (
          <>
            <span className="font-semibold">{rupees(data.price!)}</span>{" "}
            <span className="text-muted line-through">{rupees(data.normalPrice)}</span> night
          </>
        ) : (
          <span className="text-muted">Usually {rupees(data.normalPrice)} night</span>
        )}
      </p>
    </>
  );

  return available ? (
    <Link href={`/book/${data.offerId}`} className={`group block ${className}`}>
      {body}
    </Link>
  ) : (
    <Link href={`/stay/${data.propertyId}`} className={`group block ${className}`}>
      {body}
    </Link>
  );
}
