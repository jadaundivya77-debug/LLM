from typing import List, Optional
import networkx as nx

from app.models.schemas import FunctionInfo, FunctionDetailResponse

class FunctionSelector:
    """
    Selects functions and extracts graph connectivity:
    direct callers, direct callees, and full reachable ancestor/descendant chains.
    """
    def __init__(self, graph: nx.DiGraph, functions: List[FunctionInfo]):
        self.graph = graph
        self.func_map = {f.id: f for f in functions}

    def get_function_detail(self, function_id: str) -> Optional[FunctionDetailResponse]:
        if function_id not in self.func_map:
            return None

        func = self.func_map[function_id]

        if not self.graph.has_node(function_id):
            return FunctionDetailResponse(
                function=func,
                direct_callers=[],
                direct_callees=[],
                reachable_callees_count=0,
                reachable_callers_count=0,
                reachable_callee_ids=[],
                reachable_caller_ids=[],
                in_degree=0,
                out_degree=0,
                is_entry_point=True,
                is_leaf=True,
            )

        # Direct callers (predecessors in DiGraph: caller -> callee)
        predecessors = list(self.graph.predecessors(function_id))
        direct_callers = [self.func_map[p] for p in predecessors if p in self.func_map]

        # Direct callees (successors in DiGraph: caller -> callee)
        successors = list(self.graph.successors(function_id))
        direct_callees = [self.func_map[s] for s in successors if s in self.func_map]

        # Reachable dependency chain (transitive descendants)
        descendants = list(nx.descendants(self.graph, function_id))
        # Reachable callers (transitive ancestors)
        ancestors = list(nx.ancestors(self.graph, function_id))

        in_deg = self.graph.in_degree(function_id)
        out_deg = self.graph.out_degree(function_id)

        return FunctionDetailResponse(
            function=func,
            direct_callers=direct_callers,
            direct_callees=direct_callees,
            reachable_callees_count=len(descendants),
            reachable_callers_count=len(ancestors),
            reachable_callee_ids=descendants,
            reachable_caller_ids=ancestors,
            in_degree=in_deg,
            out_degree=out_deg,
            is_entry_point=(in_deg == 0),
            is_leaf=(out_deg == 0),
        )
