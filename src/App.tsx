import { useBlueprintGraph } from "./api/useBlueprintGraph";
import { LoadedApp } from "./components/LoadedApp";

/**
 * Root: handles the data-loading lifecycle only. Renders LoadedApp once the
 * graph is available, so downstream components can take a non-nullable graph.
 */
export default function App() {
  const state = useBlueprintGraph();

  if (state.status === "loading") {
    return <main className="app app--message">Loading blueprint…</main>;
  }

  if (state.status === "error") {
    return (
      <main className="app app--message">
        <h1>Could not load blueprint</h1>
        <p>{state.error.message}</p>
      </main>
    );
  }

  return <LoadedApp graph={state.graph} />;
}
