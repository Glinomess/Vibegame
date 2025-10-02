<template>
  <svg 
    :class="iconClasses"
    :width="size"
    :height="size"
    :viewBox="viewBox"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    :aria-label="ariaLabel"
    role="img"
  >
    <!-- Animated background glow for neon icons -->
    <defs v-if="variant === 'neon'">
      <filter id="neon-glow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
        <feMerge> 
          <feMergeNode in="coloredBlur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
      <linearGradient id="neon-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" :style="`stop-color:${neonColor};stop-opacity:1`" />
        <stop offset="100%" :style="`stop-color:${neonColor};stop-opacity:0.6`" />
      </linearGradient>
    </defs>

    <!-- Icon content based on type -->
    <component :is="iconComponent" v-bind="iconProps" />
  </svg>
</template>

<script setup lang="ts">
import { computed, h } from 'vue';

interface Props {
  name: string;
  size?: number | string;
  variant?: 'default' | 'neon' | 'outline' | 'filled';
  color?: string;
  animated?: boolean;
  ariaLabel?: string;
  class?: string;
}

const props = withDefaults(defineProps<Props>(), {
  size: 24,
  variant: 'default',
  color: 'currentColor',
  animated: false,
  class: ''
});

// Icon definitions
const iconDefinitions = {
  // Round Type Icons
  'round-blitz': {
    viewBox: '0 0 24 24',
    component: 'BlitzIcon'
  },
  'round-fact-myth': {
    viewBox: '0 0 24 24',
    component: 'FactMythIcon'
  },
  'round-timeline': {
    viewBox: '0 0 24 24',
    component: 'TimelineIcon'
  },
  'round-melody': {
    viewBox: '0 0 24 24',
    component: 'MelodyIcon'
  },
  'round-odd-one-out': {
    viewBox: '0 0 24 24',
    component: 'OddOneOutIcon'
  },
  'round-common-link': {
    viewBox: '0 0 24 24',
    component: 'CommonLinkIcon'
  },
  'round-geomap': {
    viewBox: '0 0 24 24',
    component: 'GeoMapIcon'
  },
  'round-final': {
    viewBox: '0 0 24 24',
    component: 'FinalIcon'
  },
  'round-scene': {
    viewBox: '0 0 24 24',
    component: 'SceneIcon'
  },

  // State Icons
  'state-loading': {
    viewBox: '0 0 24 24',
    component: 'LoadingIcon'
  },
  'state-success': {
    viewBox: '0 0 24 24',
    component: 'SuccessIcon'
  },
  'state-error': {
    viewBox: '0 0 24 24',
    component: 'ErrorIcon'
  },
  'state-warning': {
    viewBox: '0 0 24 24',
    component: 'WarningIcon'
  },
  'state-info': {
    viewBox: '0 0 24 24',
    component: 'InfoIcon'
  },
  'state-retry': {
    viewBox: '0 0 24 24',
    component: 'RetryIcon'
  },

  // UI Icons
  'ui-home': {
    viewBox: '0 0 24 24',
    component: 'HomeIcon'
  },
  'ui-plus': {
    viewBox: '0 0 24 24',
    component: 'PlusIcon'
  },
  'ui-arrow-down': {
    viewBox: '0 0 24 24',
    component: 'ArrowDownIcon'
  },
  'ui-arrow-up': {
    viewBox: '0 0 24 24',
    component: 'ArrowUpIcon'
  },
  'ui-arrow-right': {
    viewBox: '0 0 24 24',
    component: 'ArrowRightIcon'
  },
  'ui-arrow-left': {
    viewBox: '0 0 24 24',
    component: 'ArrowLeftIcon'
  },
  'ui-close': {
    viewBox: '0 0 24 24',
    component: 'CloseIcon'
  },
  'ui-check': {
    viewBox: '0 0 24 24',
    component: 'CheckIcon'
  },
  'ui-cross': {
    viewBox: '0 0 24 24',
    component: 'CrossIcon'
  },
  'ui-question': {
    viewBox: '0 0 24 24',
    component: 'QuestionIcon'
  }
};

// Icon components
const iconComponents = {
  // Round Type Icons
  BlitzIcon: () => h('g', [
    h('path', { 
      d: 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    }),
    h('circle', { cx: '12', cy: '7', r: '2' }),
    h('circle', { cx: '12', cy: '12', r: '2' }),
    h('circle', { cx: '12', cy: '17', r: '2' })
  ]),

  FactMythIcon: () => h('g', [
    h('path', { 
      d: 'M9 12l2 2 4-4M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    }),
    h('path', { 
      d: 'M9 12l2 2 4-4',
      'stroke-width': '3',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      class: 'fact-check'
    })
  ]),

  TimelineIcon: () => h('g', [
    h('path', { 
      d: 'M3 12h18M3 6h18M3 18h18',
      'stroke-width': '2',
      'stroke-linecap': 'round'
    }),
    h('circle', { cx: '6', cy: '6', r: '2' }),
    h('circle', { cx: '6', cy: '12', r: '2' }),
    h('circle', { cx: '6', cy: '18', r: '2' }),
    h('circle', { cx: '18', cy: '6', r: '2' }),
    h('circle', { cx: '18', cy: '12', r: '2' }),
    h('circle', { cx: '18', cy: '18', r: '2' })
  ]),

  MelodyIcon: () => h('g', [
    h('path', { 
      d: 'M9 18V5l12-2v13M9 9l12-2M9 14l12-2',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    }),
    h('circle', { cx: '6', cy: '18', r: '3' }),
    h('circle', { cx: '18', cy: '16', r: '3' })
  ]),

  OddOneOutIcon: () => h('g', [
    h('circle', { cx: '12', cy: '12', r: '10' }),
    h('circle', { cx: '8', cy: '8', r: '2' }),
    h('circle', { cx: '16', cy: '8', r: '2' }),
    h('circle', { cx: '8', cy: '16', r: '2' }),
    h('circle', { cx: '16', cy: '16', r: '2', fill: 'currentColor', opacity: '0.3' })
  ]),

  CommonLinkIcon: () => h('g', [
    h('path', { 
      d: 'M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    }),
    h('path', { 
      d: 'M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    })
  ]),

  GeoMapIcon: () => h('g', [
    h('path', { 
      d: 'M1 6v16l7-4 8 4 7-4V2l-7 4-8-4-7 4z',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    }),
    h('path', { 
      d: 'M8 2v20M16 6v20',
      'stroke-width': '1.5',
      'stroke-linecap': 'round'
    })
  ]),

  FinalIcon: () => h('g', [
    h('path', { 
      d: 'M22 12h-4l-3 9L9 3l-3 9H2',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    }),
    h('circle', { cx: '12', cy: '12', r: '3' })
  ]),

  SceneIcon: () => h('g', [
    h('rect', { x: '3', y: '3', width: '18', height: '18', rx: '2', ry: '2' }),
    h('circle', { cx: '8.5', cy: '8.5', r: '1.5' }),
    h('polyline', { points: '21,15 16,10 5,21' })
  ]),

  // State Icons
  LoadingIcon: () => h('g', [
    h('circle', { 
      cx: '12', 
      cy: '12', 
      r: '10',
      'stroke-width': '2',
      class: 'loading-circle'
    }),
    h('path', { 
      d: 'M12 2a10 10 0 0 1 10 10',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      class: 'loading-arc'
    })
  ]),

  SuccessIcon: () => h('g', [
    h('path', { 
      d: 'M22 11.08V12a10 10 0 1 1-5.93-9.14',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    }),
    h('path', { 
      d: 'M22 4L12 14.01l-3-3',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      class: 'success-check'
    })
  ]),

  ErrorIcon: () => h('g', [
    h('circle', { cx: '12', cy: '12', r: '10' }),
    h('line', { x1: '15', y1: '9', x2: '9', y2: '15' }),
    h('line', { x1: '9', y1: '9', x2: '15', y2: '15' })
  ]),

  WarningIcon: () => h('g', [
    h('path', { 
      d: 'M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    }),
    h('line', { x1: '12', y1: '9', x2: '12', y2: '13' }),
    h('line', { x1: '12', y1: '17', x2: '12.01', y2: '17' })
  ]),

  InfoIcon: () => h('g', [
    h('circle', { cx: '12', cy: '12', r: '10' }),
    h('line', { x1: '12', y1: '16', x2: '12', y2: '12' }),
    h('line', { x1: '12', y1: '8', x2: '12.01', y2: '8' })
  ]),

  RetryIcon: () => h('g', [
    h('path', { 
      d: 'M1 4v6h6M23 20v-6h-6',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    }),
    h('path', { 
      d: 'M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    })
  ]),

  // UI Icons
  HomeIcon: () => h('path', { 
    d: 'M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round'
  }),

  PlusIcon: () => h('g', [
    h('line', { x1: '12', y1: '5', x2: '12', y2: '19' }),
    h('line', { x1: '5', y1: '12', x2: '19', y2: '12' })
  ]),

  ArrowDownIcon: () => h('path', { 
    d: 'M6 9l6 6 6-6',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round'
  }),

  ArrowUpIcon: () => h('path', { 
    d: 'M18 15l-6-6-6 6',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round'
  }),

  ArrowRightIcon: () => h('path', { 
    d: 'M5 12h14M12 5l7 7-7 7',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round'
  }),

  ArrowLeftIcon: () => h('path', { 
    d: 'M19 12H5M12 19l-7-7 7-7',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round'
  }),

  CloseIcon: () => h('g', [
    h('line', { x1: '18', y1: '6', x2: '6', y2: '18' }),
    h('line', { x1: '6', y1: '6', x2: '18', y2: '18' })
  ]),

  CheckIcon: () => h('path', { 
    d: 'M20 6L9 17l-5-5',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round'
  }),

  CrossIcon: () => h('g', [
    h('line', { x1: '18', y1: '6', x2: '6', y2: '18' }),
    h('line', { x1: '6', y1: '6', x2: '18', y2: '18' })
  ]),

  QuestionIcon: () => h('g', [
    h('circle', { cx: '12', cy: '12', r: '10' }),
    h('path', { d: 'M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3' }),
    h('line', { x1: '12', y1: '17', x2: '12.01', y2: '17' })
  ])
};

const iconDefinition = computed(() => iconDefinitions[props.name as keyof typeof iconDefinitions]);
const iconComponent = computed(() => {
  if (!iconDefinition.value) return null;
  return iconComponents[iconDefinition.value.component as keyof typeof iconComponents];
});

const viewBox = computed(() => iconDefinition.value?.viewBox || '0 0 24 24');
const neonColor = computed(() => {
  switch (props.color) {
    case 'blue': return '#00d4ff';
    case 'purple': return '#a855f7';
    case 'green': return '#10b981';
    case 'red': return '#ef4444';
    case 'yellow': return '#f59e0b';
    default: return props.color;
  }
});

const iconClasses = computed(() => {
  const baseClasses = 'transition-all duration-300';
  const variantClasses = {
    default: 'text-current',
    neon: 'text-transparent fill-transparent',
    outline: 'fill-none stroke-current',
    filled: 'fill-current stroke-none'
  };
  const animationClasses = props.animated ? 'animate-pulse' : '';
  
  return [
    baseClasses,
    variantClasses[props.variant],
    animationClasses,
    props.class
  ].filter(Boolean).join(' ');
});

const iconProps = computed(() => {
  const baseProps = {
    stroke: props.variant === 'filled' ? 'none' : 'currentColor',
    fill: props.variant === 'outline' ? 'none' : 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round'
  };

  if (props.variant === 'neon') {
    return {
      ...baseProps,
      stroke: `url(#neon-gradient)`,
      filter: 'url(#neon-glow)'
    };
  }

  return baseProps;
});

const ariaLabel = computed(() => props.ariaLabel || props.name);
</script>

<style scoped>
/* Loading animation */
.loading-circle {
  stroke-dasharray: 62.83;
  stroke-dashoffset: 62.83;
  animation: loading-circle 2s linear infinite;
}

.loading-arc {
  stroke-dasharray: 31.42;
  stroke-dashoffset: 31.42;
  animation: loading-arc 2s linear infinite;
}

@keyframes loading-circle {
  0% { stroke-dashoffset: 62.83; }
  100% { stroke-dashoffset: 0; }
}

@keyframes loading-arc {
  0% { stroke-dashoffset: 31.42; }
  100% { stroke-dashoffset: 0; }
}

/* Success check animation */
.success-check {
  stroke-dasharray: 20;
  stroke-dashoffset: 20;
  animation: success-check 0.6s ease-in-out 0.3s forwards;
}

@keyframes success-check {
  to { stroke-dashoffset: 0; }
}

/* Fact check animation */
.fact-check {
  stroke-dasharray: 15;
  stroke-dashoffset: 15;
  animation: fact-check 0.8s ease-in-out 0.2s forwards;
}

@keyframes fact-check {
  to { stroke-dashoffset: 0; }
}

/* Neon glow effect */
.neon-glow {
  filter: drop-shadow(0 0 5px currentColor) drop-shadow(0 0 10px currentColor) drop-shadow(0 0 15px currentColor);
}

/* Hover effects */
.group:hover .icon-hover-scale {
  transform: scale(1.1);
}

.group:hover .icon-hover-rotate {
  transform: rotate(5deg);
}

.group:hover .icon-hover-pulse {
  animation: pulse 1s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.7; }
}
</style>
