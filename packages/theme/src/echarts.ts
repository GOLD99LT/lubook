// Both documentation charts and optional lab controls load the same chunk on demand.
export function loadECharts() {
  return import('echarts')
}
