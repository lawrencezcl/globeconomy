import { setRequestLocale } from "next-intl/server";
import { CompareStudio } from "@/components/workbench/CompareStudio";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ c?: string }>;
};

export default async function ComparePage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { c } = await searchParams;
  setRequestLocale(locale);

  const isos = (c ?? "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  return (
    <main className="min-h-[100dvh] bg-[#030712] px-4 py-6 sm:px-8">
      <CompareStudio isos={isos} locale={locale} />
    </main>
  );
}