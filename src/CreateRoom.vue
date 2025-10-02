<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useRoomStore } from '@/stores/room'

const roomName = ref('')
const router = useRouter()
const roomStore = useRoomStore()

const handleCreate = async () => {
  if (!roomName.value) return
  await roomStore.createRoom({ name: roomName.value })
  router.push('/lobby')
}
</script>

<template>
  <div class="flex flex-col items-center justify-center min-h-screen p-4">
    <h2 class="text-2xl font-bold mb-6">Create New Room</h2>
    <div class="w-full max-w-md space-y-4">
      <input
        v-model="roomName"
        type="text"
        placeholder="Room Name"
        class="w-full px-4 py-2 bg-gray-700 rounded-lg"
      />
      <button 
        @click="handleCreate"
        class="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg"
      >
        Create Room
      </button>
    </div>
  </div>
</template>
