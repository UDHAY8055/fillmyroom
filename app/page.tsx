import Link from "next/link";

const TOWNS = ["Manali", "Kasol", "Shimla", "Dharamshala", "Mussoorie", "Rishikesh"];

export default function Home() {
  return (
    <main className="min-h-screen w-full max-w-2xl mx-auto p-8 flex flex-col justify-center gap-10">
      <div className="text-center flex flex-col gap-3">
        <h1 className="text-5xl font-bold">FillMyRoom</h1>
        <p className="text-xl text-gray-600">
          Arriving late? Book tonight’s empty rooms at half price.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <p className="font-semibold">Where are you staying tonight?</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {TOWNS.map((town) => (
            <Link
              key={town}
              href={`/tonight/${town.toLowerCase()}`}
              className="border rounded-xl px-4 py-4 text-center font-medium hover:border-indigo-600 hover:bg-indigo-50"
            >
              {town}
            </Link>
          ))}
        </div>
      </div>

      <Link href="/owner/login" className="text-center text-indigo-600 font-medium">
        Own a property? Post tonight’s empty room →
      </Link>
    </main>
  );
}