---
layout: home
title: 硬件工程师手册
---

<div class="hw-home">
  <section class="hw-home-lead" aria-labelledby="hw-home-title">
    <div class="hw-home-copy">
      <h1 id="hw-home-title">硬件工程师手册</h1>
      <p>从电压、电流和电路定律学起。看懂原理图，算出预期结果，再用波形验证自己的判断。</p>
      <div class="hw-home-actions">
        <a class="hw-home-primary" href="./basics/voltage-current-power">从电路基础学起</a>
        <a class="hw-home-secondary" href="./basics/capacitor-rc#rc-lab">动手做 RC</a>
      </div>
    </div>
    <figure class="hw-home-preview">
      <RcWiring />
      <figcaption>RC 低通实验。接入负载，观察输出电平和上升时间。</figcaption>
    </figure>
  </section>
  <nav class="hw-home-quick" aria-label="工程速查">
    <a href="./appendix/circuit-quick-reference"><strong>常用电路速查</strong><span>查拓扑、用途和典型接法</span></a>
    <a href="./appendix/glossary"><strong>术语中英对照</strong><span>查缩写和常用工程术语</span></a>
  </nav>
  <nav class="hw-home-links" aria-label="学习与自测">
    <a href="#我的学习">继续学习</a>
    <a href="#全书导航">全书目录</a>
    <a href="./quizbank/quiz-basics">分章自测</a>
  </nav>
</div>

## 继续学习 {#我的学习}

<ClientOnly>
  <LearningPanel />
</ClientOnly>

## 全书目录 {#全书导航}

可用顶部搜索查知识点、公式和器件名。章末可跳转前后章节，也可以展开自测题核对答案。

- **[第一篇 · 电路基础](/basics/voltage-current-power.md)** — 电压电流、欧姆定律、KCL/KVL、电容电感、谐振、三相电
- **[第二篇 · 元器件详解](/components/resistors.md)** — 电阻/电容/电感、二极管、BJT/MOSFET/IGBT、晶振与连接器
- **[第三篇 · 模拟电路与运放](/opamp/analog-signal-chain.md)** — 反馈与稳定性、各类运放电路、滤波、比较器、振荡器
- **[第四篇 · 数字电路与逻辑](/digital/number-systems.md)** — 逻辑代数、触发器、时序分析、存储器、电平标准、FPGA 入门
- **[第五篇 · 单片机与嵌入式硬件](/mcu/mcu-overview.md)** — 最小系统、GPIO、中断、ADC/DAC、UART/485/CAN、I²C/SPI
- **[第六篇 · 电源设计](/power/power-specs.md)** — LDO、Buck/Boost、环路补偿、反激、电池充电、地与电源完整性
- **[第七篇 · PCB 设计与 EMC](/pcb/pcb-stackup.md)** — 叠层、布局布线、信号完整性、串扰、EMI/EMC、热设计、DFM
- **[第八篇 · 测量、调试与工程实践](/practice/multimeter.md)** — 万用表/示波器、焊接、调试方法、可靠性、安规、LTspice
- **[第九篇 · 硬件测试与面试题库](/quizbank/quiz-basics.md)** — 九组分篇测试题，覆盖全册核心考点
- **[附录](/appendix/glossary.md)** — 术语表、E96 取值、封装尺寸、芯片选型、速查图集、开源作品赏析

## 许可

本站代码以 [MIT 协议](https://opensource.org/licenses/MIT) 开源；文档内容以 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 共享。源码与协作见 [GitHub 仓库](https://github.com/GOLD99LT/lubook)。

<style>
.hw-home {
  --hw-home-border: var(--hh-line, var(--vp-c-divider));
  --hw-home-paper: var(--hh-paper-2, var(--vp-c-bg));
  --hw-home-muted: var(--vp-c-text-2);
}

.hw-home .hw-home-lead {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  align-items: center;
  gap: clamp(18px, 4vw, 52px);
  padding-block: clamp(22px, 5vw, 66px) 24px;
}

.hw-home .hw-home-copy h1 {
  max-inline-size: 18ch;
  margin: 0;
  color: var(--vp-c-text-1);
  font-size: clamp(2rem, 4.55vw, 3.65rem);
  line-height: 1.1;
  letter-spacing: -0.025em;
}

.hw-home .hw-home-copy p {
  max-inline-size: 33em;
  margin-block: 12px 18px;
  color: var(--hw-home-muted);
  line-height: 1.65;
}

.hw-home .hw-home-actions,
.hw-home .hw-home-links {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 14px;
}

.hw-home .hw-home-actions a,
.hw-home .hw-home-links a {
  display: inline-flex;
  align-items: center;
  min-block-size: 42px;
  font-weight: 650;
}

.hw-home .hw-home-actions a {
  padding-inline: 13px;
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 6px;
  text-decoration: none;
}

.hw-home a.hw-home-primary {
  background: var(--vp-c-brand-1);
  color: var(--vp-c-bg);
}

.hw-home a.hw-home-primary:hover {
  background: var(--vp-c-brand-2);
  color: var(--vp-c-bg);
}

.hw-home a.hw-home-secondary:hover,
.hw-home .hw-home-quick a:hover {
  background: var(--vp-c-brand-soft);
}

.hw-home .hw-home-preview {
  min-inline-size: 0;
  margin: 0;
  padding: clamp(8px, 1.6vw, 16px);
  background: var(--hw-home-paper);
  border: 1px solid var(--hw-home-border);
  border-radius: 8px;
}

.hw-home .hw-home-preview img,
.hw-home .hw-home-preview svg {
  display: block;
  inline-size: 100%;
  block-size: auto;
  border-radius: 4px;
}

.hw-home .hw-home-preview figcaption {
  margin-block-start: 8px;
  color: var(--hw-home-muted);
  font-size: 0.875rem;
  line-height: 1.5;
}

.hw-home .hw-home-quick {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 14px;
}

.hw-home .hw-home-quick a {
  display: grid;
  gap: 2px;
  padding: 10px 12px;
  border: 1px solid var(--hw-home-border);
  border-radius: 6px;
  background: var(--hw-home-paper);
  line-height: 1.5;
  text-decoration: none;
}

.hw-home .hw-home-quick span {
  color: var(--hw-home-muted);
  font-size: 0.875rem;
  font-weight: 400;
}

.hw-home .hw-home-links {
  margin-block: 10px 0;
}

.hw-home a:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 3px;
}

@media (max-width: 670px) {
  .hw-home .hw-home-lead {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 360px) {
  .hw-home .hw-home-quick {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
