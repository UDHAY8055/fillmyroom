"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function OwnerHome() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);

  // If nobody is logged in, send them to the login page
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) router.replace("/owner/login");
      else setEmail(data.user.email ?? "");
    });
  }, [router]);

  async function logOut() {
    await supabase.auth.signOut();
    router.replace("/owner/login");
  }

  if (email === null) return <p className="p-8 text-gray-500">Loading…</p>;

  return (
    <main className="min-h-screen w-full p-8 max-w-2xl mx-auto flex flex-col gap-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">FillMyRoom · Owner</h1>
        <button
          onClick={logOut}
          className="text-sm text-gray-600 border rounded-lg px-3 py-1"
        >
          Log out
        </button>
      </div>

      <p className="text-gray-600">Welcome, {email} 👋</p>

      <div className="border rounded-2xl p-6 bg-gray-50">
        <p className="font-semibold">Next: add your property</p>
        <p className="text-sm text-gray-500">Coming in the next step.</p>
      </div>
    </main>
  );
}