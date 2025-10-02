<template>
  <div id="map" class="h-72 w-full rounded-xl overflow-hidden"></div>
</template>
<script setup lang="ts">
import L from 'leaflet';
import { onMounted } from 'vue';
const props = defineProps<{ center?: [number,number] }>();

onMounted(() => {
  const map = L.map('map').setView(props.center || [51.505, -0.09], 3);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OSM' }).addTo(map);
  L.marker(map.getCenter()).addTo(map);
});
</script>

