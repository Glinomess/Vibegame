<template>
  <div class="question-card group">
    <!-- Заголовок вопроса -->
    <div class="mb-6">
      <h3 class="text-2xl font-game font-bold text-white mb-2">
        {{ question.title }}
      </h3>
      <p v-if="question.subtitle" class="text-white/70 text-lg">
        {{ question.subtitle }}
      </p>
    </div>
    
    <!-- Контент вопроса -->
    <div class="mb-8">
      <div class="text-xl text-white/90 leading-relaxed">
        {{ question.content }}
      </div>
      
      <!-- Дополнительная информация -->
      <div v-if="question.hint" class="mt-4 p-4 bg-dark-700/50 rounded-lg border border-neon-blue/30">
        <p class="text-neon-blue text-sm font-medium">
          💡 {{ question.hint }}
        </p>
      </div>
    </div>
    
    <!-- Варианты ответов -->
    <div v-if="question.options" class="space-y-3">
      <button
        v-for="(option, index) in question.options"
        :key="index"
        :class="getOptionClass(index)"
        @click="selectOption(index)"
        :disabled="selectedOption !== null"
      >
        <div class="flex items-center space-x-3">
          <div class="w-8 h-8 rounded-full border-2 border-current flex items-center justify-center text-sm font-bold">
            {{ String.fromCharCode(65 + index) }}
          </div>
          <span class="text-left">{{ option }}</span>
        </div>
      </button>
    </div>
    
    <!-- Таймер -->
    <div v-if="showTimer && timeLeft > 0" class="mt-8 text-center">
      <div class="text-sm text-white/60 mb-2">Время на ответ:</div>
      <div class="text-4xl font-game font-bold text-neon-pink">
        {{ timeLeft }}
      </div>
    </div>
    
    <!-- Результат -->
    <div v-if="showResult" class="mt-8 p-6 rounded-xl" :class="resultClass">
      <div class="text-center">
        <div class="text-2xl font-bold mb-2">{{ resultTitle }}</div>
        <p class="text-lg">{{ resultMessage }}</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';

interface Question {
  title: string;
  subtitle?: string;
  content: string;
  hint?: string;
  options?: string[];
  correctAnswer?: number;
  timeLimit?: number; // в секундах
}

interface Props {
  question: Question;
  showTimer?: boolean;
  showResult?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  showTimer: true,
  showResult: false
});

const emit = defineEmits<{
  answer: [optionIndex: number];
  timeUp: [];
}>();

const selectedOption = ref<number | null>(null);
const timeLeft = ref(props.question.timeLimit || 30);
const isCorrect = ref<boolean | null>(null);

let timer: number | null = null;

const getOptionClass = (index: number) => {
  const baseClass = 'w-full p-4 rounded-xl border-2 transition-all duration-300 text-left';
  
  if (selectedOption.value === null) {
    return `${baseClass} border-dark-600 text-white hover:border-neon-blue hover:bg-neon-blue/10`;
  }
  
  if (index === selectedOption.value) {
    if (isCorrect.value === true) {
      return `${baseClass} border-game-success bg-game-success/20 text-game-success`;
    } else if (isCorrect.value === false) {
      return `${baseClass} border-game-error bg-game-error/20 text-game-error`;
    }
  }
  
  if (props.question.correctAnswer === index && selectedOption.value !== null) {
    return `${baseClass} border-game-success bg-game-success/20 text-game-success`;
  }
  
  return `${baseClass} border-dark-600 text-white/60`;
};

const selectOption = (index: number) => {
  if (selectedOption.value !== null) return;
  
  selectedOption.value = index;
  isCorrect.value = index === props.question.correctAnswer;
  
  emit('answer', index);
  
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
};

const resultClass = computed(() => {
  if (isCorrect.value === true) {
    return 'bg-game-success/20 border border-game-success text-game-success';
  } else if (isCorrect.value === false) {
    return 'bg-game-error/20 border border-game-error text-game-error';
  }
  return 'bg-dark-700/50 border border-dark-600 text-white';
});

const resultTitle = computed(() => {
  if (isCorrect.value === true) {
    return '🎉 Правильно!';
  } else if (isCorrect.value === false) {
    return '❌ Неправильно';
  }
  return '⏰ Время вышло';
});

const resultMessage = computed(() => {
  if (isCorrect.value === true) {
    return 'Отличный ответ!';
  } else if (isCorrect.value === false) {
    return 'Попробуйте еще раз';
  }
  return 'Время на ответ истекло';
});

const startTimer = () => {
  if (!props.showTimer || !props.question.timeLimit) return;
  
  timer = window.setInterval(() => {
    timeLeft.value--;
    
    if (timeLeft.value <= 0) {
      clearInterval(timer!);
      timer = null;
      emit('timeUp');
    }
  }, 1000);
};

onMounted(() => {
  startTimer();
});

onUnmounted(() => {
  if (timer) {
    clearInterval(timer);
  }
});
</script>
