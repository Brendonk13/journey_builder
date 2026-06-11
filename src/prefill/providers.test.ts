import { describe, expect, it } from "vitest";
import { sampleGraph, NODE_IDS } from "../mocks/sampleGraph";
import { createFormResolver } from "../graph/formLookup";
import { buildGraphIndex } from "../graph/traversal";
import { createProviderRegistry, prefillProviders } from "./providers";
import { upstreamFormFieldsProvider } from "./providers/upstreamFormFields";
import { globalDataProvider } from "./providers/globalData";
import type { PrefillProviderContext } from "./types";

const sampleIndex = buildGraphIndex(sampleGraph);

function contextForNode(nodeId: string): PrefillProviderContext {
  const targetNode = sampleGraph.nodes.find((node) => node.id === nodeId)!;
  return {
    graph: sampleGraph,
    graphIndex: sampleIndex,
    targetNode,
    getFormForNode: createFormResolver(sampleGraph),
  };
}

describe("upstreamFormFieldsProvider.getDisplayLabel", () => {
  it("derives the label from the current graph (not a cached snapshot)", () => {
    const ctx = contextForNode(NODE_IDS.FORM_D);
    const label = upstreamFormFieldsProvider.getDisplayLabel(
      `${NODE_IDS.FORM_B}:email`,
      ctx,
    );
    expect(label).toBe("Form B.email");
  });

  it("falls back to the key when the source node no longer exists", () => {
    const ctx = contextForNode(NODE_IDS.FORM_D);
    const label = upstreamFormFieldsProvider.getDisplayLabel(
      "missing-node:email",
      ctx,
    );
    expect(label).toBe("missing-node:email");
  });
});

describe("upstreamFormFieldsProvider.resolveValue", () => {
  it("returns the value from the upstream form's submission", () => {
    const ctx = contextForNode(NODE_IDS.FORM_D);
    const value = upstreamFormFieldsProvider.resolveValue(
      `${NODE_IDS.FORM_B}:email`,
      { ...ctx, submissions: { [NODE_IDS.FORM_B]: { email: "user@example.com" } }, globals: {} },
    );
    expect(value).toBe("user@example.com");
  });

  it("returns undefined when the upstream form has not been submitted", () => {
    const ctx = contextForNode(NODE_IDS.FORM_D);
    const value = upstreamFormFieldsProvider.resolveValue(
      `${NODE_IDS.FORM_B}:email`,
      { ...ctx, submissions: {}, globals: {} },
    );
    expect(value).toBeUndefined();
  });
});

describe("globalDataProvider.getDisplayLabel", () => {
  it("derives the label from the group definition", () => {
    const ctx = contextForNode(NODE_IDS.FORM_A);
    expect(
      globalDataProvider.getDisplayLabel("action_properties:action_id", ctx),
    ).toBe("Action Properties.action_id");
  });
});

describe("globalDataProvider.resolveValue", () => {
  it("returns the value from the runtime globals map", () => {
    const ctx = contextForNode(NODE_IDS.FORM_A);
    const value = globalDataProvider.resolveValue(
      "action_properties:action_id",
      { ...ctx, submissions: {}, globals: { action_id: "act_123" } },
    );
    expect(value).toBe("act_123");
  });
});

describe("upstreamFormFieldsProvider", () => {
  const groups = upstreamFormFieldsProvider.getOptionGroups(
    contextForNode(NODE_IDS.FORM_D),
  );

  it("produces one group per upstream form (B and A)", () => {
    expect(groups.map((group) => group.label)).toEqual(["Form B", "Form A"]);
  });

  it("badges Form B as direct and Form A as transitive", () => {
    expect(groups.find((g) => g.label === "Form B")?.badge).toBe("direct");
    expect(groups.find((g) => g.label === "Form A")?.badge).toBe("transitive");
  });

  it("excludes button fields and exposes data fields like email", () => {
    const formBOptions = groups[0].options.map((o) => o.label);
    expect(formBOptions).toContain("email");
    expect(formBOptions).not.toContain("button");
  });

  it("produces option keys that encode source node and field", () => {
    const emailOption = groups[0].options.find((o) => o.label === "email")!;
    expect(emailOption.key).toBe(`${NODE_IDS.FORM_B}:email`);
  });
});

describe("globalDataProvider", () => {
  it("offers global property groups regardless of the target node", () => {
    const groups = globalDataProvider.getOptionGroups(
      contextForNode(NODE_IDS.FORM_A),
    );
    expect(groups.map((g) => g.label)).toContain("Action Properties");
    expect(groups.flatMap((g) => g.options).length).toBeGreaterThan(0);
  });
});

describe("provider registry", () => {
  it("aggregates option groups from every registered provider", () => {
    const context = contextForNode(NODE_IDS.FORM_D);
    const allGroups = prefillProviders.flatMap((provider) =>
      provider.getOptionGroups(context),
    );
    // Upstream groups (B, A) + the two global groups.
    expect(allGroups.length).toBeGreaterThanOrEqual(4);
  });
});

describe("createProviderRegistry", () => {
  it("returns the providers unchanged when ids are unique", () => {
    const registry = createProviderRegistry([
      upstreamFormFieldsProvider,
      globalDataProvider,
    ]);
    expect(registry).toEqual([upstreamFormFieldsProvider, globalDataProvider]);
  });

  it("throws when two providers share an id", () => {
    expect(() =>
      createProviderRegistry([
        upstreamFormFieldsProvider,
        { ...upstreamFormFieldsProvider, label: "Duplicate" },
      ]),
    ).toThrow(/duplicate.*prefill.*provider.*id.*"form_field"/i);
  });
});
