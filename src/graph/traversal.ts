import type { BlueprintGraph, GraphNode } from "../api/types";

/**
 * Precomputed lookups over a blueprint graph. Build once per loaded graph
 * and share — every traversal below takes a GraphIndex rather than rebuilding
 * its own. Cheap to construct (O(n + edges)).
 */
export interface GraphIndex {
  nodesById: ReadonlyMap<string, GraphNode>;
  /** For node X, the ids of nodes that list X in their prerequisites. */
  childrenById: ReadonlyMap<string, readonly string[]>;
}

export function buildGraphIndex(graph: BlueprintGraph): GraphIndex {
  const nodesById = new Map<string, GraphNode>();
  const childrenById = new Map<string, string[]>();

  for (const node of graph.nodes) {
    nodesById.set(node.id, node);
  }
  for (const node of graph.nodes) {
    for (const prereqId of node.data.prerequisites) {
      const list = childrenById.get(prereqId) ?? [];
      list.push(node.id);
      childrenById.set(prereqId, list);
    }
  }

  return { nodesById, childrenById };
}

/** Direct prerequisites (the forms a node depends on immediately). */
export function getDirectDependencyIds(
  index: GraphIndex,
  nodeId: string,
): string[] {
  return [...(index.nodesById.get(nodeId)?.data.prerequisites ?? [])];
}

/**
 * All upstream ancestors of a node, in breadth-first order (nearest first),
 * de-duplicated. Cycle-safe even though a well-formed blueprint is acyclic.
 *
 * For Form D this yields [Form B (direct), Form A (transitive)].
 */
export function getAncestorIds(index: GraphIndex, nodeId: string): string[] {
  const visited = new Set<string>();
  const ordered: string[] = [];
  const queue: string[] = [...(index.nodesById.get(nodeId)?.data.prerequisites ?? [])];

  while (queue.length > 0) {
    const currentId = queue.shift() as string;
    if (visited.has(currentId)) continue;
    visited.add(currentId);
    ordered.push(currentId);

    const current = index.nodesById.get(currentId);
    if (current) queue.push(...current.data.prerequisites);
  }

  return ordered;
}
