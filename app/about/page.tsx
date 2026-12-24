import type { Metadata } from "next";
import Link from "next/link";
import TextPage from "@/components/TextPage";

export const metadata: Metadata = {
  title: "About us",
  description: "FillMyRoom connects owners with rooms still empty tonight and travellers arriving late, at up to half price.",
};

export default function AboutPage() {
  return (
    <TextPage title="About FillMyRoom">
      <p className="text-lg">
        Every night across the hills, good rooms stay empty while tired travellers arrive late and pay full price, or
        walk from door to door bargaining. FillMyRoom fixes both.
      </p>
      <h2>Something is better than nothing</h2>
      <p>
        An empty room earns its owner nothing. When a room is still free in the evening, the owner posts it on
        FillMyRoom at up to half price. A traveller reaching Manali at 11 PM, or Rishikesh at 1 AM, books it in a minute
        and pays at the door. The owner earns, the traveller saves.
      </p>
      <h2>Built for late nights</h2>
      <ul>
        <li>Tonight only: every deal is for the night you&apos;re in.</li>
        <li>After midnight still counts as last night, until 6 AM.</li>
        <li>Check out at 11 AM the next morning.</li>
        <li>Pay securely online. Full refund if the owner can&apos;t take you.</li>
      </ul>
      <h2>Where we are</h2>
      <p>
        Rooms, homestays, farmhouses and villas across North India, from Manali, Kasol and Shimla to Rishikesh,
        Mussoorie, Srinagar, Leh, Amritsar and Jaipur.
      </p>
      <p className="pt-4">
        <Link href="/" className="font-semibold text-clay underline">Find a room for tonight</Link>
        {" · "}
        <Link href="/host" className="font-semibold text-clay underline">Post your empty room</Link>
      </p>
    </TextPage>
  );
}
