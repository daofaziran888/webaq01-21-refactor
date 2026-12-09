<template>
  <div class="app-shell">
    <aside class="app-side">
      <h1 class="app-title">环境监测记录</h1>
      <nav class="nav-list">
        <button
          v-for="item in navItems"
          :key="item.path"
          class="nav-item"
          :class="{ active: item.path === currentPath }"
          type="button"
          :data-nav="item.path"
          @click="navigate(item.path)"
        >
          {{ item.label }}
        </button>
      </nav>
    </aside>
    <main class="app-main">
      <header class="app-head">
        <span class="head-desc">登记流域监测点位与水质分析数据，管理样品流转与超标报警，生成监测月报。</span>
      </header>
      <Overview v-if="route.name === 'overview'" />
      <WorkbenchView v-else :module-key="route.moduleKey" />
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { MODULES } from '@/data/modules'
import { currentPath, navigate, route } from '@/router'
import Overview from '@/views/Overview.vue'
import WorkbenchView from '@/views/WorkbenchView.vue'

const navItems = computed(() => [
  { label: '运营概览', path: '/' },
  ...MODULES.map((meta) => ({ label: meta.name, path: `/${meta.key}` })),
])
</script>
