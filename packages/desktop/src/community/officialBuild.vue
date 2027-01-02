<template>
  <section
    class="official-build"
    data-testid="official-build-required"
  >
    <p>{{ t('license.officialBuild') }}</p>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<style scoped>
.official-build {
  padding: 20px;
  color: var(--editorColor);
  line-height: 1.6;
}
</style>
