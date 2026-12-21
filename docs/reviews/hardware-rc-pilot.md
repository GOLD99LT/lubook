# 硬件手册 RC 低通试点复核

复核日期为 2026-12-01，原文基线为 `dab4e4c`。范围是电容与 RC、一阶滤波器的带载段、示波器、面包板实验 6 和 LTspice 最小算例。实训使用两只标称 1 kΩ 的电阻、一只标称 1 µF 的电容和 0–5 V 信号。

## 核查原文

| 原文位置 | 核查结果与适用条件 | 依据与处理 |
|---|---|---|
| 电容与 RC 第 101–121、673–687 行（[原文](../../apps/hardware/docs/basics/capacitor-rc.md)） | 近似恒定 $C$ 时，储能为 $\tfrac12 CV^2$。470 µF 在 3.3 V 和 400 V 时分别为 2.55915 mJ 和 37.6 J，约差 14692 倍，原表及自测的数量级正确。第 103 行把电容吸收的功和实际电源做功混用。固定电压源经电阻充电时，电源还为串联损耗供能。第 121 行的归因也应考虑容值和放电路径。 | 解析推导。勘误保留原式，补充源功与储能的区别，以及 $C$ 和 $V$ 各自的作用。[OpenStax，储存在电容器中的能量](https://openstax.org/books/university-physics-volume-2/pages/8-3-energy-stored-in-a-capacitor) |
| 电容与 RC 第 198–223 行（[原文](../../apps/hardware/docs/basics/capacitor-rc.md)） | 以 1 µF 从 0 V 充到 5 V 为例，若电源固定为 5 V 且无并联负载，理想源做功 25 µJ，电容储存 12.5 µJ，总串联损耗 12.5 µJ。有 ESR 的串联放电模型中，外部电阻只分到 $R/(R+R_{\text{ESR}})$ 的能量。改变线性限流速度，在同一固定源电压和同一初末电压下无法单独降低这项能量损耗。 | 解析推导。勘误限制 50% 结论的适用范围，并说明外部电阻与 ESR 的损耗分配。真实 ESR、ESL 和源阻需按器件与接线建模。 |
| 示波器第 69–79 行（[原文](../../apps/hardware/docs/practice/oscilloscope.md)） | 10% 到 90% 的单极点阶跃响应满足 $t_r f_c=\ln9/(2\pi)=0.349699$。原文中间误写为乘 $2\pi$，最后的约 0.35 可以保留。示波器的实际换算系数随频响而变。 | 解析推导，由 $t_{10}=-\tau\ln0.9$ 和 $t_{90}=-\tau\ln0.1$ 相减获得 $t_r$。勘误放在原推导后，并提示核对示波器与探头组合的规格。原章来源列有 Tektronix 的《XYZs of Oscilloscopes Primer》与《ABCs of Probes Primer》。 |
| 面包板实验 6 第 79–84 行（[原文](../../apps/hardware/docs/appendix/breadboard-experiments.md)） | “约 1 Vpp”缺少占空比和稳态条件。在 0–5 V、1 kHz、50%、理想源和空载下，纹波为 1.224593 Vpp。1 kHz 正弦增益 0.157177 可以保留，适用于 PWM 的基波。 | 解析推导和 ngspice。勘误补齐条件和时域峰峰值。 |
| 电容与 RC 第 137–195 行及一阶滤波器第 396–416 行（[电容与 RC](../../apps/hardware/docs/basics/capacitor-rc.md)，[一阶滤波器](../../apps/hardware/docs/opamp/first-order-filters.md)） | 空载的指数响应和现有归一化波形可沿用。带载推导使用 $R\parallel R_L$ 作等效阻值，以各自通带增益定义截止点，两条现有结论可直接作为实训先修。新增接线图把仪器测点和公共地标出来。 | 解析推导和 ngspice。保留已有原文和图，补充实验步骤。 |
| LTspice 第 180–197 行（[原文](../../apps/hardware/docs/practice/ltspice.md)） | 原网表所用标称参数的理想截止是 159.154943 Hz。每十倍频 100 点、从 1 Hz 扫起时，离理论截止最近的两侧采样点是 158.489 和 162.181 Hz。155–163 Hz 可以当作粗略核对区间。LTspice 当前版本的 `.meas` 对复数表达式和交点的处理需实机复核。 | 手算核对。本次的交点数据来自 ngspice 47。保留 LTspice 原例，实训给出可独立执行的 ngspice 网表。 |

## 关键预测与求解器复现

理想源阶跃输入下，电容两端的最终电压变化是 $K\Delta V_{\text{in}}$，其中 $K=R_L/(R+R_L)$，时间常数为 $\tau=(R\parallel R_L)C$。空载取 $R_L\to\infty$。截止点相对于本支路的低频增益定义。在 50% PWM 的周期稳态，记 $a=\exp[-T/(2\tau)]$、$H=K\Delta V_{\text{in}}$，峰谷满足 $V_{\max}=H+(V_{\min}-H)a$ 和 $V_{\min}=a V_{\max}$。解得 $V_{\max}-V_{\min}=H(1-a)/(1+a)$。这里的输入低电平为 0 V。

2026-12-01 使用官方 Windows 控制台版 ngspice 47，以 `ngspice_con.exe -b -o rc-low-pass.log rc-low-pass.cir` 运行[实训网表](../../apps/hardware/supplements/rc-low-pass.cir)。进程退出码为 0，日志记录 19,817 个瞬态点和 501 个 AC 点。复现时可把程序和日志放在临时目录。所用压缩包 SHA-256 为 `59225971bd68cdd1199443649aa4615a9e6d684933f205ab49006a3942518f5a`。[ngspice 下载说明](https://ngspice.sourceforge.io/download.html) · [ngspice 手册](https://ngspice.sourceforge.io/docs/ngspice-manual.pdf)

| 量 | 空载解析 | 空载 ngspice 47 | 带载解析 | 带载 ngspice 47 |
|---|---:|---:|---:|---:|
| 50 Hz 第一高平台，边沿后 9.9 ms（V） | 4.999749 | 4.99975 | 2.500000 | 2.50000 |
| 第一次 10% 到 90% 的上升时间（ms） | 2.197225 | 2.19722 | 1.098612 | 1.09861 |
| 相对各自低频增益的截止频率（Hz） | 159.154943 | 159.158 | 318.309886 | 318.319 |
| 1 kHz、50% PWM 稳态峰峰值（Vpp） | 1.224593 | 1.22459 | 1.155293 | 1.15529 |

Python 复算以上八项，求解器与解析的相对差异最大约 0.0029%。带载 AC 测量阈值是 $0.5/\sqrt2\approx0.353553$，空载阈值是 $1/\sqrt2\approx0.707107$。瞬态纹波测量窗口是仿真起点之后 31.25–36.25 ms，长 5 个周期。报告中的求解器列对应理想源、理想电阻和固定电容。

## 台架与内容验证

台架读数待测。[实训记录表](../../apps/hardware/supplements/rc-lab.md)用于填写两种接法的实际输入、输出高平台、上升时间、截止和纹波。记录仪器型号、源阻、幅度显示档、探头倍率与输入阻抗，再核对元件实测值。发生器的 50 Ω 物理串联阻抗和面板幅度显示设置分别影响实际电路和设定读数。若使用带 50 Ω 端接的示波器通道，输出的负载需按该端接重算。[Keysight，输出端接与幅度设置](https://helpfiles.keysight.com/Standalone_BenchVueSoftware_PW_HelpFiles/PWFGApp/Content/Configure%20Waveforms/Waveform%20Configuration/Output%20Load%20Termination.htm)

## 架构影响

硬件册独有的补充材料在两端渲染前插入。原章节 Markdown、原有 SVG，以及三册 manifest 和路由快照均与 `dab4e4c` 零差异。共享 Markdown 容器标题和按需图表加载影响三个分册及新分册模板。离线图表的释放和尺寸恢复属于三个分册共同使用的 Python 构建器。门户只使用已有的分册入口。工作树没有知识图谱，本次按源码依赖和实际构建逐项核查。参见 [ADR-0022](../adr/ADR-0022-hardware-rc-supplements.md)。

## 本地交付验收

| 检查 | 本次结果 |
|---|---|
| 四个 app 与分册质检 | `verify:all` 退出码 0。硬件 140 章、375 处原图片引用、322 个接地符号、141 条路由与基线匹配。硬件内容校验、SVG 顺序、数学和接地均无失败。embedded 42 章、43 条路由，embedded-linux 35 章、36 条路由，质检和离线对账通过。 |
| 整站 | `/lubook/` 产物完成 bundle 组装。`release:verify`、带学习 fixture 的 bundle smoke 和嵌入式离线 smoke 均退出 0。共享主题的新分册模板也构建通过。 |
| 互动与内容 | `test:browser:hardware-rc` 退出码 0，9 个场景通过。覆盖 320、390、1440 px，从门户两次点击、键盘操作、两种负载和波形、三处相邻勘误、下载字节一致，以及图表不可用时的说明和表格。 |
| 断网单文件 | Chromium 打开 `file:`，外部请求 0。无图章、RC 原图、揭示实训波形、离开章节的存活图表实例数依次为 0、1、2、0。搜索后恢复正文和图表尺寸，收藏和笔记刷新后仍可读。 |
| 其他检查 | 学习仓储 130 项通过，Python 工具 36 项通过。`git diff` 核对原章节、原 SVG 和六份快照零差异。 |

本地代表截图在 `.shots/hardware-rc-flow/`，含桌面和手机首页、实训和接线图。整站、专项浏览器和求解器输出分别在 `.shots/rc-verify-all.log`、`.shots/rc-browser-final.log`、`.shots/rc-low-pass-check.log`。环境与运行命令见 [当前状态](../../CURRENT-STATE.md) 和 [浏览器验收说明](../../tests/browser/README.md)。

## 试读记录

给未读过本站的读者一项任务：从门户找到练习，做出带载预测，并指出一条如何在台架上核对的步骤。观察者让读者先操作，不提示入口。

| 观察项 | 记录 |
|---|---|
| 两次点击内找到练习 | 待试读。记实际点击路径及第一个犹豫处。 |
| 说明带载后电平降低、上升加快 | 待试读。记读者能否分别说出直流分压和等效电阻降低。 |
| 区分理论、仿真和实测 | 待试读。记读者会上哪里找网表，哪些数值仍需用仪器量。 |
| 最需要补的图或步骤 | 待试读。根据卡点决定是否把同样的做法用在 Buck 或电源去耦。 |
