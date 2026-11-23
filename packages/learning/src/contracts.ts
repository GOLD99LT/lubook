export const READING_STATUSES = ['unstarted', 'read', 'attempted', 'verified', 'needs-review'] as const
export type ReadingStatus = typeof READING_STATUSES[number]

export const TASK_STATUSES = ['unstarted', 'attempted', 'verified', 'needs-review'] as const
export type TaskStatus = typeof TASK_STATUSES[number]

export type EvidenceLevel = 'static' | 'build' | 'emulation' | 'hardware'

export interface EvidenceSummary {
  level?: EvidenceLevel
  command?: string
  environment?: string
  expected?: string[]
  observed?: string[]
  artifacts?: string[]
  createdAt?: string
  sourceRevision?: string
}

export interface TaskRecord {
  status?: TaskStatus
  attempts: number
  verifiedAt?: string
  evidenceRef?: string
  reviewDue?: string
  evidence?: EvidenceSummary
}

export type TaskStateMap = Record<string, Record<string, TaskRecord>>
