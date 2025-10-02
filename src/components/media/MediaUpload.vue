<template>
  <div class="media-upload-modal" @click="closeModal">
    <div class="upload-content" @click.stop>
      <header class="upload-header">
        <h2 class="upload-title">
          <span class="title-icon">📁</span>
          Загрузка медиа-файлов
        </h2>
        <button type="button" class="close-btn" @click="closeModal">×</button>
      </header>
      
      <div class="upload-body">
        <!-- Upload Area -->
        <div 
          class="upload-area"
          :class="{ 
            'upload-area--dragover': isDragOver,
            'upload-area--uploading': uploading
          }"
          @dragover.prevent="onDragOver"
          @dragleave.prevent="onDragLeave"
          @drop.prevent="onDrop"
          @click="triggerFileInput"
        >
          <input
            ref="fileInput"
            type="file"
            multiple
            accept="audio/*,video/*,image/*"
            @change="onFileSelect"
            class="file-input"
          />
          
          <div v-if="!uploading" class="upload-prompt">
            <div class="upload-icon">📁</div>
            <h3>Перетащите файлы сюда</h3>
            <p>или нажмите для выбора файлов</p>
            <div class="supported-formats">
              <span class="format-tag">MP3, WAV, AAC</span>
              <span class="format-tag">MP4, AVI, MOV</span>
              <span class="format-tag">JPG, PNG, GIF</span>
            </div>
          </div>
          
          <div v-else class="upload-progress">
            <div class="progress-icon">⏳</div>
            <h3>Загрузка файлов...</h3>
            <div class="progress-bar">
              <div 
                class="progress-fill" 
                :style="{ width: uploadProgress + '%' }"
              />
            </div>
            <p class="progress-text">{{ uploadProgress }}%</p>
          </div>
        </div>
        
        <!-- Upload Queue -->
        <div v-if="uploadQueue.length > 0" class="upload-queue">
          <h3 class="queue-title">Очередь загрузки</h3>
          <div class="queue-list">
            <div
              v-for="(file, index) in uploadQueue"
              :key="file.id"
              class="queue-item"
              :class="{ 'queue-item--uploading': file.uploading }"
            >
              <div class="file-info">
                <div class="file-icon">
                  <span v-if="file.type.startsWith('audio/')">🎵</span>
                  <span v-else-if="file.type.startsWith('video/')">🎬</span>
                  <span v-else-if (file.type.startsWith('image/'))>🖼️</span>
                  <span v-else>📄</span>
                </div>
                
                <div class="file-details">
                  <div class="file-name">{{ file.name }}</div>
                  <div class="file-meta">
                    {{ formatFileSize(file.size) }} • {{ file.type }}
                  </div>
                </div>
              </div>
              
              <div class="file-status">
                <div v-if="file.uploading" class="upload-spinner"></div>
                <div v-else-if="file.error" class="error-icon">❌</div>
                <div v-else-if="file.completed" class="success-icon">✅</div>
                <div v-else class="pending-icon">⏳</div>
              </div>
              
              <div v-if="file.error" class="error-message">
                {{ file.error }}
              </div>
            </div>
          </div>
        </div>
        
        <!-- Upload Settings -->
        <div class="upload-settings">
          <h3 class="settings-title">Настройки загрузки</h3>
          
          <div class="settings-grid">
            <div class="setting-group">
              <label class="setting-label">
                <span class="label-icon">🏷️</span>
                Теги (через запятую):
                <input
                  v-model="uploadTags"
                  type="text"
                  placeholder="музыка, игра, фон"
                  class="setting-input"
                />
              </label>
            </div>
            
            <div class="setting-group">
              <label class="setting-label">
                <span class="label-icon">📝</span>
                Описание:
                <textarea
                  v-model="uploadDescription"
                  placeholder="Описание медиа-файла..."
                  class="setting-textarea"
                  rows="3"
                />
              </label>
            </div>
            
            <div class="setting-group">
              <label class="setting-label">
                <span class="label-icon">🔒</span>
                <input
                  v-model="isPrivate"
                  type="checkbox"
                  class="setting-checkbox"
                />
                Приватный файл
              </label>
            </div>
            
            <div class="setting-group">
              <label class="setting-label">
                <span class="label-icon">⚡</span>
                <input
                  v-model="autoProcess"
                  type="checkbox"
                  class="setting-checkbox"
                />
                Автоматическая обработка
              </label>
            </div>
          </div>
        </div>
      </div>
      
      <footer class="upload-footer">
        <div class="footer-actions">
          <button
            type="button"
            class="action-btn secondary"
            @click="closeModal"
            :disabled="uploading"
          >
            Отмена
          </button>
          
          <button
            type="button"
            class="action-btn primary"
            @click="startUpload"
            :disabled="uploadQueue.length === 0 || uploading"
          >
            <span v-if="uploading" class="btn-spinner"></span>
            <span v-else>Загрузить {{ uploadQueue.length }} файлов</span>
          </button>
        </div>
      </footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { uploadMediaAsset, type MediaAsset } from '@/api/admin';

interface UploadFile {
  id: string;
  file: File;
  name: string;
  size: number;
  type: string;
  uploading: boolean;
  completed: boolean;
  error: string | null;
  progress: number;
}

interface Emits {
  (e: 'close'): void;
  (e: 'uploaded', asset: MediaAsset): void;
}

const emit = defineEmits<Emits>();

const fileInput = ref<HTMLInputElement | null>(null);
const uploadQueue = ref<UploadFile[]>([]);
const uploading = ref(false);
const uploadProgress = ref(0);
const uploadTags = ref('');
const uploadDescription = ref('');
const isPrivate = ref(false);
const autoProcess = ref(true);
const isDragOver = ref(false);

const totalFiles = computed(() => uploadQueue.value.length);
const completedFiles = computed(() => uploadQueue.value.filter(f => f.completed).length);
const errorFiles = computed(() => uploadQueue.value.filter(f => f.error).length);

onMounted(() => {
  document.addEventListener('dragover', preventDefault);
  document.addEventListener('drop', preventDefault);
});

onUnmounted(() => {
  document.removeEventListener('dragover', preventDefault);
  document.removeEventListener('drop', preventDefault);
});

function preventDefault(e: Event) {
  e.preventDefault();
}

function closeModal() {
  if (uploading.value) {
    if (!confirm('Загрузка в процессе. Закрыть окно?')) {
      return;
    }
  }
  emit('close');
}

function triggerFileInput() {
  fileInput.value?.click();
}

function onFileSelect(event: Event) {
  const target = event.target as HTMLInputElement;
  if (target.files) {
    handleFiles(Array.from(target.files));
  }
}

function onDragOver(event: DragEvent) {
  event.preventDefault();
  isDragOver.value = true;
}

function onDragLeave(event: DragEvent) {
  event.preventDefault();
  isDragOver.value = false;
}

function onDrop(event: DragEvent) {
  event.preventDefault();
  isDragOver.value = false;
  
  if (event.dataTransfer?.files) {
    handleFiles(Array.from(event.dataTransfer.files));
  }
}

function handleFiles(files: File[]) {
  const validFiles = files.filter(file => {
    const isValidType = file.type.startsWith('audio/') || 
                       file.type.startsWith('video/') || 
                       file.type.startsWith('image/');
    
    if (!isValidType) {
      console.warn(`Неподдерживаемый тип файла: ${file.type}`);
      return false;
    }
    
    const maxSize = 100 * 1024 * 1024; // 100MB
    if (file.size > maxSize) {
      console.warn(`Файл слишком большой: ${file.name} (${formatFileSize(file.size)})`);
      return false;
    }
    
    return true;
  });
  
  validFiles.forEach(file => {
    const uploadFile: UploadFile = {
      id: Math.random().toString(36).substr(2, 9),
      file,
      name: file.name,
      size: file.size,
      type: file.type,
      uploading: false,
      completed: false,
      error: null,
      progress: 0
    };
    
    uploadQueue.value.push(uploadFile);
  });
}

async function startUpload() {
  if (uploadQueue.value.length === 0) return;
  
  uploading.value = true;
  uploadProgress.value = 0;
  
  const totalFiles = uploadQueue.value.length;
  let completedCount = 0;
  
  for (const uploadFile of uploadQueue.value) {
    if (uploadFile.completed || uploadFile.error) {
      completedCount++;
      continue;
    }
    
    try {
      uploadFile.uploading = true;
      uploadFile.error = null;
      
      const formData = new FormData();
      formData.append('file', uploadFile.file);
      formData.append('tags', uploadTags.value);
      formData.append('description', uploadDescription.value);
      formData.append('private', isPrivate.value.toString());
      formData.append('autoProcess', autoProcess.value.toString());
      
      const asset = await uploadMediaAsset(formData);
      
      uploadFile.completed = true;
      uploadFile.uploading = false;
      uploadFile.progress = 100;
      
      emit('uploaded', asset);
      
    } catch (error) {
      uploadFile.error = error instanceof Error ? error.message : 'Ошибка загрузки';
      uploadFile.uploading = false;
    }
    
    completedCount++;
    uploadProgress.value = Math.round((completedCount / totalFiles) * 100);
  }
  
  uploading.value = false;
  
  // Clear completed files after a delay
  setTimeout(() => {
    uploadQueue.value = uploadQueue.value.filter(f => !f.completed);
  }, 3000);
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
</script>

<style scoped>
.media-upload-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 2rem;
}

.upload-content {
  background: white;
  border-radius: 1rem;
  max-width: 800px;
  max-height: 90vh;
  width: 100%;
  overflow: hidden;
  display: grid;
  grid-template-rows: auto 1fr auto;
}

.upload-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5rem 2rem;
  border-bottom: 1px solid #e2e8f0;
}

.upload-title {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin: 0;
  font-size: 1.5rem;
  font-weight: 700;
  color: #1e293b;
}

.title-icon {
  font-size: 1.75rem;
}

.close-btn {
  background: none;
  border: none;
  font-size: 2rem;
  cursor: pointer;
  color: #64748b;
  padding: 0.25rem;
  border-radius: 0.25rem;
  transition: all 0.2s;
}

.close-btn:hover {
  background: #f1f5f9;
  color: #374151;
}

.upload-body {
  padding: 2rem;
  overflow-y: auto;
  display: grid;
  gap: 2rem;
}

.upload-area {
  border: 2px dashed #d1d5db;
  border-radius: 1rem;
  padding: 3rem 2rem;
  text-align: center;
  cursor: pointer;
  transition: all 0.2s;
  background: #f8fafc;
}

.upload-area:hover {
  border-color: #3b82f6;
  background: #f0f9ff;
}

.upload-area--dragover {
  border-color: #3b82f6;
  background: #dbeafe;
  transform: scale(1.02);
}

.upload-area--uploading {
  border-color: #10b981;
  background: #f0fdf4;
}

.file-input {
  display: none;
}

.upload-prompt {
  display: grid;
  gap: 1rem;
}

.upload-icon {
  font-size: 4rem;
  margin-bottom: 1rem;
}

.upload-prompt h3 {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 600;
  color: #374151;
}

.upload-prompt p {
  margin: 0;
  color: #64748b;
  font-size: 1.1rem;
}

.supported-formats {
  display: flex;
  gap: 0.5rem;
  justify-content: center;
  flex-wrap: wrap;
  margin-top: 1rem;
}

.format-tag {
  padding: 0.25rem 0.75rem;
  background: #e2e8f0;
  color: #475569;
  border-radius: 0.5rem;
  font-size: 0.875rem;
  font-weight: 500;
}

.upload-progress {
  display: grid;
  gap: 1rem;
}

.progress-icon {
  font-size: 3rem;
  margin-bottom: 1rem;
}

.upload-progress h3 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
  color: #374151;
}

.progress-bar {
  height: 8px;
  background: #e2e8f0;
  border-radius: 4px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #10b981, #059669);
  transition: width 0.3s ease;
}

.progress-text {
  margin: 0;
  font-weight: 600;
  color: #10b981;
}

.upload-queue {
  display: grid;
  gap: 1rem;
}

.queue-title {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
  color: #374151;
}

.queue-list {
  display: grid;
  gap: 0.75rem;
}

.queue-item {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
  background: #f8fafc;
  border-radius: 0.75rem;
  border: 1px solid #e2e8f0;
  transition: all 0.2s;
}

.queue-item--uploading {
  background: #f0fdf4;
  border-color: #10b981;
}

.file-info {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex: 1;
}

.file-icon {
  font-size: 1.5rem;
}

.file-details {
  display: grid;
  gap: 0.25rem;
}

.file-name {
  font-weight: 600;
  color: #374151;
  word-break: break-all;
}

.file-meta {
  font-size: 0.875rem;
  color: #64748b;
}

.file-status {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.upload-spinner {
  width: 20px;
  height: 20px;
  border: 2px solid #e2e8f0;
  border-top: 2px solid #10b981;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.error-icon,
.success-icon,
.pending-icon {
  font-size: 1.25rem;
}

.error-message {
  font-size: 0.875rem;
  color: #dc2626;
  margin-top: 0.5rem;
  grid-column: 1 / -1;
}

.upload-settings {
  display: grid;
  gap: 1rem;
}

.settings-title {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
  color: #374151;
}

.settings-grid {
  display: grid;
  gap: 1rem;
}

.setting-group {
  display: grid;
  gap: 0.5rem;
}

.setting-label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-weight: 600;
  color: #374151;
  font-size: 0.875rem;
}

.label-icon {
  font-size: 1rem;
}

.setting-input,
.setting-textarea {
  padding: 0.75rem;
  border: 1px solid #d1d5db;
  border-radius: 0.5rem;
  font-size: 0.875rem;
  transition: border-color 0.2s;
}

.setting-input:focus,
.setting-textarea:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.setting-checkbox {
  width: 1rem;
  height: 1rem;
  accent-color: #3b82f6;
}

.upload-footer {
  padding: 1.5rem 2rem;
  border-top: 1px solid #e2e8f0;
  background: #f8fafc;
}

.footer-actions {
  display: flex;
  gap: 1rem;
  justify-content: flex-end;
}

.action-btn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 0.5rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.action-btn.primary {
  background: #3b82f6;
  color: white;
}

.action-btn.primary:hover:not(:disabled) {
  background: #2563eb;
}

.action-btn.secondary {
  background: #f1f5f9;
  color: #475569;
  border: 1px solid #e2e8f0;
}

.action-btn.secondary:hover:not(:disabled) {
  background: #e2e8f0;
}

.action-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid transparent;
  border-top: 2px solid currentColor;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}
</style>
