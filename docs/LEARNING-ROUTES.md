# Learning routes and practice evidence contract

> Shared TypeScript/Python validation contract for future app-level learning route files.

## TypeScript API

`packages/content-core/src/learning-routes.ts` exports `LearningRoute`, `LearningNode`, `PracticeTask`, `Evidence` and `validateLearningRoute`.

## Python API

`packages/tooling/src/learning_routes.py` exports the same validation semantics through `validate_learning_route` for Python quality tooling.

## Contract

A route has `schemaVersion: 1`, `routeId`, `appId`, title metadata, a semantic version and a non-empty list of nodes. Each node has a stable id, one of `concept`, `reading`, `quick-check`, `guided-lab`, `problem-set`, `project`, or `reference`, chapter ids, prerequisite ids, outcomes, an estimated duration and at least one practice task.

A practice task has a stable id, a task kind, outcomes and at least one evidence item. Evidence uses one of four levels:

- `static` checks repository structure or deterministic source facts.
- `build` produces a compiler or packager artifact.
- `emulation` produces an emulator or simulator observation.
- `hardware` records a real-board or instrument observation.

Each evidence item has a description and expected artifact paths. Artifact paths must be relative forward-slash paths. Optional commands and expected output lines are stored as strings so later runners can execute or compare them without changing the route format.

The validator rejects duplicate ids, missing prerequisites, prerequisite cycles, empty outcomes, tasks without evidence, unsupported enum values, absolute artifact paths and parent-directory traversal.

The validator deliberately does not execute commands or require an example registry. Execution belongs to the later practice/example gate. This keeps route files portable between online, offline and CI consumers.
