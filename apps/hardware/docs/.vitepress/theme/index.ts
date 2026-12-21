// 手册 app 主题：catalog 与学习仓储均来自 content.config（已在其中装配/注册）。
import { createBookTheme } from '@lubook/theme'
import { catalog, repository } from '../../../content.config'
import HardwareRcLab from './RcLab.vue'
import '../../../supplements/rc-lab.css'

const book = createBookTheme({ catalog, repository })

export default {
  ...book,
  async enhanceApp(ctx: Parameters<NonNullable<typeof book.enhanceApp>>[0]) {
    await book.enhanceApp?.(ctx)
    ctx.app.component('HardwareRcLab', HardwareRcLab)
  }
}
