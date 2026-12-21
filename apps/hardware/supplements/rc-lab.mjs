const inputHigh = 5
const seriesResistance = 1_000
const capacitance = 1e-6
const pwmFrequency = 1_000

function rcValues(loaded) {
  const loadResistance = 1_000
  const gain = loaded ? loadResistance / (seriesResistance + loadResistance) : 1
  const tau = seriesResistance * gain * capacitance
  const finalVoltage = inputHigh * gain
  const halfCycle = 0.5 / pwmFrequency
  const decay = Math.exp(-halfCycle / tau)
  // At steady state, the rising and falling half-cycles share these two endpoints.
  const pwmHigh = finalVoltage / (1 + decay)
  const pwmLow = pwmHigh * decay
  return {
    finalVoltage,
    tau,
    riseTime: tau * Math.log(9),
    cutoff: 1 / (2 * Math.PI * tau),
    pwmHigh,
    pwmLow,
    pwmRipple: pwmHigh - pwmLow,
    halfCycle
  }
}

function rcWaveform(values, pwm) {
  if (!pwm) {
    const startMs = -0.5
    const output = [[startMs, 0]]
    for (let sample = 0; sample <= 100; sample++) {
      const ms = 5 * sample / 100
      output.push([ms, values.finalVoltage * -Math.expm1(-ms / 1_000 / values.tau)])
    }
    const input = output.map(([ms]) => [ms, ms < 0 ? 0 : inputHigh])
    return { input, output, startMs, endMs: 5 }
  }

  const input = []
  const output = []
  for (let half = 0; half < 6; half++) {
    const high = half % 2 === 0
    const start = high ? values.pwmLow : values.pwmHigh
    const target = high ? values.finalVoltage : 0
    for (let sample = 0; sample < 25; sample++) {
      const elapsed = sample / 25 * values.halfCycle
      const ms = (half * values.halfCycle + elapsed) * 1_000
      input.push([ms, high ? inputHigh : 0])
      output.push([ms, target + (start - target) * Math.exp(-elapsed / values.tau)])
    }
  }
  const endMs = 6 * values.halfCycle * 1_000
  input.push([endMs, inputHigh])
  output.push([endMs, values.pwmLow])
  return { input, output, startMs: 0, endMs }
}

const labMarkup = `
  <p class="rc-setup">输入 0–5 V，串联电阻 1 kΩ，电容 1 µF。先预测接入负载后的变化，再用波形对照。</p>
  <form class="rc-prediction" novalidate>
    <fieldset>
      <legend>接入 1 kΩ 负载后，输出会怎样？</legend>
      <label><input type="radio" name="prediction" value="low-fast" required> 更低且更快</label>
      <label><input type="radio" name="prediction" value="low-slow" required> 更低但更慢</label>
      <label><input type="radio" name="prediction" value="same-fast" required> 最终电压不变，只是更快</label>
    </fieldset>
    <p class="rc-validation" data-rc-validation role="alert" hidden>请先选择一项预测。</p>
    <button class="rc-submit" type="submit">查看波形</button>
  </form>
  <div class="rc-result" data-rc-result hidden>
    <p class="rc-feedback" data-rc-feedback role="status"></p>
    <form class="rc-controls">
      <fieldset>
        <legend>输出负载</legend>
        <label><input type="radio" name="load" value="unloaded" checked> 无额外负载</label>
        <label><input type="radio" name="load" value="loaded"> 并联 1 kΩ</label>
      </fieldset>
      <fieldset>
        <legend>输入信号</legend>
        <label><input type="radio" name="signal" value="edge" checked> 50 Hz 上升沿</label>
        <label><input type="radio" name="signal" value="pwm"> 1 kHz PWM</label>
      </fieldset>
    </form>
    <p class="rc-summary" data-rc-summary role="status"></p>
    <div class="rc-chart" data-rc-chart aria-hidden="true"></div>
    <p class="rc-chart-note" data-rc-chart-note role="status" hidden></p>
    <div class="rc-table-scroll" role="region" aria-label="RC 计算结果表" tabindex="0">
      <table class="rc-readouts" data-rc-readouts>
        <caption>当前负载的理论计算值</caption>
        <tbody>
          <tr><th scope="row">阶跃最终电平</th><td data-reading="voltage"></td></tr>
          <tr><th scope="row">10–90% 上升时间</th><td data-reading="rise"></td></tr>
          <tr><th scope="row">相对通带的 −3 dB 截止频率</th><td data-reading="cutoff"></td></tr>
          <tr><th scope="row">1 kHz PWM 稳态纹波</th><td data-reading="ripple"></td></tr>
        </tbody>
      </table>
    </div>
  </div>
`

const explanations = {
  'low-fast': '预测正确。负载与串联电阻分压，最终电平降低。电容看到的等效电阻是两只电阻并联，上升时间也变短。',
  'low-slow': '最终电平确实更低，但上升更快。电容看到的等效电阻从 1 kΩ 降为 500 Ω，到达各自最终电平 90% 的时间更短。',
  'same-fast': '上升确实更快，但最终电平也会降低。直流稳态下两只 1 kΩ 电阻分压，5 V 输入对应 2.50 V 输出。'
}

function chartOption(values, pwm, dark) {
  const waveform = rcWaveform(values, pwm)
  // Distinct strokes remain distinguishable without color.
  const inputColor = dark ? '#ffc370' : '#954011'
  const outputColor = dark ? '#94bcff' : '#175c9e'
  return {
    animation: false,
    color: [inputColor, outputColor],
    textStyle: { color: dark ? '#d7dee6' : '#303c48' },
    tooltip: { trigger: 'axis', valueFormatter: value => `${Number(value).toFixed(3)} V` },
    legend: { bottom: 0, selectedMode: false, textStyle: { color: dark ? '#d7dee6' : '#303c48' } },
    grid: { left: 53, right: 16, top: 36, bottom: 62 },
    xAxis: { type: 'value', min: waveform.startMs, max: waveform.endMs, name: '时间 (ms)', nameLocation: 'middle', nameGap: 24 },
    yAxis: { type: 'value', min: 0, max: 6, interval: 2, name: '电压 (V)' },
    series: [
      { name: '输入', type: 'line', data: waveform.input, encode: { x: 0, y: 1, tooltip: 1 }, step: 'end', showSymbol: false, lineStyle: { type: 'dashed', width: 2 } },
      { name: '输出', type: 'line', data: waveform.output, encode: { x: 0, y: 1, tooltip: 1 }, showSymbol: false, lineStyle: { type: 'solid', width: 3 } }
    ]
  }
}

export function mountRcLab(root, { loadECharts, isDark = () => false } = {}) {
  root.innerHTML = labMarkup
  const view = root.ownerDocument.defaultView
  const find = selector => root.querySelector(selector)
  const prediction = find('.rc-prediction')
  const validation = find('[data-rc-validation]')
  const result = find('[data-rc-result]')
  const feedback = find('[data-rc-feedback]')
  const controls = find('.rc-controls')
  const summary = find('[data-rc-summary]')
  const chartElement = find('[data-rc-chart]')
  const chartNote = find('[data-rc-chart-note]')
  const readouts = {
    voltage: find('[data-reading="voltage"]'),
    rise: find('[data-reading="rise"]'),
    cutoff: find('[data-reading="cutoff"]'),
    ripple: find('[data-reading="ripple"]')
  }
  let chart
  let chartDark
  let library
  let loading
  let disposed = false
  let values = rcValues(false)
  let pwm = false
  let sizeObserver
  let themeObserver

  function showChartError() {
    chart?.dispose()
    chart = undefined
    chartElement.hidden = true
    chartNote.textContent = '波形图无法显示。仍可切换条件，读取下方的理论数值。'
    chartNote.hidden = false
  }

  function draw() {
    if (disposed || result.hidden || !library || chartElement.clientWidth === 0) return
    try {
      const dark = Boolean(isDark())
      if (!chart || chartDark !== dark) {
        chart?.dispose()
        chart = library.init(chartElement, dark ? 'dark' : undefined)
        chartDark = dark
      }
      chart.setOption(chartOption(values, pwm, dark), true)
    } catch {
      showChartError()
    }
  }

  function resize() {
    if (disposed || result.hidden || chartElement.clientWidth === 0) return
    if (chart) chart.resize()
    else draw()
  }

  async function loadChart() {
    if (library || disposed) return
    chartNote.textContent = '正在加载波形图…'
    chartNote.hidden = false
    try {
      const module = await loadECharts()
      if (disposed) return
      library = typeof module?.init === 'function' ? module : module?.default
      if (typeof library?.init !== 'function') throw new TypeError('ECharts init is unavailable')
      chartNote.hidden = true
      draw()
    } catch {
      if (!disposed) showChartError()
    }
  }

  function updateReadouts() {
    const fields = new view.FormData(controls)
    values = rcValues(fields.get('load') === 'loaded')
    pwm = fields.get('signal') === 'pwm'
    readouts.voltage.textContent = `${values.finalVoltage.toFixed(2)} V`
    readouts.rise.textContent = `${(values.riseTime * 1_000).toFixed(3)} ms`
    readouts.cutoff.textContent = `${values.cutoff.toFixed(1)} Hz`
    readouts.ripple.textContent = `${values.pwmRipple.toFixed(3)} Vpp`
    summary.textContent = pwm
      ? `1 kHz、50% 占空比的稳态输出在 ${values.pwmLow.toFixed(3)} V 和 ${values.pwmHigh.toFixed(3)} V 之间往复。`
      : `50 Hz 方波的第一个上升沿，输出从 0 V 向 ${values.finalVoltage.toFixed(2)} V 逼近。上升时间以当前最终电平的 10% 到 90% 计。`
    draw()
  }

  function clearValidation() {
    validation.hidden = true
    for (const input of prediction.querySelectorAll('input')) input.removeAttribute('aria-invalid')
  }

  function reveal(event) {
    event.preventDefault()
    const answer = new view.FormData(prediction).get('prediction')
    if (!Object.hasOwn(explanations, answer)) {
      validation.hidden = false
      const options = prediction.querySelectorAll('input')
      for (const input of options) input.setAttribute('aria-invalid', 'true')
      options[0].focus()
      return
    }
    clearValidation()
    result.hidden = false
    feedback.textContent = explanations[answer]
    updateReadouts()
    if (!loading) loading = loadChart()
  }

  prediction.addEventListener('change', clearValidation)
  prediction.addEventListener('submit', reveal)
  controls.addEventListener('change', updateReadouts)
  if (view.ResizeObserver) {
    sizeObserver = new view.ResizeObserver(resize)
    sizeObserver.observe(chartElement)
  } else {
    view.addEventListener('resize', resize)
  }
  if (view.MutationObserver) {
    themeObserver = new view.MutationObserver(draw)
    themeObserver.observe(root.ownerDocument.documentElement, { attributes: true, attributeFilter: ['class'] })
  }

  return () => {
    disposed = true
    prediction.removeEventListener('change', clearValidation)
    prediction.removeEventListener('submit', reveal)
    controls.removeEventListener('change', updateReadouts)
    sizeObserver?.disconnect()
    themeObserver?.disconnect()
    view.removeEventListener('resize', resize)
    chart?.dispose()
    chart = undefined
    root.replaceChildren()
  }
}
