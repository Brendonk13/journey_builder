import type { BlueprintGraph, FormDefinition, GraphNode } from "../api/types";
import type { GraphIndex } from "../graph/traversal";

/**
 * A single selectable datum offered by a provider, e.g. one field of an
 * upstream form, or one global property. The `key` is opaque to the UI but
 * must be stable and unique within the provider; it encodes everything needed
 * to resolve the value at run time.
 */
export interface PrefillOption {
  key: string;
  label: string;
}

/**
 * A labelled collection of options, e.g. all fields of "Form A".
 * `badge` is an optional UI hint (e.g. "direct" / "transitive").
 */
export interface PrefillOptionGroup {
  id: string;
  label: string;
  badge?: string;
  options: PrefillOption[];
}

/** Everything a provider needs to compute its options for a target node. */
export interface PrefillProviderContext {
  graph: BlueprintGraph;
  /** Precomputed lookups over the graph — see buildGraphIndex. */
  graphIndex: GraphIndex;
  /** The node whose fields are being configured (e.g. Form D). */
  targetNode: GraphNode;
  /** Resolve a node to its form definition. */
  getFormForNode: (node: GraphNode) => FormDefinition | undefined;
}

/**
 * Extra context a provider needs at runtime to turn a stored source into an
 * actual value. Kept separate from PrefillProviderContext so the modal/editor
 * (which only need to display options) don't have to construct submissions.
 */
export interface PrefillResolveContext extends PrefillProviderContext {
  /** nodeId -> fieldName -> submitted value */
  submissions: Record<string, Record<string, unknown>>;
  /** Flat map of runtime global values keyed by field name. */
  globals: Record<string, unknown>;
}

/**
 * A pluggable source of prefill data.
 *
 * To support a NEW data source, implement this interface and register the
 * instance in `providers/index.ts`. No consumer code needs to change.
 *
 * The interface has THREE responsibilities, each independently testable:
 *   - getOptionGroups: what can be selected (drives the picker UI)
 *   - getDisplayLabel: how a stored selection should be rendered (called on
 *     every render, so renames in upstream data propagate immediately — no
 *     stale cached labels in persisted state)
 *   - resolveValue:    what value to actually use at runtime
 */
export interface PrefillProvider {
  /** Stable id, stored on every mapping this provider creates. */
  id: string;
  /** Human-readable name of the source category. */
  label: string;
  getOptionGroups: (context: PrefillProviderContext) => PrefillOptionGroup[];
  getDisplayLabel: (optionKey: string, context: PrefillProviderContext) => string;
  resolveValue: (optionKey: string, context: PrefillResolveContext) => unknown;
}

/** A persisted prefill selection for one target field. */
export interface PrefillSource {
  /** Which provider produced this selection. */
  providerId: string;
  /** The chosen option's opaque key. */
  optionKey: string;
}

/** Maps a target field id to its chosen source. Absent key = not configured. */
export type FieldPrefillMap = Record<string, PrefillSource>;
