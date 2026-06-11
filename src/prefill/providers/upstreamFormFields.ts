import { getAncestorIds, getDirectDependencyIds } from "../../graph/traversal";
import { getConfigurableFields } from "../fieldUtils";
import type { PrefillProvider } from "../types";

/** Provider id stored on every form-field mapping. */
export const FORM_FIELD_PROVIDER_ID = "form_field";

/** Encode (sourceNodeId, fieldName) into the opaque option key. */
const encodeKey = (nodeId: string, fieldName: string) => `${nodeId}:${fieldName}`;
const decodeKey = (key: string): { nodeId: string; fieldName: string } => {
  const idx = key.indexOf(":");
  return { nodeId: key.slice(0, idx), fieldName: key.slice(idx + 1) };
};

/**
 * Offers the fields of every upstream form as prefill sources — one group per
 * ancestor. This single provider covers both requirement 1 (direct
 * dependencies) and requirement 2 (transitive dependencies): "transitive" is
 * just an ancestor that is not a direct prerequisite. The relationship is
 * surfaced as a `badge` so the UI can distinguish them.
 */
export const upstreamFormFieldsProvider: PrefillProvider = {
  id: FORM_FIELD_PROVIDER_ID,
  label: "Form fields",

  getOptionGroups: ({ graphIndex, targetNode, getFormForNode }) => {
    const directIds = new Set(getDirectDependencyIds(graphIndex, targetNode.id));

    return getAncestorIds(graphIndex, targetNode.id).flatMap((ancestorId) => {
      const node = graphIndex.nodesById.get(ancestorId);
      if (!node) return [];

      const form = getFormForNode(node);
      if (!form) return [];

      return [
        {
          id: node.id,
          label: node.data.name,
          badge: directIds.has(ancestorId) ? "direct" : "transitive",
          options: getConfigurableFields(form).map((field) => ({
            key: encodeKey(node.id, field.name),
            label: field.name,
          })),
        },
      ];
    });
  },

  getDisplayLabel: (optionKey, { graphIndex }) => {
    const { nodeId, fieldName } = decodeKey(optionKey);
    const node = graphIndex.nodesById.get(nodeId);
    if (!node) return optionKey;
    return `${node.data.name}.${fieldName}`;
  },

  resolveValue: (optionKey, { submissions }) => {
    const { nodeId, fieldName } = decodeKey(optionKey);
    return submissions[nodeId]?.[fieldName];
  },
};
