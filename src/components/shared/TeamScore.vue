<template>
  <div class="team-card group relative overflow-hidden">
    <!-- Неоновое свечение при наведении -->
    <div class="absolute inset-0 bg-gradient-to-r from-neon-blue/20 to-neon-purple/20 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 blur-sm"></div>
    
    <!-- Анимированные частицы -->
    <div class="absolute inset-0 overflow-hidden">
      <div class="absolute top-2 right-2 w-1 h-1 bg-neon-blue rounded-full animate-ping opacity-60"></div>
      <div class="absolute bottom-2 left-2 w-1.5 h-1.5 bg-neon-purple rounded-full animate-ping opacity-40" style="animation-delay: 0.5s;"></div>
    </div>
    
    <!-- Основной контент -->
    <div class="relative z-10">
      <slot />
    </div>
    
    <!-- Анимированная рамка -->
    <div class="absolute inset-0 rounded-xl border border-transparent group-hover:border-neon-blue/50 transition-all duration-300"></div>
    
    <!-- Эффект свечения при наведении -->
    <div class="absolute inset-0 rounded-xl bg-gradient-to-r from-neon-blue/5 to-neon-purple/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
  </div>
</template>

<script setup lang="ts">
// Компонент для отображения счета команды с современным игровым дизайном
</script>

