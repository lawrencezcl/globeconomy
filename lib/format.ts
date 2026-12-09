/**
 * Unified currency and macroeconomic metric formatting (G-1).
 * Single source of truth so labels ("GDP (current US$)") and values never contradict.
 */

function roundDec(n: number, d: number): string {
  const f = 10 ** d;
  return (Math.round(n * f + 1e-9) / f).toFixed(d);
}

export function formatUsdAmount(valueInUsd: number, locale: string): string {
  if (!Number.isFinite(valueInUsd)) return "—";
  const short = (locale || "en").split("-")[0].toLowerCase();
  const sign = valueInUsd < 0 ? "-" : "";
  const abs = Math.abs(valueInUsd);

  if (short === "zh") {
    if (abs >= 1e12) {
      return `${sign}US$${roundDec(abs / 1e12, abs >= 1e13 ? 1 : 2)} 万亿`;
    }
    if (abs >= 1e8) {
      const yi = abs / 1e8;
      return `${sign}US$${new Intl.NumberFormat("zh-CN", {
        maximumFractionDigits: yi >= 100 ? 0 : 1,
      }).format(yi)} 亿`;
    }
    if (abs >= 1e6) {
      return `${sign}US$${roundDec(abs / 1e6, 1)}M`;
    }
    return `${sign}US$${new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 0 }).format(abs)}`;
  }

  if (short === "ja") {
    if (abs >= 1e12) {
      return `${sign}US$${roundDec(abs / 1e12, abs >= 1e13 ? 1 : 2)} 兆`;
    }
    if (abs >= 1e8) {
      const oku = abs / 1e8;
      return `${sign}US$${new Intl.NumberFormat("ja-JP", {
        maximumFractionDigits: oku >= 100 ? 0 : 1,
      }).format(oku)} 億`;
    }
    if (abs >= 1e6) {
      return `${sign}US$${roundDec(abs / 1e6, 1)}M`;
    }
    return `${sign}US$${new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 0 }).format(abs)}`;
  }

  if (abs >= 1e12) {
    return `${sign}US$${roundDec(abs / 1e12, abs >= 1e13 ? 1 : 2)}T`;
  }
  if (abs >= 1e9) {
    return `${sign}US$${roundDec(abs / 1e9, abs >= 1e11 ? 0 : 1)}B`;
  }
  if (abs >= 1e6) {
    return `${sign}US$${roundDec(abs / 1e6, 1)}M`;
  }
  return `${sign}US$${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(abs)}`;
}

export function formatPerCapitaUsd(valueInUsd: number, locale: string): string {
  if (!Number.isFinite(valueInUsd)) return "—";
  const intlLoc = locale.startsWith("zh")
    ? "zh-CN"
    : locale.startsWith("ja")
      ? "ja-JP"
      : locale.startsWith("de")
        ? "de-DE"
        : "en-US";
  return `US$${new Intl.NumberFormat(intlLoc, { maximumFractionDigits: 0 }).format(
    Math.round(valueInUsd),
  )}`;
}

export function formatPct(value: number, locale: string): string {
  if (!Number.isFinite(value)) return "—";
  const intlLoc = locale.startsWith("zh") ? "zh-CN" : "en-US";
  return `${new Intl.NumberFormat(intlLoc, { maximumFractionDigits: 1 }).format(value)}%`;
}
