<template>
  <section class="admin-import">
    <header class="admin-import__header">
      <h2>{{ strings.title }}</h2>
      <p>{{ strings.subtitle }}</p>
    </header>

    <div
      class="dropzone"
      role="button"
      tabindex="0"
      @dragover.prevent
      @drop.prevent="onDrop"
      @keydown.enter.prevent="fileInput?.click()"
      @keydown.space.prevent="fileInput?.click()"
      @click="fileInput?.click()"
    >
      <p>{{ strings.dropHere }}</p>
      <p v-if="files.length" class="dropzone__count">{{ strings.fileCount }}: {{ files.length }}</p>
    </div>

    <input
      ref="fileInput"
      type="file"
      class="sr-only"
      multiple
      accept=".json,.csv,application/json,text/csv"
      @change="onFileSelect"
    />

    <section v-if="previews.length" class="preview">
      <header class="preview__header">
        <h3>{{ strings.previewTitle }}</h3>
        <button type="button" class="preview__import" :disabled="!hasValidPacks || isImporting" @click="importPacks">
          {{ strings.importAction }}
        </button>
      </header>

      <article v-for="preview in previews" :key="preview.fileName" class="preview__card">
        <header class="preview__card-header">
          <h4>{{ preview.fileName }}</h4>
          <span :class="['preview__status', preview.valid ? 'preview__status--ok' : 'preview__status--error']">
            {{ preview.valid ? strings.statusValid : strings.statusInvalid }}
          </span>
        </header>

        <div v-if="preview.valid" class="preview__packs">
          <section v-for="pack in preview.packs" :key="pack.id" class="preview__pack">
            <header>
              <h5>{{ pack.title || pack.id }}</h5>
              <small>{{ pack.locale ?? 'mixed' }}</small>
            </header>
            <p>{{ strings.typeCountLabel }}</p>
            <ul>
              <li v-for="(count, type) in pack.typeCounts" :key="type">
                {{ type }} — {{ count }}
              </li>
            </ul>
          </section>
        </div>

        <div v-else class="preview__errors">
          <h5>{{ strings.errorsTitle }}</h5>
          <ul>
            <li v-for="(error, index) in preview.errors" :key="index">
              {{ error.path }} — {{ error.message }}
            </li>
          </ul>
        </div>
      </article>
    </section>

    <p v-else class="placeholder">{{ strings.noPreview }}</p>

    <section v-if="importResult" class="result">
      <h3>{{ importResult.ok ? strings.importSuccess : strings.importFailure }}</h3>
      <ul>
        <li v-for="item in importResult.results" :key="item.id">
          {{ item.id }} — {{ item.ok ? strings.statusValid : strings.statusInvalid }}
        </li>
      </ul>
    </section>
  </section>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { PackSchema, type Pack, type QuestionType } from '@/validators/questionSchemas';
import { useCurrentMessages } from '@/i18n/locale';
import { importQuestionPacks } from '@/api/admin';

interface ValidationError {
  path: string;
  message: string;
}

interface PackPreviewSummary {
  id: string;
  title?: string;
  locale?: string;
  typeCounts: Record<QuestionType, number>;
}

interface FilePreview {
  file: File;
  fileName: string;
  valid: boolean;
  packs: PackPreviewSummary[];
  errors: ValidationError[];
}

const messages = useCurrentMessages();
const strings = computed(() => messages.value.admin.import);

const fileInput = ref<HTMLInputElement | null>(null);
const files = reactive<File[]>([]);
const previews = reactive<FilePreview[]>([]);
const importResult = ref<Awaited<ReturnType<typeof importQuestionPacks>> | null>(null);
const isImporting = ref(false);

const hasValidPacks = computed(() => previews.some((preview) => preview.valid));

function onDrop(event: DragEvent) {
  if (!event.dataTransfer?.files) return;
  handleFiles(event.dataTransfer.files);
}

function onFileSelect(event: Event) {
  const target = event.target as HTMLInputElement;
  if (target.files) {
    handleFiles(target.files);
    target.value = '';
  }
}

async function handleFiles(list: FileList | File[]) {
  files.splice(0, files.length);
  previews.splice(0, previews.length);
  importResult.value = null;

  Array.from(list).forEach((file) => files.push(file));

  for (const file of files) {
    const text = await file.text();
    const preview = await buildPreview(file, text);
    previews.push(preview);
  }
}

async function buildPreview(file: File, text: string): Promise<FilePreview> {
  try {
    const parsed = parseInput(text);
    const packs = Array.isArray(parsed) ? parsed : [parsed];

    const summaries: PackPreviewSummary[] = [];
    const errors: ValidationError[] = [];

    for (const packRaw of packs) {
      const parsedPack = PackSchema.safeParse(packRaw);
      if (!parsedPack.success) {
        parsedPack.error.errors.forEach((issue) => {
          errors.push({
            path: issue.path.join('.') || 'pack',
            message: issue.message,
          });
        });
        continue;
      }
      summaries.push(summarisePack(parsedPack.data));
    }

    return {
      file,
      fileName: file.name,
      valid: errors.length === 0,
      packs: summaries,
      errors,
    };
  } catch (error) {
    return {
      file,
      fileName: file.name,
      valid: false,
      packs: [],
      errors: [
        {
          path: 'file',
          message: error instanceof Error ? error.message : 'Unable to parse file',
        },
      ],
    };
  }
}

function parseInput(text: string): unknown {
  const trimmed = text.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return JSON.parse(trimmed);
  }
  throw new Error('Unsupported file format. Use JSON or CSV export.');
}

function summarisePack(pack: Pack): PackPreviewSummary {
  const counts: Record<QuestionType, number> = {
    BLITZ: 0,
    FACT_MYTH: 0,
    TIMELINE: 0,
    ODD_ONE_OUT: 0,
    COMMON_LINK: 0,
    GEOMAP: 0,
    FINAL: 0,
    MELODY: 0,
    SCENE: 0,
  };

  pack.rounds.forEach((round) => {
    round.questions.forEach((question) => {
      const type = question.type as QuestionType;
      counts[type] = (counts[type] ?? 0) + 1;
    });
  });

  const title = pack.title?.en ?? pack.title?.ru;

  return {
    id: pack.id,
    title,
    locale: pack.locale,
    typeCounts: counts,
  };
}

async function importPacks() {
  if (!hasValidPacks.value) return;
  const formData = new FormData();
  previews
    .filter((preview) => preview.valid)
    .forEach((preview, index) => {
      formData.append(`files[${index}]`, preview.file, preview.fileName);
    });

  isImporting.value = true;
  try {
    importResult.value = await importQuestionPacks(formData);
  } finally {
    isImporting.value = false;
  }
}
</script>

<style scoped>
.admin-import {
  display: grid;
  gap: 1.5rem;
}

.admin-import__header h2 {
  margin: 0;
  font-size: 1.6rem;
  font-weight: 700;
}

.dropzone {
  border: 2px dashed rgba(37, 99, 235, 0.6);
  border-radius: 1rem;
  padding: 2rem;
  text-align: center;
  color: #1e293b;
  cursor: pointer;
  outline: none;
}

.dropzone:focus {
  box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.35);
}

.dropzone__count {
  margin-top: 0.5rem;
  color: #334155;
}

.preview {
  display: grid;
  gap: 1rem;
}

.preview__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.preview__import {
  padding: 0.5rem 1.25rem;
  border-radius: 999px;
  border: none;
  background: #38bdf8;
  color: #0f172a;
  font-weight: 600;
  cursor: pointer;
}

.preview__card {
  border-radius: 1rem;
  background: #fff;
  padding: 1rem 1.25rem;
  display: grid;
  gap: 0.75rem;
}

.preview__card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.preview__status {
  padding: 0.2rem 0.75rem;
  border-radius: 999px;
  font-size: 0.85rem;
  font-weight: 600;
}

.preview__status--ok {
  background: rgba(34, 197, 94, 0.15);
  color: #166534;
}

.preview__status--error {
  background: rgba(248, 113, 113, 0.15);
  color: #b91c1c;
}

.preview__pack ul,
.preview__errors ul {
  margin: 0.5rem 0 0;
  padding-left: 1.25rem;
}

.placeholder {
  color: #64748b;
}

.result {
  border-radius: 1rem;
  background: rgba(22, 163, 74, 0.1);
  padding: 1rem 1.25rem;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  border: 0;
}
</style>



