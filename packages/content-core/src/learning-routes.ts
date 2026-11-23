// Learning route contract types and validator.

export const ROUTE_SCHEMA_VERSION = 1 as const
export const NODE_KINDS = ['concept', 'reading', 'quick-check', 'guided-lab', 'problem-set', 'project', 'reference'] as const
export const TASK_KINDS = ['quick-check', 'guided-lab', 'problem-set', 'project'] as const
export const EVIDENCE_LEVELS = ['static', 'build', 'emulation', 'hardware'] as const

export type RouteNodeKind = typeof NODE_KINDS[number]
export type PracticeTaskKind = typeof TASK_KINDS[number]
export type EvidenceLevel = typeof EVIDENCE_LEVELS[number]

export interface Evidence {
  id: string
  level: EvidenceLevel
  description: string
  command?: string
  expectedArtifacts: string[]
  expectedOutput?: string[]
}

export interface PracticeTask {
  id: string
  title: string
  kind: PracticeTaskKind
  outcomes: string[]
  evidence: Evidence[]
}

export interface LearningNode {
  id: string
  title: string
  kind: RouteNodeKind
  chapterIds: string[]
  prerequisiteIds: string[]
  outcomes: string[]
  estimatedMinutes: number
  tasks: PracticeTask[]
  exampleId?: string
}

export interface LearningRoute {
  schemaVersion: typeof ROUTE_SCHEMA_VERSION
  routeId: string
  appId: string
  title: string
  description: string
  audience: string
  version: string
  nodes: LearningNode[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function requireString(value: unknown, name: string): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${name} must be a non-empty string`)
  return value
}

function requireStringArray(value: unknown, name: string, allowEmpty = false): string[] {
  if (!Array.isArray(value) || (!allowEmpty && value.length === 0) || value.some((item) => typeof item !== 'string' || !item.trim())) {
    throw new Error(`${name} must be a ${allowEmpty ? 'string array' : 'non-empty string array'}`)
  }
  return [...new Set(value)]
}

function requireRelativeArtifact(value: string, name: string): string {
  if (value.startsWith('/') || /^[A-Za-z]:[\\/]/.test(value) || value.split('/').includes('..') || value.includes('\\')) {
    throw new Error(`${name} expectedArtifacts must use relative forward-slash paths`)
  }
  return value
}

export function validateLearningRoute(input: unknown): LearningRoute {
  if (!isRecord(input)) throw new Error('learning route must be an object')
  if (input.schemaVersion !== ROUTE_SCHEMA_VERSION) throw new Error(`schemaVersion must be ${ROUTE_SCHEMA_VERSION}`)
  const route: LearningRoute = {
    schemaVersion: ROUTE_SCHEMA_VERSION,
    routeId: requireString(input.routeId, 'routeId'),
    appId: requireString(input.appId, 'appId'),
    title: requireString(input.title, 'title'),
    description: requireString(input.description, 'description'),
    audience: requireString(input.audience, 'audience'),
    version: requireString(input.version, 'version'),
    nodes: []
  }
  if (!Array.isArray(input.nodes) || input.nodes.length === 0) throw new Error('nodes must be a non-empty array')
  const nodeIds = new Set<string>()
  for (const [nodeIndex, rawNode] of input.nodes.entries()) {
    if (!isRecord(rawNode)) throw new Error(`nodes[${nodeIndex}] must be an object`)
    const nodeId = requireString(rawNode.id, `nodes[${nodeIndex}].id`)
    if (nodeIds.has(nodeId)) throw new Error(`duplicate node id: ${nodeId}`)
    nodeIds.add(nodeId)
    if (!NODE_KINDS.includes(rawNode.kind as RouteNodeKind)) throw new Error(`nodes[${nodeIndex}].kind is invalid`)
    if (typeof rawNode.estimatedMinutes !== 'number' || !Number.isInteger(rawNode.estimatedMinutes) || rawNode.estimatedMinutes <= 0) {
      throw new Error(`nodes[${nodeIndex}].estimatedMinutes must be a positive integer`)
    }
    if (!Array.isArray(rawNode.tasks) || rawNode.tasks.length === 0) throw new Error(`nodes[${nodeIndex}].tasks must be a non-empty array`)
    const tasks: PracticeTask[] = []
    const taskIds = new Set<string>()
    for (const [taskIndex, rawTask] of rawNode.tasks.entries()) {
      if (!isRecord(rawTask)) throw new Error(`nodes[${nodeIndex}].tasks[${taskIndex}] must be an object`)
      const taskId = requireString(rawTask.id, `tasks[${taskIndex}].id`)
      if (taskIds.has(taskId)) throw new Error(`duplicate task id: ${taskId}`)
      taskIds.add(taskId)
      if (!TASK_KINDS.includes(rawTask.kind as PracticeTaskKind)) throw new Error(`tasks[${taskIndex}].kind is invalid`)
      if (!Array.isArray(rawTask.evidence) || rawTask.evidence.length === 0) throw new Error(`tasks[${taskIndex}].evidence must be non-empty`)
      const evidence: Evidence[] = []
      const evidenceIds = new Set<string>()
      for (const [evidenceIndex, rawEvidence] of rawTask.evidence.entries()) {
        if (!isRecord(rawEvidence)) throw new Error(`evidence[${evidenceIndex}] must be an object`)
        const evidenceId = requireString(rawEvidence.id, `evidence[${evidenceIndex}].id`)
        if (evidenceIds.has(evidenceId)) throw new Error(`duplicate evidence id: ${evidenceId}`)
        evidenceIds.add(evidenceId)
        if (!EVIDENCE_LEVELS.includes(rawEvidence.level as EvidenceLevel)) throw new Error(`evidence[${evidenceIndex}].level is invalid`)
        const artifacts = requireStringArray(rawEvidence.expectedArtifacts, `evidence[${evidenceIndex}].expectedArtifacts`, true).map((artifact) => requireRelativeArtifact(artifact, `evidence[${evidenceIndex}]`))
        const expectedOutput = rawEvidence.expectedOutput === undefined ? undefined : requireStringArray(rawEvidence.expectedOutput, `evidence[${evidenceIndex}].expectedOutput`)
        evidence.push({ id: evidenceId, level: rawEvidence.level as EvidenceLevel, description: requireString(rawEvidence.description, `evidence[${evidenceIndex}].description`), command: rawEvidence.command === undefined ? undefined : requireString(rawEvidence.command, `evidence[${evidenceIndex}].command`), expectedArtifacts: artifacts, expectedOutput })
      }
      tasks.push({ id: taskId, title: requireString(rawTask.title, `tasks[${taskIndex}].title`), kind: rawTask.kind as PracticeTaskKind, outcomes: requireStringArray(rawTask.outcomes, `tasks[${taskIndex}].outcomes`), evidence })
    }
    route.nodes.push({ id: nodeId, title: requireString(rawNode.title, `nodes[${nodeIndex}].title`), kind: rawNode.kind as RouteNodeKind, chapterIds: requireStringArray(rawNode.chapterIds, `nodes[${nodeIndex}].chapterIds`), prerequisiteIds: requireStringArray(rawNode.prerequisiteIds, `nodes[${nodeIndex}].prerequisiteIds`, true), outcomes: requireStringArray(rawNode.outcomes, `nodes[${nodeIndex}].outcomes`), estimatedMinutes: rawNode.estimatedMinutes, tasks, exampleId: rawNode.exampleId === undefined ? undefined : requireString(rawNode.exampleId, `nodes[${nodeIndex}].exampleId`) })
  }
  for (const node of route.nodes) {
    for (const prerequisiteId of node.prerequisiteIds) if (!nodeIds.has(prerequisiteId)) throw new Error(`prerequisite references missing node: ${prerequisiteId}`)
  }
  const visiting = new Set<string>()
  const visited = new Set<string>()
  const visit = (id: string): void => {
    if (visiting.has(id)) throw new Error(`prerequisite cycle detected at ${id}`)
    if (visited.has(id)) return
    visiting.add(id)
    const node = route.nodes.find((candidate) => candidate.id === id)!
    node.prerequisiteIds.forEach(visit)
    visiting.delete(id)
    visited.add(id)
  }
  route.nodes.forEach((node) => visit(node.id))
  return route
}
export function validateRouteReferences(
  route: LearningRoute,
  chapterIds: ReadonlySet<string>,
  exampleIds: ReadonlySet<string>
): void {
  for (const node of route.nodes) {
    for (const chapterId of node.chapterIds) {
      if (!chapterIds.has(chapterId)) throw new Error(`chapter reference not found: ${chapterId}`)
    }
    if (node.exampleId && !exampleIds.has(node.exampleId)) {
      throw new Error(`example reference not found: ${node.exampleId}`)
    }
  }
}

