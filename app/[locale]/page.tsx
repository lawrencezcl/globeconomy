import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";
import { Explorer } from "@/components/globe/Explorer";

type Props = {
  params: Promise<{ locale: string }>;
};

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <Suspense
      fallback={
        <div className="flex h-[100dvh] items-center justify-center bg-[#030712] text-sm text-zinc-400">
          …
        </div>
      }
    >
      <Explorer />
    </Suspense>
  );
}
