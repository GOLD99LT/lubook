<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { TaskRecord, TaskStatus } from '@lubook/learning'
import type { RouteTask } from './routes'
import { useLearning } from './store'

const props = withDefaults(
  defineProps<{
    task: RouteTask
    chapterId: string
    nodeTitle?: string
    sourceRevision?: string
    compact?: boolean
  }>(),
  { compact: false }
)

const learning = useLearning()
const record = computed(() => learning.getTask(props.chapterId, props.task.id))
const status = computed<TaskStatus>(() => record.value?.status ?? 'unstarted')
const attempts = computed(() => record.value?.attempts ?? 0)
const evidenceDefinition = computed(() => props.task.evidence[0])
const observed = ref('')
const artifacts = ref('')
const environment = ref('')
const feedback = ref('')
const feedbackError = ref(false)

const statusLabel: Record<TaskStatus, string> = {
  unstarted: '未开始',
  attempted: '进行中',
  verified: '已验证',
  'needs-review': '待复查'
}

function splitLines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}

function loadEvidence(): void {
  const saved = record.value?.evidence
  observed.value = saved?.observed?.join('\n') ?? ''
  artifacts.value = saved?.artifacts?.join('\n') ?? ''
  environment.value = saved?.environment ?? ''
  feedback.value = ''
  feedbackError.value = false
}

watch([() => props.chapterId, () => props.task.id], loadEvidence, { immediate: true })

function saveTask(next: TaskRecord | null, successMessage: string): void {
  const result = learning.setTask(props.chapterId, props.task.id, next)
  feedbackError.value = !result.ok
  feedback.value = result.ok ? successMessage : `未保存：${result.error ?? '浏览器存储不可用'}`
}

function setStatus(nextStatus: TaskStatus): void {
  const previous = record.value
  const nextAttempts =
    nextStatus === 'attempted' && previous?.status !== 'attempted'
      ? (previous?.attempts ?? 0) + 1
      : Math.max(previous?.attempts ?? 0, nextStatus === 'verified' ? 1 : 0)

  if (nextStatus === 'unstarted' && !previous?.evidence && nextAttempts === 0) {
    saveTask(null, '任务已重置')
    return
  }

  const next: TaskRecord = {
    ...(previous ?? { attempts: 0 }),
    attempts: nextAttempts,
    status: nextStatus
  }
  if (nextStatus === 'verified') next.verifiedAt = new Date().toISOString()
  else delete next.verifiedAt
  if (nextStatus === 'needs-review') next.reviewDue = new Date().toISOString()
  else delete next.reviewDue
  saveTask(next, `任务状态已更新为${statusLabel[nextStatus]}`)
}

function saveEvidence(): void {
  const definition = evidenceDefinition.value
  const previous = record.value
  const nextStatus: TaskStatus = previous?.status === 'verified' ? 'verified' : 'attempted'
  const next: TaskRecord = {
    ...(previous ?? { attempts: 0 }),
    attempts: Math.max(previous?.attempts ?? 0, 1),
    status: nextStatus,
    evidenceRef: definition?.id,
    evidence: {
      level: definition?.level,
      command: definition?.command,
      expected: definition?.expectedOutput,
      observed: splitLines(observed.value),
      artifacts: splitLines(artifacts.value),
      environment: environment.value.trim() || undefined,
      createdAt: new Date().toISOString(),
      sourceRevision: props.sourceRevision
    }
  }
  if (nextStatus === 'verified') next.verifiedAt = previous?.verifiedAt ?? new Date().toISOString()
  else delete next.verifiedAt
  saveTask(next, '证据摘要已保存')
}
</script>

<template>
  <article class="hh-task-panel" :class="{ 'is-compact': compact }">
    <div class="hh-task-head">
      <div>
        <div v-if="nodeTitle" class="hh-task-node">{{ nodeTitle }}</div>
        <h4 class="hh-task-title">{{ task.title }}</h4>
      </div>
      <span class="hh-task-status" :class="`is-${status}`">{{ statusLabel[status] }}</span>
    </div>

    <div class="hh-task-meta">
      <span>尝试 {{ attempts }} 次</span>
      <span>任务类型 {{ task.kind }}</span>
      <span v-if="evidenceDefinition">验证等级 {{ evidenceDefinition.level }}</span>
    </div>

    <ul class="hh-task-outcomes">
      <li v-for="outcome in task.outcomes" :key="outcome">{{ outcome }}</li>
    </ul>

    <div class="hh-task-actions" role="group" aria-label="任务状态">
      <button type="button" :class="{ active: status === 'attempted' }" @click="setStatus('attempted')">开始任务</button>
      <button type="button" :class="{ active: status === 'verified' }" @click="setStatus('verified')">标记已验证</button>
      <button type="button" :class="{ active: status === 'needs-review' }" @click="setStatus('needs-review')">需要复查</button>
      <button v-if="status !== 'unstarted'" type="button" class="is-plain" @click="setStatus('unstarted')">重置</button>
    </div>

    <details class="hh-task-evidence" :open="Boolean(record?.evidence)">
      <summary>证据摘要</summary>
      <div v-if="evidenceDefinition" class="hh-task-evidence-definition">
        <div>{{ evidenceDefinition.description }}</div>
        <code v-if="evidenceDefinition.command">{{ evidenceDefinition.command }}</code>
        <div v-if="evidenceDefinition.expectedArtifacts.length">预期产物：{{ evidenceDefinition.expectedArtifacts.join('、') }}</div>
        <div v-if="evidenceDefinition.expectedOutput?.length">预期结果：{{ evidenceDefinition.expectedOutput.join('；') }}</div>
      </div>
      <div class="hh-task-evidence-form">
        <label>
          环境
          <input v-model="environment" type="text" placeholder="例如 Arm GNU Toolchain 13.3" />
        </label>
        <label>
          观察结果
          <textarea v-model="observed" rows="2" placeholder="记录实际输出、现象或边界"></textarea>
        </label>
        <label>
          产物文件名
          <textarea v-model="artifacts" rows="2" placeholder="每行一个产物路径"></textarea>
        </label>
        <button type="button" class="hh-task-save" @click="saveEvidence">保存证据摘要</button>
      </div>
      <div v-if="record?.evidence" class="hh-task-saved-evidence">
        <span>已记录 {{ record.evidence.level ?? evidenceDefinition?.level ?? '未知' }} 证据</span>
        <span v-if="record.evidence.createdAt"> · {{ new Date(record.evidence.createdAt).toLocaleString() }}</span>
        <span v-if="record.evidence.sourceRevision"> · revision {{ record.evidence.sourceRevision }}</span>
      </div>
    </details>
    <div v-if="feedback" class="hh-task-feedback" :class="{ 'is-error': feedbackError }" role="status" aria-live="polite">
      {{ feedback }}
    </div>
  </article>
</template>
