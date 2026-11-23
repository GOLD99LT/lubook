<script setup lang="ts">
import { computed } from 'vue'
import { withBase } from 'vitepress'
import type { LearningRoute, RouteNode, RouteTask } from './routes'
import { useLearning } from './store'
import TaskPanel from './TaskPanel.vue'

const props = defineProps<{
  route: LearningRoute
}>()

const learning = useLearning()
const route = computed(() => props.route)
const totalTasks = computed(() => route.value.nodes.reduce((sum, node) => sum + node.tasks.length, 0))
const verifiedTasks = computed(() =>
  route.value.nodes.reduce(
    (sum, node) => sum + node.tasks.filter((task) => taskStatus(node, task) === 'verified').length,
    0
  )
)
const progress = computed(() => (totalTasks.value ? Math.round((verifiedTasks.value / totalTasks.value) * 100) : 0))

function chapterId(node: RouteNode): string {
  return node.chapterIds[0] ?? ''
}

function chapterLink(node: RouteNode): string {
  const id = chapterId(node)
  return withBase(learning.catalog.linkById[id] ?? '#')
}

function taskStatus(node: RouteNode, task: RouteTask): string {
  return learning.getTask(chapterId(node), task.id)?.status ?? 'unstarted'
}

function nodeStatus(node: RouteNode): string {
  const statuses = node.tasks.map((task) => taskStatus(node, task))
  if (statuses.every((item) => item === 'verified')) return 'verified'
  if (statuses.some((item) => item === 'needs-review')) return 'needs-review'
  if (statuses.some((item) => item === 'attempted')) return 'attempted'
  return 'unstarted'
}

function nodeStatusLabel(node: RouteNode): string {
  const labels: Record<string, string> = {
    unstarted: '未开始',
    attempted: '进行中',
    verified: '已验证',
    'needs-review': '待复查'
  }
  return labels[nodeStatus(node)] ?? '未开始'
}

const nextNode = computed(() => {
  for (const node of route.value.nodes) {
    if (nodeStatus(node) === 'verified') continue
    const prerequisitesReady = node.prerequisiteIds.every((id) => {
      const prerequisite = route.value.nodes.find((candidate) => candidate.id === id)
      return prerequisite ? nodeStatus(prerequisite) === 'verified' : false
    })
    if (prerequisitesReady) return node
  }
  return undefined
})
</script>

<template>
  <section class="hh-route-panel" :id="`route-${route.routeId}`">
    <div class="hh-route-card">
      <div class="hh-route-card-head">
        <div>
          <div class="hh-route-kicker">工程路线 · v{{ route.version }}</div>
          <h3 class="hh-route-title">{{ route.title }}</h3>
          <p class="hh-route-description">{{ route.description }}</p>
        </div>
        <div class="hh-route-progress" aria-label="路线任务进度">
          <strong>{{ progress }}%</strong>
          <span>{{ verifiedTasks }} / {{ totalTasks }} 个任务已验证</span>
        </div>
      </div>
      <div class="hh-route-bar"><div class="hh-route-fill" :style="{ width: `${progress}%` }"></div></div>
      <div class="hh-route-audience">适合 {{ route.audience }}</div>
    </div>

    <div class="hh-route-nodes" aria-label="学习路线节点">
      <article v-for="(node, index) in route.nodes" :key="node.id" class="hh-route-node" :class="`is-${nodeStatus(node)}`">
        <div class="hh-route-node-marker">{{ index + 1 }}</div>
        <div class="hh-route-node-main">
          <div class="hh-route-node-head">
            <div>
              <div class="hh-route-node-kind">{{ node.kind }} · 约 {{ node.estimatedMinutes }} 分钟</div>
              <h4><a :href="chapterLink(node)">{{ node.title }}</a></h4>
            </div>
            <span class="hh-route-node-status">{{ nodeStatusLabel(node) }}</span>
          </div>
          <ul class="hh-route-outcomes">
            <li v-for="outcome in node.outcomes" :key="outcome">{{ outcome }}</li>
          </ul>
          <details class="hh-route-node-details">
            <summary>查看节点任务（{{ node.tasks.length }}）</summary>
            <TaskPanel
              v-for="task in node.tasks"
              :key="task.id"
              :task="task"
              :chapter-id="chapterId(node)"
              :node-title="node.title"
              :source-revision="route.version"
              compact
            />
          </details>
        </div>
      </article>
    </div>

    <div v-if="nextNode" class="hh-route-next">
      <div>
        <div class="hh-route-next-label">下一步</div>
        <strong>{{ nextNode.title }}</strong>
        <span>完成前置任务后继续进入该节点。</span>
      </div>
      <a class="hh-route-next-link" :href="chapterLink(nextNode)">进入下一节点</a>
    </div>
    <div v-else class="hh-route-next is-complete">
      <div>
        <div class="hh-route-next-label">路线已完成</div>
        <strong>所有任务都已验证</strong>
        <span>可以回到章节复查证据或开始下一条路线。</span>
      </div>
    </div>
  </section>
</template>
