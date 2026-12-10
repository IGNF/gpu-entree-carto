<script setup lang="ts">
import DemoHeader from '@/components/demo/DemoHeader.vue'
import DemoThemeModal from '@/components/demo/DemoThemeModal.vue'
import CartoNotifications from '@/components/notifications/CartoNotifications.vue'
</script>

<template>
  <div class="ec-app">
    <DemoHeader />
    <CartoNotifications />
    <RouterView />
    <DemoThemeModal />
  </div>
</template>

<style scoped>
.ec-app {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  height: 100%;
}
</style>
