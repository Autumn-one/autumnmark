<template>
  <svg
    class="ginkgo-leaf"
    viewBox="0 0 24 23"
    aria-hidden="true"
  >
    <defs>
      <linearGradient
        :id="gradient"
        x1="15%"
        y1="7%"
        x2="70%"
        y2="100%"
      >
        <stop stop-color="#97621c" />
        <stop
          offset=".24"
          stop-color="#dc9f3e"
        />
        <stop
          offset=".5"
          stop-color="#f5c667"
        />
        <stop
          offset=".83"
          stop-color="#cb8427"
        />
        <stop
          offset="1"
          stop-color="#86521c"
        />
      </linearGradient>
    </defs>
    <path
      d="M12.2 14.6q.9 3.2 6.8 6"
      fill="none"
      stroke="#b27b31"
      stroke-width="1.35"
      stroke-linecap="round"
    />
    <path
      d="M12.9 16.7C8.4 14.2 4.7 16.5 2 15.1.5 14.3.3 11.8 1.8 10c-.1-2.4 1.4-4.3 3-4.4C5.4 3.7 7.4 3 8.7 3.2l2.5 5.7-.7-6.3c2.4-1.5 5.1-.6 5.7.3 1.6-.4 3.6.9 3.9 2.1 1.9 1.3 2.4 3.7.8 4.9-2.3 1.6-5.8 2.4-8 6.8Z"
      :fill="`url(#${gradient})`"
      stroke="#a67424"
      stroke-width=".65"
      stroke-linejoin="round"
    />
    <path
      d="M12.5 15.7Q9.9 10.4 3.9 8.9M12.5 15Q9.8 8.5 7.1 5.8M12.8 14.9Q12.7 8.6 14 4M13.1 15Q14.2 9 18.3 6.3"
      stroke="#fff0b1"
      stroke-width=".94"
      stroke-linecap="round"
      fill="none"
    />
  </svg>
</template>

<script setup lang="ts">
import { useId } from 'vue'

const gradient = useId()
</script>

<style scoped>
.ginkgo-leaf {
  width: 18px;
  height: 18px;
  flex: none;
  transform: rotate(-8deg);
}
</style>
