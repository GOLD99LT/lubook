from __future__ import annotations
import re
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
def require(text: str, pattern: str, label: str) -> None:
    if not re.search(pattern, text, re.MULTILINE): raise SystemExit(f'missing {label}: {pattern}')
def main() -> None:
    cmake = (ROOT / 'CMakeLists.txt').read_text(encoding='utf-8')
    main_c = (ROOT / 'src/main.c').read_text(encoding='utf-8')
    startup = (ROOT / 'src/startup_stm32f407xx.s').read_text(encoding='utf-8')
    linker = (ROOT / 'linker/stm32f407.ld').read_text(encoding='utf-8')
    ps1 = (ROOT / 'ci/build.ps1').read_text(encoding='utf-8')
    sh = (ROOT / 'ci/build.sh').read_text(encoding='utf-8')
    require(cmake, r'arm-none-eabi-objcopy', 'objcopy conversion')
    require(cmake, r'arm-none-eabi-size', 'size report')
    require(cmake, r'-nostdlib', 'freestanding link boundary')
    require(main_c, r'0x40023830u', 'RCC AHB1 clock register')
    require(main_c, r'0x40020C00u', 'GPIOD register base')
    require(main_c, r'LED_PIN 12u', 'PD12 LED pin')
    require(startup, r'\.equ VECTOR_COUNT, 98', 'STM32F407 vector count')
    require(startup, r'_sidata', '.data copy source')
    require(startup, r'_sbss', '.bss clear start')
    require(startup, r'\.word 0\n    \.word 0\n    \.word 0\n    \.word 0', 'reserved vector slots')
    require(linker, r'FLASH \(rx\).*0x08000000', 'Flash memory region')
    require(linker, r'RAM \(rwx\).*0x20000000', 'main SRAM region')
    require(ps1, r'arm-none-eabi-gcc', 'PowerShell toolchain check')
    require(sh, r'arm-none-eabi-gcc', 'shell toolchain check')
    print('STM32F4 static contract passed')
if __name__ == '__main__': main()
