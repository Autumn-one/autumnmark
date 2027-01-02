<script setup lang="ts">
import GlassSurfaceFilter from '@/components/glassSurfaceFilter.vue'
import UpdateDialog from '@/components/updateDialog.vue'
</script>

<template>
  <div id="app">
    <glass-surface-filter />
    <router-view />
    <update-dialog />
  </div>
</template>
