export default function TextPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="max-w-3xl mx-auto px-5 py-10 w-full">
      <h1 className="text-4xl font-bold tracking-tight">{title}</h1>
      {updated && <p className="mt-2 text-sm text-muted">Last updated {updated}</p>}
      <div className="mt-8 space-y-5 leading-relaxed text-[15px] [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_p]:text-ink/85 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-2 [&_li]:text-ink/85">
        {children}
      </div>
    </main>
  );
}
