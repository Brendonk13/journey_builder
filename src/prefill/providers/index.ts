import type { PrefillProvider } from "../types";
import { upstreamFormFieldsProvider } from "./upstreamFormFields";
import { globalDataProvider } from "./globalData";

/**
 * Build a validated registry of providers. Throws at import time if two
 * providers share an id — silent id collisions would route stored mappings
 * to the wrong provider, with no obvious way to detect it after the fact.
 */
export function createProviderRegistry(
  providers: PrefillProvider[],
): PrefillProvider[] {
  const seen = new Set<string>();
  for (const provider of providers) {
    if (seen.has(provider.id)) {
      throw new Error(
        `Duplicate prefill provider id: "${provider.id}". ` +
          "Provider ids are used to route stored mappings — they must be unique.",
      );
    }
    seen.add(provider.id);
  }
  return providers;
}

/**
 * The active prefill data sources, in display order.
 *
 * Extension point:
 *   - ADD a source    -> implement a PrefillProvider, append it here.
 *   - REMOVE a source -> delete its entry.
 *   - REORDER sources -> reorder this array.
 * No other code changes are required.
 */
export const prefillProviders: PrefillProvider[] = createProviderRegistry([
  upstreamFormFieldsProvider,
  globalDataProvider,
]);
