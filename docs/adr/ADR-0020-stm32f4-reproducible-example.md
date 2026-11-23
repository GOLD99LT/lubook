# ADR-0020 STM32F4 可复现工程样例

- 状态：Accepted
- 日期：2026-11-24

## 决策

Lubook 的第一条受版本控制工程样例固定为 `examples/embedded/stm32f4-blinky`，目标器件为 STM32F407VGTx，参考布局为 STM32F4-DISCOVERY，LED 观察点为 GPIOD PD12。样例使用 Arm GNU Toolchain、CMake 和 Ninja，保持无 HAL/CMSIS/vendor 依赖，显式包含启动汇编、链接脚本、寄存器 C 代码、ELF/map/bin/size 产物定义。

样例提供 PowerShell 和 Linux-compatible shell 两个入口。缺少 Arm GNU Toolchain 或 CMake 时，入口执行静态契约检查并成功退出，同时明确报告只能证明 static level。拥有工具链时才执行真实链接和产物生成。真实开发板、烧录器和 LED 观察属于 hardware level，不能由静态 fallback 代替。

`examples/registry.json` 是样例的结构清单，Python validator 检查目录、入口文件、构建系统、验证等级和产物类型。后续 learning route 通过 `exampleId` 引用该清单。

## 后果

样例源码可以被章节、路线、离线文档和 CI 共同引用，验证边界也能被机器读取。当前环境没有 Arm 工具链和 CMake，因此本机只能提供 static 证据，真实 ELF、map、bin、size 和硬件结果需要在受控工具链或开发板环境中补充。
