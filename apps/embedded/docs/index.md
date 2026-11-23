---
layout: home

hero:
  name: 嵌入式软件手册（MCU）
  text: 路书 · 分册
  tagline: 从裸机到 RTOS：Cortex-M 外设驱动、通信接口、任务调度与量产工程实践。
  actions:
    - theme: brand
      text: 开始阅读
      link: /basics/embedded-overview

features:
  - title: 从硬件行为出发
    details: 每章对照寄存器、时序图与数据手册，而不是只讲 API 用法。
  - title: 数字可复算
    details: 关键算例给出完整推导与中间值，读者可以自己复核。
  - title: 双形态交付
    details: 在线站点与离线单文件 HTML 共用同一份 Markdown。
---

<section class="embedded-entry-grid" aria-label="嵌入式学习入口">
  <a class="embedded-entry-card" href="./basics/embedded-overview">
    <strong>开始学习</strong>
    <span>按章节顺序建立从寄存器到 RTOS 的完整基础。</span>
  </a>
  <a class="embedded-entry-card" href="#route-stm32f4-baseline">
    <strong>工程路线</strong>
    <span>沿 STM32F4 样例完成启动、内存、GPIO 和调试任务。</span>
  </a>
  <a class="embedded-entry-card" href="./basics/toolchain-debug">
    <strong>快速查阅</strong>
    <span>直接进入工具链、构建产物和调试排障入口。</span>
  </a>
</section>

<LearningPanel />
