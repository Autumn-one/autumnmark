import { createApp } from 'vue'
import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router'
import Main from './Main.vue'
import pinia from './store'
import i18n from './i18n'
import { reportRendererError } from './bootstrap'
import { tooltip } from './tooltip'

export const createRenderer = (routes: RouteRecordRaw[]) => {
  const app = createApp(Main)
  app.directive('tooltip', tooltip)
  app.config.errorHandler = (error, _instance, info) => reportRendererError(error, 'Vue ' + info)
  return app.use(pinia)
    .use(i18n)
    .use(createRouter({ history: createWebHashHistory(), routes }))
}
