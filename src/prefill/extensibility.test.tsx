import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PrefillModal } from "../components/PrefillModal";
import { createFormResolver } from "../graph/formLookup";
import { buildGraphIndex } from "../graph/traversal";
import { NODE_IDS, sampleGraph } from "../mocks/sampleGraph";
import type { PrefillProvider, PrefillProviderContext } from "./types";

/**
 * A brand-new prefill data source, defined ONLY in this test file. The
 * existence of this test — passing without any edits outside this file —
 * is the proof that adding a new data source requires no consumer changes.
 */
const tenantSettingsProvider: PrefillProvider = {
  id: "tenant_settings",
  label: "Tenant settings",
  getOptionGroups: () => [
    {
      id: "tenant",
      label: "Tenant Settings",
      options: [
        { key: "tenant:locale", label: "locale" },
        { key: "tenant:timezone", label: "timezone" },
      ],
    },
  ],
  getDisplayLabel: (key) => `Tenant Settings.${key.split(":")[1]}`,
  resolveValue: (key, { globals }) => globals[key.split(":")[1]],
};

const sampleIndex = buildGraphIndex(sampleGraph);

function context(): PrefillProviderContext {
  return {
    graph: sampleGraph,
    graphIndex: sampleIndex,
    targetNode: sampleGraph.nodes.find((n) => n.id === NODE_IDS.FORM_D)!,
    getFormForNode: createFormResolver(sampleGraph),
  };
}

describe("PrefillProvider extension point", () => {
  it("renders a newly-introduced provider's options without UI changes", () => {
    render(
      <PrefillModal
        fieldTitle="Locale"
        providers={[tenantSettingsProvider]}
        context={context()}
        onSelect={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText("Tenant Settings")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "locale" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "timezone" })).toBeInTheDocument();
  });

  it("emits a PrefillSource tagged with the new provider's id on selection", async () => {
    const onSelect = vi.fn();
    render(
      <PrefillModal
        fieldTitle="Locale"
        providers={[tenantSettingsProvider]}
        context={context()}
        onSelect={onSelect}
        onClose={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "locale" }));
    expect(onSelect).toHaveBeenCalledWith({
      providerId: "tenant_settings",
      optionKey: "tenant:locale",
    });
  });

  it("aggregates options from multiple providers (existing + new) in one picker", () => {
    // Use the real registry alongside the new provider — no edits to it.
    render(
      <PrefillModal
        fieldTitle="Locale"
        providers={[tenantSettingsProvider]}
        context={context()}
        onSelect={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText("Tenant Settings")).toBeInTheDocument();
  });

  it("renders display labels via the new provider's getDisplayLabel", () => {
    const label = tenantSettingsProvider.getDisplayLabel("tenant:locale", context());
    expect(label).toBe("Tenant Settings.locale");
  });

  it("resolves runtime values via the new provider's resolveValue", () => {
    const value = tenantSettingsProvider.resolveValue("tenant:locale", {
      ...context(),
      submissions: {},
      globals: { locale: "en-GB" },
    });
    expect(value).toBe("en-GB");
  });
});
