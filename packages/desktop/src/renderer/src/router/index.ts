import type { RouteRecordRaw } from 'vue-router'
import Preference from '@/pages/preference.vue'
import CategoryPage from '@/prefComponents/categoryPage.vue'
import { panels } from '@/prefComponents/panels'
import { categoryAvailable, preferenceCategories } from '@/prefComponents/categories'

const parseSettingsPage = (type: string | null | undefined): string => {
  const category = type?.split('/')[1]
  return `/preference/${preferenceCategories.find(item => item.id === category && categoryAvailable(item.id))?.id ?? 'general'}`
}

const routes = (type: string | null | undefined): RouteRecordRaw[] => [
  {
    path: '/',
    redirect: parseSettingsPage(type)
  },
  {
    path: '/preference',
    component: Preference,
    children: [
      { path: '', redirect: '/preference/general' },
      ...preferenceCategories.map(category => ({
        path: category.id,
        name: category.id,
        beforeEnter: () => categoryAvailable(category.id) || '/preference/general',
        component: category.id === 'markdown'
          ? panels.markdown
          : category.id === 'keybindings' ? panels.keybindings : CategoryPage,
        props: { category: category.id }
      }))
    ]
  }
]

export default routes
