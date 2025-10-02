<script setup lang="ts">
import { onMounted } from 'vue'
import { useRoomStore } from '@/stores/room'

const roomStore = useRoomStore()

onMounted(async () => {
  if (!roomStore.room) {
    try { await roomStore.fetchRoomByCode(''); } catch {}
  }
})
</script>

<template>
  <div class="p-6">
    <div class="max-w-3xl mx-auto">
      <h2 class="text-2xl font-bold mb-6">Комната</h2>
      <div class="grid grid-cols-1 gap-4 mb-6">
        <div v-for="team in roomStore.room?.teams ?? []" :key="team.id" 
             class="p-3 bg-gray-700 rounded-lg">
          {{ team.name }} — {{ team.score }}
        </div>
      </div>
    </div>
  </div>
</template>
