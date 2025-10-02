import { ref, onMounted, onUnmounted, type Ref } from 'vue';

export interface DragDropOptions {
  onDragStart?: (data: any, event: DragEvent) => void;
  onDragEnd?: (data: any, event: DragEvent) => void;
  onDragOver?: (data: any, event: DragEvent) => void;
  onDrop?: (data: any, event: DragEvent) => void;
  onDragEnter?: (data: any, event: DragEvent) => void;
  onDragLeave?: (data: any, event: DragEvent) => void;
  disabled?: boolean;
  dragImage?: string | HTMLElement;
  effectAllowed?: 'none' | 'copy' | 'copyLink' | 'copyMove' | 'link' | 'linkMove' | 'move' | 'all' | 'uninitialized';
  dropEffect?: 'none' | 'copy' | 'link' | 'move';
  dataTransfer?: any;
}

export interface DragDropState {
  isDragging: Ref<boolean>;
  dragOver: Ref<boolean>;
  draggedData: Ref<any>;
}

/**
 * Composable for drag and drop functionality
 */
export function useDragAndDrop(options: DragDropOptions = {}): DragDropState {
  const isDragging = ref(false);
  const dragOver = ref(false);
  const draggedData = ref(null);

  const {
    onDragStart,
    onDragEnd,
    onDragOver,
    onDrop,
    onDragEnter,
    onDragLeave,
    disabled = false,
    dragImage,
    effectAllowed = 'move',
    dropEffect = 'move',
    dataTransfer
  } = options;

  const handleDragStart = (event: DragEvent) => {
    if (disabled) {
      event.preventDefault();
      return;
    }

    isDragging.value = true;
    draggedData.value = dataTransfer;

    if (dragImage) {
      if (typeof dragImage === 'string') {
        const img = new Image();
        img.src = dragImage;
        event.dataTransfer?.setDragImage(img, 0, 0);
      } else {
        event.dataTransfer?.setDragImage(dragImage, 0, 0);
      }
    }

    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = effectAllowed;
      event.dataTransfer.setData('application/json', JSON.stringify(dataTransfer));
    }

    onDragStart?.(dataTransfer, event);
  };

  const handleDragEnd = (event: DragEvent) => {
    isDragging.value = false;
    draggedData.value = null;
    onDragEnd?.(dataTransfer, event);
  };

  const handleDragOver = (event: DragEvent) => {
    if (disabled) return;
    
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = dropEffect;
    }
    onDragOver?.(dataTransfer, event);
  };

  const handleDrop = (event: DragEvent) => {
    if (disabled) return;
    
    event.preventDefault();
    dragOver.value = false;
    
    let droppedData = null;
    try {
      const jsonData = event.dataTransfer?.getData('application/json');
      if (jsonData) {
        droppedData = JSON.parse(jsonData);
      }
    } catch (error) {
      console.warn('Failed to parse dropped data:', error);
    }

    onDrop?.(droppedData, event);
  };

  const handleDragEnter = (event: DragEvent) => {
    if (disabled) return;
    
    event.preventDefault();
    dragOver.value = true;
    onDragEnter?.(dataTransfer, event);
  };

  const handleDragLeave = (event: DragEvent) => {
    if (disabled) return;
    
    dragOver.value = false;
    onDragLeave?.(dataTransfer, event);
  };

  return {
    isDragging,
    dragOver,
    draggedData
  };
}

/**
 * Composable for making an element draggable
 */
export function useDraggable(
  element: Ref<HTMLElement | null>,
  data: any,
  options: Omit<DragDropOptions, 'onDragOver' | 'onDrop' | 'onDragEnter' | 'onDragLeave'> = {}
) {
  const dragState = useDragAndDrop({
    ...options,
    dataTransfer: data
  });

  onMounted(() => {
    if (!element.value) return;

    element.value.draggable = true;
    element.value.addEventListener('dragstart', handleDragStart);
    element.value.addEventListener('dragend', handleDragEnd);
  });

  onUnmounted(() => {
    if (!element.value) return;

    element.value.removeEventListener('dragstart', handleDragStart);
    element.value.removeEventListener('dragend', handleDragEnd);
  });

  const handleDragStart = (event: DragEvent) => {
    if (options.disabled) {
      event.preventDefault();
      return;
    }

    dragState.isDragging.value = true;
    dragState.draggedData.value = data;

    if (options.dragImage) {
      if (typeof options.dragImage === 'string') {
        const img = new Image();
        img.src = options.dragImage;
        event.dataTransfer?.setDragImage(img, 0, 0);
      } else {
        event.dataTransfer?.setDragImage(options.dragImage, 0, 0);
      }
    }

    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = options.effectAllowed || 'move';
      event.dataTransfer.setData('application/json', JSON.stringify(data));
    }

    options.onDragStart?.(data, event);
  };

  const handleDragEnd = (event: DragEvent) => {
    dragState.isDragging.value = false;
    dragState.draggedData.value = null;
    options.onDragEnd?.(data, event);
  };

  return dragState;
}

/**
 * Composable for making an element a drop target
 */
export function useDroppable(
  element: Ref<HTMLElement | null>,
  options: Omit<DragDropOptions, 'onDragStart' | 'onDragEnd' | 'dataTransfer'> = {}
) {
  const dragState = useDragAndDrop(options);

  onMounted(() => {
    if (!element.value) return;

    element.value.addEventListener('dragover', handleDragOver);
    element.value.addEventListener('drop', handleDrop);
    element.value.addEventListener('dragenter', handleDragEnter);
    element.value.addEventListener('dragleave', handleDragLeave);
  });

  onUnmounted(() => {
    if (!element.value) return;

    element.value.removeEventListener('dragover', handleDragOver);
    element.value.removeEventListener('drop', handleDrop);
    element.value.removeEventListener('dragenter', handleDragEnter);
    element.value.removeEventListener('dragleave', handleDragLeave);
  });

  const handleDragOver = (event: DragEvent) => {
    if (options.disabled) return;
    
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = options.dropEffect || 'move';
    }
    options.onDragOver?.(null, event);
  };

  const handleDrop = (event: DragEvent) => {
    if (options.disabled) return;
    
    event.preventDefault();
    dragState.dragOver.value = false;
    
    let droppedData = null;
    try {
      const jsonData = event.dataTransfer?.getData('application/json');
      if (jsonData) {
        droppedData = JSON.parse(jsonData);
      }
    } catch (error) {
      console.warn('Failed to parse dropped data:', error);
    }

    options.onDrop?.(droppedData, event);
  };

  const handleDragEnter = (event: DragEvent) => {
    if (options.disabled) return;
    
    event.preventDefault();
    dragState.dragOver.value = true;
    options.onDragEnter?.(null, event);
  };

  const handleDragLeave = (event: DragEvent) => {
    if (options.disabled) return;
    
    dragState.dragOver.value = false;
    options.onDragLeave?.(null, event);
  };

  return dragState;
}
