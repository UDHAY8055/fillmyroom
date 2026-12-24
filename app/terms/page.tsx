import type { Metadata } from "next";
import TextPage from "@/components/TextPage";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The rules for using FillMyRoom as a traveller or a property owner.",
};

export default function TermsPage() {
  return (
    <TextPage title="Terms of use" updated="6 December 2026">
      <p>
        These terms explain how FillMyRoom works. By using the site, as a traveller or as a property owner (a
        &quot;host&quot;), you agree to them.
      </p>
      <h2>1. What FillMyRoom does</h2>
      <p>
        FillMyRoom is a listing platform. Hosts post rooms that are free for the current night; travellers send booking
        requests. The stay itself is an agreement between the traveller and the host. FillMyRoom is not the owner or
        operator of any property.
      </p>
      <h2>2. Bookings and payment</h2>
      <ul>
        <li>A request is only a booking once the host accepts it.</li>
        <li>The traveller pays online when booking: the room price shown plus a ₹49 FillMyRoom booking fee. Payments are processed by our payment partner (Razorpay); we never see card details.</li>
        <li>The host receives 100% of the room price for confirmed stays.</li>
        <li>Refunds: if the host declines, doesn&apos;t answer in time, or the traveller cancels before the host confirms, the full amount is refunded. If the traveller cancels after the host confirms, the room price is refunded and the booking fee is kept. Refunds go back to the original payment method within 5–7 working days.</li>
        <li>A &quot;night&quot; runs until 6 AM; check-out is 11 AM the next morning unless the host agrees otherwise.</li>
      </ul>
      <h2>3. Hosts</h2>
      <ul>
        <li>Hosts must have the right to rent the property and follow local laws, including guest registration and ID checks.</li>
        <li>Listings, photos and prices must be accurate. The price shown must be the price charged.</li>
        <li>Hosts should only accept requests they can honour, and keep confirmed rooms for the guest.</li>
      </ul>
      <h2>4. Travellers</h2>
      <ul>
        <li>Give your real name and a phone number you can be reached on.</li>
        <li>If your plans change, call the host as early as possible.</li>
        <li>Follow the host&apos;s house rules and carry a valid photo ID.</li>
      </ul>
      <h2>5. Removing listings</h2>
      <p>
        We may refuse, hide or remove any listing or account that is misleading, unsafe or breaks these terms.
      </p>
      <h2>6. Responsibility</h2>
      <p>
        We work to keep listings accurate, but we can&apos;t guarantee every property or guest. To the extent the law
        allows, FillMyRoom isn&apos;t responsible for disputes between hosts and travellers.
      </p>
      <h2>7. Changes</h2>
      <p>We may update these terms. The date at the top shows the latest version.</p>
    </TextPage>
  );
}
