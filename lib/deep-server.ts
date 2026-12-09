/**
 * Server-only WDI dataset access. NEVER import this from "use client" components.
 * Hydrates the runtime store on the server and exposes full synchronous queries for SSR & API routes.
 */
import deepData from "@/data/deep.json";
import { createDeepAccessors } from "@/lib/deep-core";
import { hydrateDeepData } from "@/lib/deep";
import type { DeepFile } from "@/lib/deep-types";

export * from "@/lib/deep-types";

const serverFile = deepData as DeepFile;
hydrateDeepData(serverFile);

export function getServerDeepFile(): DeepFile {
  return serverFile;
}

const accessors = createDeepAccessors(() => serverFile);

export const getDeepMeta = accessors.getDeepMeta;
export const listDeepCountries = accessors.listDeepCountries;
export const getDeepCountry = accessors.getDeepCountry;
export const getSeries = accessors.getSeries;
export const getValueAtYear = accessors.getValueAtYear;
export const availableYears = accessors.availableYears;
export const getWorldPercentile = accessors.getWorldPercentile;
export const getRanking = accessors.getRanking;
export const getIcpCategories = accessors.getIcpCategories;
export const choroplethValueForMetric = accessors.choroplethValueForMetric;
