import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { PrefillModal } from "./PrefillModal";
import { prefillProviders } from "../prefill/providers";
import { createFormResolver } from "../graph/formLookup";
import { buildGraphIndex } from "../graph/traversal";
import { sampleGraph, NODE_IDS } from "../mocks/sampleGraph";
import type { PrefillProviderContext } from "../prefill/types";

const sampleIndex = buildGraphIndex(sampleGraph);

function context(): PrefillProviderContext {
  return {
    graph: sampleGraph,
    graphIndex: sampleIndex,
    targetNode: sampleGraph.nodes.find((n) => n.id === NODE_IDS.FORM_D)!,
    getFormForNode: createFormResolver(sampleGraph),
  };
}

describe("PrefillModal", () => {
  it("renders option groups from all providers", () => {
    render(
      <PrefillModal
        fieldTitle="Email"
        providers={prefillProviders}
        context={context()}
        onSelect={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText("Form B")).toBeInTheDocument();
    expect(screen.getByText("Form A")).toBeInTheDocument();
    expect(screen.getByText("Action Properties")).toBeInTheDocument();
  });

  it("emits a composed PrefillSource when an option is chosen", async () => {
    const onSelect = vi.fn();
    render(
      <PrefillModal
        fieldTitle="Email"
        providers={prefillProviders}
        context={context()}
        onSelect={onSelect}
        onClose={vi.fn()}
      />,
    );

    // Narrow to Form A's email option via search, then click it.
    await userEvent.type(screen.getByPlaceholderText("Search fields"), "email");
    const emailButtons = screen.getAllByRole("button", { name: "email" });
    await userEvent.click(emailButtons[emailButtons.length - 1]);

    expect(onSelect).toHaveBeenCalledTimes(1);
    const arg = onSelect.mock.calls[0][0];
    expect(arg.providerId).toBe("form_field");
    expect(arg.optionKey).toMatch(/^form-[a-z0-9-]+:email$/);
  });
});

describe("PrefillModal accessibility", () => {
  it("calls onClose when Escape is pressed", async () => {
    const onClose = vi.fn();
    render(
      <PrefillModal
        fieldTitle="Email"
        providers={prefillProviders}
        context={context()}
        onSelect={vi.fn()}
        onClose={onClose}
      />,
    );
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("returns focus to the previously-focused element when unmounted", async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Open
          </button>
          {open && (
            <PrefillModal
              fieldTitle="Email"
              providers={prefillProviders}
              context={context()}
              onSelect={vi.fn()}
              onClose={() => setOpen(false)}
            />
          )}
        </>
      );
    }
    render(<Harness />);
    const opener = screen.getByRole("button", { name: "Open" });
    opener.focus();
    expect(document.activeElement).toBe(opener);

    await userEvent.click(opener);
    // After open, focus is in the modal (search input has autoFocus).
    expect(document.activeElement).not.toBe(opener);

    await userEvent.keyboard("{Escape}");
    expect(document.activeElement).toBe(opener);
  });
});
