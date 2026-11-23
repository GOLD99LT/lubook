import assert from 'node:assert/strict'
import { validateLearningRoute } from '../src/learning-routes.ts'

function validRoute() {
  return {
    schemaVersion: 1,
    routeId: 'stm32f4-baseline',
    appId: 'embedded',
    title: '从复位到 GPIO',
    description: '用一个可复现的裸机工程建立 Cortex-M 启动和 GPIO 基础。',
    audience: '有 C 语言基础的初学者',
    version: '1.0.0',
    nodes: [
      {
        id: 'startup',
        title: '启动与复位',
        kind: 'concept',
        chapterIds: ['basics/startup-boot.md'],
        prerequisiteIds: [],
        outcomes: ['能解释复位向量和 Reset_Handler 的关系。'],
        estimatedMinutes: 45,
        tasks: [
          {
            id: 'startup-static-check',
            title: '检查启动文件结构',
            kind: 'guided-lab',
            outcomes: ['能定位向量表、.data 和 .bss 初始化代码。'],
            evidence: [
              {
                id: 'startup-static',
                level: 'static',
                description: '静态检查启动文件的向量表和初始化符号。',
                command: 'python ci/static_check.py',
                expectedArtifacts: ['static-report.json']
              }
            ]
          }
        ]
      },
      {
        id: 'gpio',
        title: 'GPIO 输出',
        kind: 'project',
        chapterIds: ['mcu/gpio.md'],
        prerequisiteIds: ['startup'],
        outcomes: ['能构建并验证一个 GPIO 输出工程。'],
        estimatedMinutes: 90,
        exampleId: 'embedded/stm32f4-blinky',
        tasks: [
          {
            id: 'gpio-build',
            title: '构建 GPIO 样例',
            kind: 'project',
            outcomes: ['能从源码生成 ELF 和 map 文件。'],
            evidence: [
              {
                id: 'gpio-build-evidence',
                level: 'build',
                description: '使用固定工具链构建样例。',
                command: 'cmake --build build --config Debug',
                expectedArtifacts: ['build/stm32f4-blinky.elf', 'build/stm32f4-blinky.map']
              },
              {
                id: 'gpio-hardware-evidence',
                level: 'hardware',
                description: '在兼容开发板上观察 PD12 LED 输出。',
                expectedArtifacts: [],
                expectedOutput: ['PD12 输出状态与固件配置一致']
              }
            ]
          }
        ]
      }
    ]
  }
}

assert.doesNotThrow(() => validateLearningRoute(validRoute()))
assert.throws(() => validateLearningRoute({ ...validRoute(), schemaVersion: 2 }), /schemaVersion/)
assert.throws(
  () => validateLearningRoute({ ...validRoute(), nodes: [validRoute().nodes[0], { ...validRoute().nodes[1], prerequisiteIds: ['missing'] }] }),
  /prerequisite.*missing/
)
assert.throws(
  () => validateLearningRoute({ ...validRoute(), nodes: [{ ...validRoute().nodes[0], prerequisiteIds: ['gpio'] }, { ...validRoute().nodes[1], prerequisiteIds: ['startup'] }] }),
  /cycle/
)
assert.throws(
  () => validateLearningRoute({ ...validRoute(), nodes: [{ ...validRoute().nodes[0], tasks: [{ ...validRoute().nodes[0].tasks[0], evidence: [] }] }, validRoute().nodes[1]] }),
  /evidence/
)
assert.throws(
  () => validateLearningRoute({
    ...validRoute(),
    nodes: [{
      ...validRoute().nodes[0],
      tasks: [{
        ...validRoute().nodes[0].tasks[0],
        evidence: [{ ...validRoute().nodes[0].tasks[0].evidence[0], expectedArtifacts: ['../outside.json'] }]
      }]
    }, validRoute().nodes[1]]
  }),
  /expectedArtifacts.*relative/
)

console.log('learning route TypeScript contract tests passed')
