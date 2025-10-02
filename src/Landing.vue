<script setup lang="ts">
import { useRouter } from 'vue-router'

const router = useRouter()
const navigateToCreate = () => router.push('/create')
</script>

<template>
  <div class="flex flex-col items-center justify-center min-h-screen">
    <h1 class="text-4xl font-bold mb-8">Erudit Battle</h1>
    <button 
      @click="navigateToCreate"
      class="px-6 py-3 bg-blue-600 hover:bg-blue-700 rounded-lg text-white"
    >
      Create Game Room
    </button>
  </div>
</template>
