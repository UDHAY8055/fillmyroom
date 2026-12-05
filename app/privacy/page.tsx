import type { Metadata } from "next";
import TextPage from "@/components/TextPage";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What information FillMyRoom collects and how it is used.",
};

export default function PrivacyPage() {
  return (
    <TextPage title="Privacy" updated="6 December 2026">
      <p>We collect only what&apos;s needed to connect travellers with hosts for tonight.</p>
      <h2>What we collect</h2>
      <ul>
        <li><strong>Travellers:</strong> name, phone number and arrival time when you send a booking request.</li>
        <li><strong>Hosts:</strong> email and password (for your account), property details, photos and phone number.</li>
        <li><strong>On your device:</strong> your saved places and trips are stored in your own browser, not on our servers.</li>
      </ul>
      <h2>Who sees it</h2>
      <ul>
        <li>A traveller&apos;s name, phone and arrival time are shown only to the host of the property they requested.</li>
        <li>A host&apos;s phone number is shown only to travellers whose booking the host has accepted.</li>
        <li>Property names, towns, photos and prices are public, so travellers can find them.</li>
      </ul>
      <h2>How it&apos;s stored</h2>
      <p>
        Data is stored with our database provider, Supabase, in their Mumbai (India) region, and the site is served by
        Vercel. We don&apos;t sell your information.
      </p>
      <h2>Your choices</h2>
      <p>
        Hosts can edit or remove their property from the dashboard. To have a booking request or account deleted,
        contact us and we&apos;ll remove it.
      </p>
    </TextPage>
  );
}
