import type { FormDefinition, GraphNode } from "../api/types";
import { getConfigurableFields } from "../prefill/fieldUtils";
import type {
  FieldPrefillMap,
  PrefillProvider,
  PrefillProviderContext,
  PrefillSource,
} from "../prefill/types";
import { PrefillField } from "./PrefillField";

interface PrefillEditorProps {
  node: GraphNode;
  form: FormDefinition;
  fieldMap: FieldPrefillMap;
  providers: PrefillProvider[];
  context: PrefillProviderContext;
  onPickField: (fieldId: string) => void;
  onClearField: (fieldId: string) => void;
}

/** Look up the provider for a stored source and ask it to render the label. */
function displayLabelFor(
  source: PrefillSource,
  providers: PrefillProvider[],
  context: PrefillProviderContext,
): string {
  const provider = providers.find((p) => p.id === source.providerId);
  return provider?.getDisplayLabel(source.optionKey, context) ?? "(unknown source)";
}

/** Lists a form's fields and their current prefill configuration. */
export function PrefillEditor({
  node,
  form,
  fieldMap,
  providers,
  context,
  onPickField,
  onClearField,
}: PrefillEditorProps) {
  const fields = getConfigurableFields(form);

  return (
    <section className="prefill-editor" aria-label={`Prefill for ${node.data.name}`}>
      <h2 className="prefill-editor__title">{node.data.name}</h2>
      <p className="prefill-editor__subtitle">Prefill</p>
      <ul className="prefill-editor__fields">
        {fields.map((field) => {
          const source = fieldMap[field.name];
          const displayLabel = source
            ? displayLabelFor(source, providers, context)
            : undefined;
          return (
            <PrefillField
              key={field.name}
              field={field}
              displayLabel={displayLabel}
              onOpen={() => onPickField(field.name)}
              onClear={() => onClearField(field.name)}
            />
          );
        })}
      </ul>
    </section>
  );
}
