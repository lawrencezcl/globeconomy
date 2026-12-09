import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";

type Props = {
  params: Promise<{ locale: string; rest: string[] }>;
};

export default async function CatchAllNotFoundPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  notFound();
}
