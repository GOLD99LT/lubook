#include <stdint.h>
#define REG32(address) (*(volatile uint32_t *)(address))
#define RCC_AHB1ENR REG32(0x40023830u)
#define GPIOD_MODER REG32(0x40020C00u)
#define GPIOD_ODR REG32(0x40020C14u)
#define LED_PIN 12u
static void delay(volatile uint32_t count) { while (count-- != 0u) { __asm volatile ("nop"); } }
int main(void) {
    RCC_AHB1ENR |= (1u << 3);
    GPIOD_MODER &= ~(3u << (LED_PIN * 2u));
    GPIOD_MODER |= (1u << (LED_PIN * 2u));
    for (;;) { GPIOD_ODR ^= (1u << LED_PIN); delay(800000u); }
}
