// Theme-facing learning route contract.
// Apps may pass the validated route from @lubook/content-core. The structural
// shape keeps the theme package independent from app-owned route files.
export type RouteNodeKind = 'concept' | 'reading' | 'quick-check' | 'guided-lab' | 'problem-set' | 'project' | 'reference'
export type PracticeTaskKind = 'quick-check' | 'guided-lab' | 'problem-set' | 'project'
export type EvidenceLevel = 'static' | 'build' | 'emulation' | 'hardware'

export interface RouteEvidence {
  id: string
  level: EvidenceLevel
  description: string
  command?: string
  expectedArtifacts: string[]
  expectedOutput?: string[]
}

export interface RouteTask {
  id: string
  title: string
  kind: PracticeTaskKind
  outcomes: string[]
  evidence: RouteEvidence[]
}

export interface RouteNode {
  id: string
  title: string
  kind: RouteNodeKind
  chapterIds: string[]
  prerequisiteIds: string[]
  outcomes: string[]
  estimatedMinutes: number
  tasks: RouteTask[]
  exampleId?: string
}

export interface LearningRoute {
  schemaVersion: number
  routeId: string
  appId: string
  title: string
  description: string
  audience: string
  version: string
  nodes: RouteNode[]
}
