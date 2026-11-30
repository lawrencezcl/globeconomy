import { setRequestLocale } from "next-intl/server";
import { Explorer } from "@/components/globe/Explorer";

type Props = {
  params: Promise<{ locale: string }>;
};

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <Explorer />;
}
