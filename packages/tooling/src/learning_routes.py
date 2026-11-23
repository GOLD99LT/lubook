"""Learning route and evidence contract validator shared by Python tooling."""

from __future__ import annotations

import re
from typing import Any

ROUTE_SCHEMA_VERSION = 1
NODE_KINDS = {"concept", "reading", "quick-check", "guided-lab", "problem-set", "project", "reference"}
TASK_KINDS = {"quick-check", "guided-lab", "problem-set", "project"}
EVIDENCE_LEVELS = {"static", "build", "emulation", "hardware"}


def _record(value: Any, name: str) -> dict[str, Any]:
    if not isinstance(value, dict):
        raise ValueError(f"{name} must be an object")
    return value


def _string(value: Any, name: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{name} must be a non-empty string")
    return value


def _strings(value: Any, name: str, allow_empty: bool = False) -> list[str]:
    if not isinstance(value, list) or (not allow_empty and not value) or any(not isinstance(item, str) or not item.strip() for item in value):
        raise ValueError(f"{name} must be a {'string array' if allow_empty else 'non-empty string array'}")
    return list(dict.fromkeys(value))


def _artifact(value: str, name: str) -> str:
    if value.startswith("/") or re.match(r"^[A-Za-z]:[\\/]", value) or "\\" in value or ".." in value.split("/"):
        raise ValueError(f"{name} expectedArtifacts must use relative forward-slash paths")
    return value


def validate_learning_route(value: Any) -> dict[str, Any]:
    route = _record(value, "learning route")
    if route.get("schemaVersion") != ROUTE_SCHEMA_VERSION:
        raise ValueError(f"schemaVersion must be {ROUTE_SCHEMA_VERSION}")
    for key in ("routeId", "appId", "title", "description", "audience", "version"):
        _string(route.get(key), key)
    raw_nodes = route.get("nodes")
    if not isinstance(raw_nodes, list) or not raw_nodes:
        raise ValueError("nodes must be a non-empty array")
    nodes: list[dict[str, Any]] = []
    node_ids: set[str] = set()
    for node_index, raw_node in enumerate(raw_nodes):
        node = _record(raw_node, f"nodes[{node_index}]")
        node_id = _string(node.get("id"), f"nodes[{node_index}].id")
        if node_id in node_ids:
            raise ValueError(f"duplicate node id: {node_id}")
        node_ids.add(node_id)
        if node.get("kind") not in NODE_KINDS:
            raise ValueError(f"nodes[{node_index}].kind is invalid")
        minutes = node.get("estimatedMinutes")
        if not isinstance(minutes, int) or isinstance(minutes, bool) or minutes <= 0:
            raise ValueError(f"nodes[{node_index}].estimatedMinutes must be a positive integer")
        _strings(node.get("chapterIds"), f"nodes[{node_index}].chapterIds")
        _strings(node.get("prerequisiteIds"), f"nodes[{node_index}].prerequisiteIds", True)
        _strings(node.get("outcomes"), f"nodes[{node_index}].outcomes")
        raw_tasks = node.get("tasks")
        if not isinstance(raw_tasks, list) or not raw_tasks:
            raise ValueError(f"nodes[{node_index}].tasks must be a non-empty array")
        task_ids: set[str] = set()
        for task_index, raw_task in enumerate(raw_tasks):
            task = _record(raw_task, f"nodes[{node_index}].tasks[{task_index}]")
            task_id = _string(task.get("id"), f"tasks[{task_index}].id")
            if task_id in task_ids:
                raise ValueError(f"duplicate task id: {task_id}")
            task_ids.add(task_id)
            if task.get("kind") not in TASK_KINDS:
                raise ValueError(f"tasks[{task_index}].kind is invalid")
            _string(task.get("title"), f"tasks[{task_index}].title")
            _strings(task.get("outcomes"), f"tasks[{task_index}].outcomes")
            raw_evidence = task.get("evidence")
            if not isinstance(raw_evidence, list) or not raw_evidence:
                raise ValueError(f"tasks[{task_index}].evidence must be non-empty")
            evidence_ids: set[str] = set()
            for evidence_index, raw_evidence_item in enumerate(raw_evidence):
                evidence = _record(raw_evidence_item, f"evidence[{evidence_index}]")
                evidence_id = _string(evidence.get("id"), f"evidence[{evidence_index}].id")
                if evidence_id in evidence_ids:
                    raise ValueError(f"duplicate evidence id: {evidence_id}")
                evidence_ids.add(evidence_id)
                if evidence.get("level") not in EVIDENCE_LEVELS:
                    raise ValueError(f"evidence[{evidence_index}].level is invalid")
                _string(evidence.get("description"), f"evidence[{evidence_index}].description")
                if "command" in evidence:
                    _string(evidence["command"], f"evidence[{evidence_index}].command")
                artifacts = _strings(evidence.get("expectedArtifacts"), f"evidence[{evidence_index}].expectedArtifacts", True)
                for artifact in artifacts:
                    _artifact(artifact, f"evidence[{evidence_index}]")
                if "expectedOutput" in evidence:
                    _strings(evidence["expectedOutput"], f"evidence[{evidence_index}].expectedOutput")
        nodes.append(node)
    for node in nodes:
        for prerequisite_id in node["prerequisiteIds"]:
            if prerequisite_id not in node_ids:
                raise ValueError(f"prerequisite references missing node: {prerequisite_id}")
    visiting: set[str] = set()
    visited: set[str] = set()

    def visit(node_id: str) -> None:
        if node_id in visiting:
            raise ValueError(f"prerequisite cycle detected at {node_id}")
        if node_id in visited:
            return
        visiting.add(node_id)
        node = next(candidate for candidate in nodes if candidate["id"] == node_id)
        for prerequisite_id in node["prerequisiteIds"]:
            visit(prerequisite_id)
        visiting.remove(node_id)
        visited.add(node_id)

    for node in nodes:
        visit(node["id"])
    return route
