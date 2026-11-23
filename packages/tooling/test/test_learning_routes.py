import unittest

import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'src'))
from learning_routes import validate_learning_route


def valid_route():
    return {
        "schemaVersion": 1,
        "routeId": "stm32f4-baseline",
        "appId": "embedded",
        "title": "从复位到 GPIO",
        "description": "用一个可复现的裸机工程建立 Cortex-M 启动和 GPIO 基础。",
        "audience": "有 C 语言基础的初学者",
        "version": "1.0.0",
        "nodes": [
            {
                "id": "startup",
                "title": "启动与复位",
                "kind": "concept",
                "chapterIds": ["basics/startup-boot.md"],
                "prerequisiteIds": [],
                "outcomes": ["能解释复位向量和 Reset_Handler 的关系。"],
                "estimatedMinutes": 45,
                "tasks": [
                    {
                        "id": "startup-static-check",
                        "title": "检查启动文件结构",
                        "kind": "guided-lab",
                        "outcomes": ["能定位向量表、.data 和 .bss 初始化代码。"],
                        "evidence": [{
                            "id": "startup-static",
                            "level": "static",
                            "description": "静态检查启动文件的向量表和初始化符号。",
                            "command": "python ci/static_check.py",
                            "expectedArtifacts": ["static-report.json"],
                        }],
                    }
                ],
            },
            {
                "id": "gpio",
                "title": "GPIO 输出",
                "kind": "project",
                "chapterIds": ["mcu/gpio.md"],
                "prerequisiteIds": ["startup"],
                "outcomes": ["能构建并验证一个 GPIO 输出工程。"],
                "estimatedMinutes": 90,
                "exampleId": "embedded/stm32f4-blinky",
                "tasks": [{
                    "id": "gpio-build",
                    "title": "构建 GPIO 样例",
                    "kind": "project",
                    "outcomes": ["能从源码生成 ELF 和 map 文件。"],
                    "evidence": [{
                        "id": "gpio-build-evidence",
                        "level": "build",
                        "description": "使用固定工具链构建样例。",
                        "command": "cmake --build build --config Debug",
                        "expectedArtifacts": ["build/stm32f4-blinky.elf", "build/stm32f4-blinky.map"],
                    }],
                }],
            },
        ],
    }


class LearningRouteContractTests(unittest.TestCase):
    def test_valid_route(self):
        self.assertEqual(validate_learning_route(valid_route())["routeId"], "stm32f4-baseline")

    def test_schema_version_is_supported(self):
        route = valid_route()
        route["schemaVersion"] = 2
        with self.assertRaisesRegex(ValueError, "schemaVersion"):
            validate_learning_route(route)

    def test_prerequisite_must_reference_node(self):
        route = valid_route()
        route["nodes"][1]["prerequisiteIds"] = ["missing"]
        with self.assertRaisesRegex(ValueError, "prerequisite.*missing"):
            validate_learning_route(route)

    def test_prerequisite_cycle_is_rejected(self):
        route = valid_route()
        route["nodes"][0]["prerequisiteIds"] = ["gpio"]
        with self.assertRaisesRegex(ValueError, "cycle"):
            validate_learning_route(route)

    def test_task_requires_evidence(self):
        route = valid_route()
        route["nodes"][0]["tasks"][0]["evidence"] = []
        with self.assertRaisesRegex(ValueError, "evidence"):
            validate_learning_route(route)

    def test_artifact_paths_must_be_relative(self):
        route = valid_route()
        route["nodes"][0]["tasks"][0]["evidence"][0]["expectedArtifacts"] = ["../outside.json"]
        with self.assertRaisesRegex(ValueError, "expectedArtifacts.*relative"):
            validate_learning_route(route)


if __name__ == "__main__":
    unittest.main()
