# STM32F4 bare-metal GPIO example

This example targets STM32F407VGTx with an STM32F4-DISCOVERY-compatible LED layout. The observation point is GPIOD pin 12. It avoids HAL, CMSIS and vendor libraries so the startup sequence, linker layout and register writes remain visible.

## Build

```powershell
.\ci\build.ps1
```

```bash
./ci/build.sh
```

When Arm GNU Toolchain or CMake is missing, the scripts run `ci/static_check.py` and exit with a clear static-only result. This does not prove that an ELF was linked or that a board ran the firmware.

With the toolchain available, the build produces `build/stm32f4_blinky.elf`, `build/stm32f4_blinky.map`, `build/stm32f4_blinky.bin` and `build/stm32f4_blinky.size.txt`.

## Verification boundary

Static evidence checks the vector count, reserved slots, memory regions, startup copy/clear symbols, register addresses and tool checks. Build evidence requires a real Arm GNU Toolchain and CMake run. Hardware evidence requires an STM32F407 board, programmer and observation of PD12 changing state.
