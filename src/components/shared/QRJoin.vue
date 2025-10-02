<template>
  <div class="flex flex-col items-center gap-2">
    <canvas ref="cnv" class="bg-white p-2 rounded"></canvas>
    <div class="opacity-70">{{ url }}</div>
  </div>
</template>
<script setup lang="ts">
import { onMounted, ref } from 'vue';
const props = defineProps<{ url: string }>();
const cnv = ref<HTMLCanvasElement|null>(null);
// мини QR без зависимости (заглушка). В реале подключить qrcode.
onMounted(() => { const ctx = cnv.value!.getContext('2d')!; ctx.fillStyle = '#fff'; ctx.fillRect(0,0,200,200); ctx.fillStyle = '#000'; ctx.fillRect(20,20,160,160); });
const url = props.url;
</script>

