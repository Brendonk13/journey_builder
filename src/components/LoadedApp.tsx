import { useMemo, useState } from "react";
import type { BlueprintGraph } from "../api/types";
import { createFormResolver } from "../graph/formLookup";
import { buildGraphIndex } from "../graph/traversal";
import { getConfigurableFields } from "../prefill/fieldUtils";
import { prefillProviders } from "../prefill/providers";
import { usePrefillMappings } from "../prefill/usePrefillMappings";
import type { PrefillProviderContext } from "../prefill/types";
import { FormList } from "./FormList";
import { PrefillEditor } from "./PrefillEditor";
import { PrefillModal } from "./PrefillModal";

interface LoadedAppProps {
  graph: BlueprintGraph;
}

/**
 * Renders the form list, the prefill editor for the selected form, and the
 * source-picker modal. Takes `graph` as a prop so every reference below is
 * type-safe — no non-null assertions, no loading-state branching.
 */
export function LoadedApp({ graph }: LoadedAppProps) {
  const { getFieldMap, setMapping, clearMapping } = usePrefillMappings();
  const [selectedNodeId, setSelectedNodeId] = useState<string>();
  const [editingFieldId, setEditingFieldId] = useState<string>();

  const getFormForNode = useMemo(() => createFormResolver(graph), [graph]);
  const graphIndex = useMemo(() => buildGraphIndex(graph), [graph]);

  const selectedNode = graph.nodes.find((node) => node.id === selectedNodeId);
  const selectedForm = selectedNode ? getFormForNode(selectedNode) : undefined;

  const editingField =
    selectedForm && editingFieldId
      ? getConfigurableFields(selectedForm).find((f) => f.name === editingFieldId)
      : undefined;

  const modalContext: PrefillProviderContext | undefined = selectedNode
    ? { graph, graphIndex, targetNode: selectedNode, getFormForNode }
    : undefined;

  return (
    <main className="app">
      <header className="app__header">
        <h1>{graph.name}</h1>
      </header>

      <div className="app__body">
        <FormList
          nodes={graph.nodes}
          selectedNodeId={selectedNodeId}
          onSelect={(id) => {
            setSelectedNodeId(id);
            setEditingFieldId(undefined);
          }}
        />

        <div className="app__detail">
          {selectedNode && selectedForm && modalContext ? (
            <PrefillEditor
              node={selectedNode}
              form={selectedForm}
              fieldMap={getFieldMap(selectedNode.id)}
              providers={prefillProviders}
              context={modalContext}
              onPickField={setEditingFieldId}
              onClearField={(fieldId) => clearMapping(selectedNode.id, fieldId)}
            />
          ) : (
            <p className="app__hint">Select a form to configure its prefill.</p>
          )}
        </div>
      </div>

      {selectedNode && editingField && modalContext && (
        <PrefillModal
          fieldTitle={editingField.title}
          providers={prefillProviders}
          context={modalContext}
          onClose={() => setEditingFieldId(undefined)}
          onSelect={(source) => {
            setMapping(selectedNode.id, editingField.name, source);
            setEditingFieldId(undefined);
          }}
        />
      )}
    </main>
  );
}
