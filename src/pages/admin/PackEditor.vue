<template>
  <section class="editor" v-if="pack">
    <header class="editor__header">
      <h2>{{ strings.title }} — {{ pack.id }}</h2>
      <button type="button" class="primary" @click="save" :disabled="saving">{{ strings.save }}</button>
    </header>

    <div class="layout">
      <aside class="sidebar">
        <section class="sidebar__section">
          <h3>{{ strings.packMeta }}</h3>
          <label>
            {{ strings.locale }}
            <select v-model="pack.locale">
              <option value="">mixed</option>
              <option value="ru">ru</option>
              <option value="en">en</option>
            </select>
          </label>
          <LocalizedPrompt v-model="pack.title" :label-ru="strings.promptRu" :label-en="strings.promptEn" :allow-empty="true" />
        </section>

        <section class="sidebar__section">
          <div class="section-header">
            <h3>{{ strings.round }}</h3>
            <button type="button" class="btn-small" @click="addRound" title="Добавить раунд">+</button>
          </div>
          <ul class="round-list">
            <li v-for="(round, roundIndex) in pack.rounds" :key="roundIndex" class="round-item">
              <div class="round-header">
                <strong>{{ round.type }} ({{ round.questions.length }})</strong>
                <div class="round-actions">
                  <button 
                    type="button" 
                    class="btn-small btn-danger" 
                    @click="deleteRound(roundIndex)"
                    :disabled="pack.rounds.length <= 1"
                    title="Удалить раунд"
                  >×</button>
                </div>
              </div>
              <ul class="question-list">
                <li
                  v-for="(question, questionIndex) in round.questions"
                  :key="question.id"
                  :class="['question-item', isSelected(roundIndex, questionIndex) ? 'question-item--active' : '']"
                >
                  <button type="button" @click="selectQuestion(roundIndex, questionIndex)">
                    {{ question.type }} · {{ question.id }}
                  </button>
                  <div class="question-actions">
                    <button 
                      type="button" 
                      class="btn-small" 
                      @click="moveQuestionUp(roundIndex, questionIndex)"
                      :disabled="questionIndex === 0"
                      title="Переместить вверх"
                    >↑</button>
                    <button 
                      type="button" 
                      class="btn-small" 
                      @click="moveQuestionDown(roundIndex, questionIndex)"
                      :disabled="questionIndex >= round.questions.length - 1"
                      title="Переместить вниз"
                    >↓</button>
                    <select 
                      @change="moveQuestionToRound(roundIndex, questionIndex, parseInt($event.target.value))"
                      :value="roundIndex"
                      class="move-select"
                      title="Переместить в раунд"
                    >
                      <option v-for="(r, idx) in pack.rounds" :key="idx" :value="idx">
                        {{ r.type }} {{ idx + 1 }}
                      </option>
                    </select>
                    <button type="button" class="btn-small" @click="duplicateQuestion(roundIndex, questionIndex)" title="Дублировать">⧉</button>
                    <button type="button" class="btn-small btn-danger" @click="deleteQuestion(roundIndex, questionIndex)" title="Удалить">×</button>
                  </div>
                </li>
              </ul>
            </li>
          </ul>
          <button type="button" class="secondary" @click="addQuestion">{{ strings.addQuestion }}</button>
        </section>
      </aside>

      <section class="editor__content" v-if="selected">
        <header class="editor__content-header">
          <div>
            <h3>{{ strings.question }} — {{ selected.question.id }}</h3>
            <p>{{ strings.type }}: {{ selected.question.type }}</p>
          </div>
          <label>
            {{ strings.locale }}
            <select v-model="selected.question.locale">
              <option value="">mixed</option>
              <option value="ru">ru</option>
              <option value="en">en</option>
            </select>
          </label>
        </header>

        <section class="form-grid">
          <template v-if="selected.question.type === 'BLITZ'">
            <LocalizedPrompt v-model="selected.question.payload.prompt" />
            <label>
              {{ strings.limitMs }}
              <input type="number" v-model.number="selected.question.payload.limitMs" />
            </label>
            <section>
              <h4>{{ strings.options }}</h4>
              <div class="list-editor">
                <div v-for="(option, index) in blitzOptions" :key="index" class="list-editor__row">
                  <input v-model="blitzOptions[index]" />
                  <button type="button" @click="removeBlitzOption(index)">×</button>
                </div>
                <button type="button" @click="addBlitzOption">+</button>
              </div>
            </section>
          </template>

          <template v-else-if="selected.question.type === 'FACT_MYTH'">
            <LocalizedPrompt v-model="selected.question.payload.prompt" />
            <label>
              {{ strings.limitMs }}
              <input type="number" v-model.number="selected.question.payload.limitMs" />
            </label>
            <label class="checkbox">
              <input type="checkbox" v-model="selected.question.payload.explain" />
              {{ strings.explain }}
            </label>
          </template>

          <template v-else-if="selected.question.type === 'TIMELINE'">
            <LocalizedPrompt v-model="selected.question.payload.prompt" />
            <LocaleArrayEditor v-model="selected.question.payload.steps" :label-ru="strings.stepsRu" :label-en="strings.stepsEn" />
            <label>
              {{ strings.limitMs }}
              <input type="number" v-model.number="selected.question.payload.limitMs" />
            </label>
          </template>

          <template v-else-if="selected.question.type === 'ODD_ONE_OUT'">
            <LocalizedPrompt v-model="selected.question.payload.prompt" />
            <LocaleArrayEditor v-model="selected.question.payload.options" :label-ru="strings.optionsRu" :label-en="strings.optionsEn" />
            <label>
              {{ strings.limitMs }}
              <input type="number" v-model.number="selected.question.payload.limitMs" />
            </label>
            <label class="checkbox">
              <input type="checkbox" v-model="selected.question.payload.reasonRequired" />
              {{ strings.reasonRequired }}
            </label>
          </template>

          <template v-else-if="selected.question.type === 'COMMON_LINK'">
            <LocalizedPrompt v-model="selected.question.payload.prompt" />
            <LocaleArrayEditor v-model="selected.question.payload.items" :label-ru="strings.items" :label-en="strings.items" />
            <LocalizedPrompt v-model="selected.question.payload.hint" :label-ru="strings.hintRu" :label-en="strings.hintEn" :allow-empty="true" />
            <label>
              {{ strings.limitMs }}
              <input type="number" v-model.number="selected.question.payload.limitMs" />
            </label>
          </template>

          <template v-else-if="selected.question.type === 'GEOMAP'">
            <LocalizedPrompt v-model="selected.question.payload.prompt" />
            <label>
              {{ strings.answerLat }}
              <input type="number" step="0.0001" v-model.number="selected.question.payload.answer.lat" />
            </label>
            <label>
              {{ strings.answerLng }}
              <input type="number" step="0.0001" v-model.number="selected.question.payload.answer.lng" />
            </label>
            <label>
              {{ strings.toleranceKm }}
              <input type="number" v-model.number="selected.question.payload.toleranceKm" />
            </label>
            <label>
              {{ strings.limitMs }}
              <input type="number" v-model.number="selected.question.payload.limitMs" />
            </label>
          </template>

          <template v-else-if="selected.question.type === 'FINAL'">
            <LocalizedPrompt v-model="selected.question.payload.prompt" />
            <label>
              {{ strings.minStake }}
              <input type="number" v-model.number="selected.question.payload.minStakePct" />
            </label>
            <label>
              {{ strings.maxStake }}
              <input type="number" v-model.number="selected.question.payload.maxStakePct" />
            </label>
            <label>
              {{ strings.limitMs }}
              <input type="number" v-model.number="selected.question.payload.limitMs" />
            </label>
          </template>

          <template v-else-if="selected.question.type === 'MELODY'">
            <LocalizedPrompt v-model="selected.question.payload.prompt" :allow-empty="true" />
            <div class="media-field">
              <label>
                {{ strings.clipId }}
                <div class="media-input-group">
                  <input v-model="selected.question.payload.clipId" placeholder="Введите ID медиа или выберите из библиотеки" />
                  <button type="button" class="media-select-btn" @click="openMediaSelector('MELODY')">
                    📚 Выбрать
                  </button>
                  <button 
                    v-if="selected.question.payload.clipId" 
                    type="button" 
                    class="media-preview-btn" 
                    @click="previewMedia(selected.question.payload.clipId, 'AUDIO')"
                  >
                    👁️ Просмотр
                  </button>
                </div>
              </label>
            </div>
            <label>
              {{ strings.checkMode }}
              <select v-model="selected.question.payload.checkMode">
                <option value="TITLE">TITLE</option>
                <option value="ARTIST">ARTIST</option>
                <option value="TITLE_OR_ARTIST">TITLE_OR_ARTIST</option>
                <option value="FRANCHISE">FRANCHISE</option>
                <option value="YEAR">YEAR</option>
              </select>
            </label>
            <label>
              {{ strings.clipDuration }}
              <input type="number" v-model.number="selected.question.payload.clipDurationMs" />
            </label>
          </template>

          <template v-else-if="selected.question.type === 'SCENE'">
            <LocalizedPrompt v-model="selected.question.payload.prompt" :allow-empty="true" />
            <div class="media-field">
              <label>
                {{ strings.clipId }} (видео)
                <div class="media-input-group">
                  <input v-model="selected.question.payload.clipId" placeholder="Введите ID видео или выберите из библиотеки" />
                  <button type="button" class="media-select-btn" @click="openMediaSelector('SCENE', 'VIDEO')">
                    📚 Выбрать
                  </button>
                  <button 
                    v-if="selected.question.payload.clipId" 
                    type="button" 
                    class="media-preview-btn" 
                    @click="previewMedia(selected.question.payload.clipId, 'VIDEO')"
                  >
                    👁️ Просмотр
                  </button>
                </div>
              </label>
            </div>
            <div class="media-field">
              <label>
                {{ strings.stillId }} (изображение)
                <div class="media-input-group">
                  <input v-model="selected.question.payload.stillId" placeholder="Введите ID изображения или выберите из библиотеки" />
                  <button type="button" class="media-select-btn" @click="openMediaSelector('SCENE', 'IMAGE')">
                    📚 Выбрать
                  </button>
                  <button 
                    v-if="selected.question.payload.stillId" 
                    type="button" 
                    class="media-preview-btn" 
                    @click="previewMedia(selected.question.payload.stillId, 'IMAGE')"
                  >
                    👁️ Просмотр
                  </button>
                </div>
              </label>
            </div>
            <label>
              {{ strings.checkMode }}
              <select v-model="selected.question.payload.checkMode">
                <option value="TITLE">TITLE</option>
                <option value="FRANCHISE">FRANCHISE</option>
                <option value="CHARACTER">CHARACTER</option>
                <option value="SEASON_EP">SEASON_EP</option>
              </select>
            </label>
            <label>
              {{ strings.clipDuration }}
              <input type="number" v-model.number="selected.question.payload.clipDurationMs" />
            </label>
          </template>
        </section>

        <section class="preview">
          <h3>{{ strings.preview }}</h3>
          <component
            :is="previewComponent"
            v-if="previewComponent"
            :round-id="selected.question.id"
            :payload="selected.question.payload"
            :remaining-ms="0"
            @answerSubmit="noop"
            @ready="noop"
          />
        </section>
      </section>

      <p v-else class="placeholder">{{ strings.selectQuestion }}</p>
    </div>

    <div v-if="message" class="message" :class="{ 'message--error': message.includes('Ошибка') || message.includes('должен') }">
      <pre v-if="message.includes('\n')">{{ message }}</pre>
      <span v-else>{{ message }}</span>
    </div>

    <!-- Media Selector Modal -->
    <div v-if="showMediaSelector" class="media-modal" @click="closeMediaSelector">
      <div class="media-modal-content" @click.stop>
        <header class="media-modal-header">
          <h4>Выбор медиа ({{ mediaSelectorType }})</h4>
          <button type="button" class="close-btn" @click="closeMediaSelector">×</button>
        </header>
        
        <div class="media-modal-body">
          <div class="media-filters">
            <input 
              v-model="mediaSearchQuery"
              type="search"
              placeholder="Поиск по названию..."
              class="media-search"
            />
          </div>
          
          <div v-if="loadingMedia" class="loading-state">
            <div class="spinner"></div>
            <span>Загрузка медиафайлов...</span>
          </div>
          
          <div v-else-if="!filteredMediaAssets.length" class="empty-state">
            <div class="empty-icon">📁</div>
            <p>Нет подходящих медиафайлов</p>
          </div>
          
          <div v-else class="media-grid">
            <div 
              v-for="asset in filteredMediaAssets" 
              :key="asset.id"
              class="media-item"
              :class="{ 'media-item--selected': selectedMediaId === asset.id }"
              @click="selectMedia(asset)"
            >
              <div class="media-preview">
                <div v-if="asset.type === 'IMAGE'" class="media-image">
                  <img :src="asset.url" :alt="asset.meta?.title || asset.id" />
                </div>
                <div v-else class="media-placeholder">
                  <span class="media-icon">
                    {{ asset.type === 'AUDIO' ? '🎵' : '🎬' }}
                  </span>
                </div>
              </div>
              
              <div class="media-info">
                <h5 class="media-title">{{ asset.meta?.title || asset.id }}</h5>
                <div class="media-meta">
                  <span class="media-type">{{ asset.type }}</span>
                  <span class="media-duration">{{ formatDuration(asset.durationMs) }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <footer class="media-modal-footer">
          <button type="button" class="btn-secondary" @click="closeMediaSelector">
            Отмена
          </button>
          <button 
            type="button" 
            class="btn-primary" 
            @click="confirmMediaSelection"
            :disabled="!selectedMediaId"
          >
            Выбрать
          </button>
        </footer>
      </div>
    </div>

    <!-- Media Preview Modal -->
    <div v-if="showMediaPreview" class="media-modal" @click="closeMediaPreview">
      <div class="media-modal-content media-modal-content--large" @click.stop>
        <header class="media-modal-header">
          <h4>Предпросмотр медиа</h4>
          <button type="button" class="close-btn" @click="closeMediaPreview">×</button>
        </header>
        
        <div class="media-modal-body">
          <div class="preview-container">
            <HLSPlayer
              v-if="previewMediaAsset?.type === 'VIDEO'"
              :src="previewMediaAsset.url"
              :show-controls="true"
              :show-info="true"
              :anti-seek="false"
            />
            <HLSAudioPlayer
              v-else-if="previewMediaAsset?.type === 'AUDIO'"
              :src="previewMediaAsset.url"
              :show-controls="true"
              :show-info="true"
              :show-waveform="true"
              :anti-seek="false"
            />
            <img
              v-else-if="previewMediaAsset?.type === 'IMAGE'"
              :src="previewMediaAsset.url"
              :alt="previewMediaAsset.meta?.title || 'Preview'"
              class="preview-image"
            />
          </div>
          
          <div v-if="previewMediaAsset" class="preview-details">
            <div class="detail-row">
              <span class="detail-label">ID:</span>
              <span class="detail-value">{{ previewMediaAsset.id }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Тип:</span>
              <span class="detail-value">{{ previewMediaAsset.type }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Название:</span>
              <span class="detail-value">{{ previewMediaAsset.meta?.title || 'Без названия' }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Длительность:</span>
              <span class="detail-value">{{ formatDuration(previewMediaAsset.durationMs) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
  <p v-else class="placeholder">{{ strings.loading }}</p>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useCurrentMessages } from '@/i18n/locale';
import {
  QuestionSchema,
  type Question,
  type Pack,
  type QuestionType,
} from '@/validators/questionSchemas';
import { fetchQuestionPackById, savePack as persistPack, fetchMediaAssets, type MediaAsset } from '@/api/admin';
import HLSPlayer from '@/components/media/HLSPlayer.vue';
import HLSAudioPlayer from '@/components/media/HLSAudioPlayer.vue';
import BlitzRound from '@/components/rounds/Blitz.vue';
import FactRound from '@/components/rounds/FactMyth.vue';
import TimelineRound from '@/components/rounds/Timeline.vue';
import OddRound from '@/components/rounds/OddOneOut.vue';
import CommonRound from '@/components/rounds/CommonLink.vue';
import GeoRound from '@/components/rounds/GeoMap.vue';
import FinalRound from '@/components/rounds/Final.vue';
import MelodyRound from '@/components/rounds/Melody.vue';
import SceneRound from '@/components/rounds/Scene.vue';
import LocalizedPrompt from '@/components/admin/shared/LocalizedPrompt.vue';
import LocaleArrayEditor from '@/components/admin/shared/LocaleArrayEditor.vue';

const messages = useCurrentMessages();
const strings = computed(() => messages.value.admin.editor);

const roundPreviewMap: Record<QuestionType, any> = {
  BLITZ: BlitzRound,
  FACT_MYTH: FactRound,
  TIMELINE: TimelineRound,
  ODD_ONE_OUT: OddRound,
  COMMON_LINK: CommonRound,
  GEOMAP: GeoRound,
  FINAL: FinalRound,
  MELODY: MelodyRound,
  SCENE: SceneRound,
};

const route = useRoute();
const packId = computed(() => route.params.id as string);

const pack = ref<Pack | null>(null);
const saving = ref(false);
const message = ref('');

const selectedIndexes = reactive({ round: 0, question: 0 });

// Media management
const mediaAssets = ref<MediaAsset[]>([]);
const loadingMedia = ref(false);
const showMediaSelector = ref(false);
const showMediaPreview = ref(false);
const mediaSelectorType = ref<'MELODY' | 'SCENE'>('MELODY');
const mediaSelectorMediaType = ref<'AUDIO' | 'VIDEO' | 'IMAGE'>('AUDIO');
const selectedMediaId = ref<string>('');
const mediaSearchQuery = ref('');
const previewMediaAsset = ref<MediaAsset | null>(null);
const currentMediaField = ref<'clipId' | 'stillId'>('clipId');

const selected = computed(() => {
  if (!pack.value) return null;
  const round = pack.value.rounds[selectedIndexes.round];
  if (!round) return null;
  const question = round.questions[selectedIndexes.question];
  if (!question) return null;
  return { round, question };
});

const previewComponent = computed(() => {
  if (!selected.value) return null;
  return roundPreviewMap[selected.value.question.type as QuestionType];
});

const blitzOptions = computed({
  get() {
    if (!selected.value || selected.value.question.type !== 'BLITZ') return [] as string[];
    const payload = selected.value.question.payload as any;
    if (!Array.isArray(payload.options)) payload.options = [];
    return payload.options;
  },
  set(value: string[]) {
    if (!selected.value || selected.value.question.type !== 'BLITZ') return;
    (selected.value.question.payload as any).options = value;
  },
});

const filteredMediaAssets = computed(() => {
  let filtered = mediaAssets.value;
  
  // Filter by media type
  if (mediaSelectorMediaType.value) {
    filtered = filtered.filter(asset => asset.type === mediaSelectorMediaType.value);
  }
  
  // Filter by search query
  if (mediaSearchQuery.value) {
    const query = mediaSearchQuery.value.toLowerCase();
    filtered = filtered.filter(asset => 
      (asset.meta?.title?.toLowerCase().includes(query)) ||
      asset.id.toLowerCase().includes(query)
    );
  }
  
  return filtered;
});

onMounted(async () => {
  try {
    const data = await fetchQuestionPackById(packId.value);
    if (!data.title) data.title = {} as any;
    data.rounds.forEach((round) => {
      round.questions.forEach((question) => {
        if (!question.payload) {
          const defaults = createDefaultQuestion(question.id, question.type as QuestionType);
          question.payload = defaults.payload;
        }
      });
    });
    pack.value = data;
  } catch (error) {
    // If pack doesn't exist, create a new one
    if (error instanceof Error && error.message.includes('404')) {
      pack.value = createNewPack();
    } else {
      message.value = error instanceof Error ? error.message : 'Ошибка загрузки пака';
    }
  }
});

function createNewPack(): Pack {
  return {
    id: packId.value,
    title: { ru: 'Новый пак', en: 'New Pack' },
    locale: 'mixed',
    rounds: [
      {
        type: 'BLITZ',
        questions: [
          createDefaultQuestion('q_1', 'BLITZ')
        ]
      }
    ]
  };
}

function selectQuestion(roundIndex: number, questionIndex: number) {
  selectedIndexes.round = roundIndex;
  selectedIndexes.question = questionIndex;
}

function isSelected(roundIndex: number, questionIndex: number) {
  return selectedIndexes.round === roundIndex && selectedIndexes.question === questionIndex;
}

function addQuestion() {
  if (!pack.value) return;
  const targetRound = pack.value.rounds[0];
  const id = `q_${Math.random().toString(36).slice(2, 7)}`;
  targetRound.questions.push(createDefaultQuestion(id, 'BLITZ'));
  selectQuestion(0, targetRound.questions.length - 1);
}

function duplicateQuestion(roundIndex: number, questionIndex: number) {
  if (!pack.value) return;
  const round = pack.value.rounds[roundIndex];
  const original = round.questions[questionIndex];
  const copy = structuredClone(original);
  copy.id = `${copy.id}_copy`;
  round.questions.splice(questionIndex + 1, 0, copy);
  selectQuestion(roundIndex, questionIndex + 1);
}

function deleteQuestion(roundIndex: number, questionIndex: number) {
  if (!pack.value) return;
  const round = pack.value.rounds[roundIndex];
  round.questions.splice(questionIndex, 1);
  selectQuestion(roundIndex, Math.max(0, questionIndex - 1));
}

function moveQuestionUp(roundIndex: number, questionIndex: number) {
  if (!pack.value || questionIndex === 0) return;
  const round = pack.value.rounds[roundIndex];
  const question = round.questions[questionIndex];
  round.questions.splice(questionIndex, 1);
  round.questions.splice(questionIndex - 1, 0, question);
  selectQuestion(roundIndex, questionIndex - 1);
}

function moveQuestionDown(roundIndex: number, questionIndex: number) {
  if (!pack.value) return;
  const round = pack.value.rounds[roundIndex];
  if (questionIndex >= round.questions.length - 1) return;
  const question = round.questions[questionIndex];
  round.questions.splice(questionIndex, 1);
  round.questions.splice(questionIndex + 1, 0, question);
  selectQuestion(roundIndex, questionIndex + 1);
}

function moveQuestionToRound(fromRoundIndex: number, questionIndex: number, toRoundIndex: number) {
  if (!pack.value || fromRoundIndex === toRoundIndex) return;
  const fromRound = pack.value.rounds[fromRoundIndex];
  const toRound = pack.value.rounds[toRoundIndex];
  const question = fromRound.questions[questionIndex];
  
  // Remove from source round
  fromRound.questions.splice(questionIndex, 1);
  
  // Add to target round
  toRound.questions.push(question);
  
  // Select the moved question in the new round
  selectQuestion(toRoundIndex, toRound.questions.length - 1);
}

function addRound() {
  if (!pack.value) return;
  const newRound = {
    type: 'BLITZ',
    questions: []
  };
  pack.value.rounds.push(newRound);
}

function deleteRound(roundIndex: number) {
  if (!pack.value || pack.value.rounds.length <= 1) return;
  
  // Move all questions from this round to the first round
  const roundToDelete = pack.value.rounds[roundIndex];
  if (roundToDelete.questions.length > 0) {
    pack.value.rounds[0].questions.push(...roundToDelete.questions);
  }
  
  // Remove the round
  pack.value.rounds.splice(roundIndex, 1);
  
  // Adjust selection if needed
  if (selectedIndexes.round >= roundIndex) {
    selectedIndexes.round = Math.max(0, selectedIndexes.round - 1);
    selectedIndexes.question = 0;
  }
}

function addBlitzOption() {
  blitzOptions.value = [...blitzOptions.value, ''];
}

function removeBlitzOption(index: number) {
  const next = [...blitzOptions.value];
  next.splice(index, 1);
  blitzOptions.value = next;
}

function createDefaultQuestion(id: string, type: QuestionType): Question {
  const question: Question = {
    id,
    type,
    payload: {},
  } as Question;
  switch (type) {
    case 'BLITZ':
      question.payload = { prompt: { ru: '', en: '' }, options: [''], limitMs: 30000 };
      break;
    case 'FACT_MYTH':
      question.payload = { prompt: { ru: '', en: '' }, limitMs: 30000, explain: false };
      break;
    case 'TIMELINE':
      question.payload = { prompt: { ru: '', en: '' }, steps: { ru: [], en: [] }, limitMs: 60000 };
      break;
    case 'ODD_ONE_OUT':
      question.payload = { prompt: { ru: '', en: '' }, options: { ru: ['', '', '', ''], en: ['', '', '', ''] }, limitMs: 30000, reasonRequired: false };
      break;
    case 'COMMON_LINK':
      question.payload = { prompt: { ru: '', en: '' }, items: { ru: [], en: [] }, limitMs: 30000 };
      break;
    case 'GEOMAP':
      question.payload = { prompt: { ru: '', en: '' }, answer: { lat: 0, lng: 0 }, toleranceKm: 100, limitMs: 45000 };
      break;
    case 'FINAL':
      question.payload = { prompt: { ru: '', en: '' }, minStakePct: 10, maxStakePct: 50, limitMs: 60000 };
      break;
    case 'MELODY':
      question.payload = { clipId: '', checkMode: 'TITLE', clipDurationMs: 4000, prompt: { ru: '', en: '' } };
      break;
    case 'SCENE':
      question.payload = { clipId: '', checkMode: 'TITLE', clipDurationMs: 5000, prompt: { ru: '', en: '' } };
      break;
  }
  return question;
}

async function save() {
  if (!pack.value) return;
  saving.value = true;
  message.value = '';
  try {
    validatePack(pack.value);
    await persistPack(pack.value);
    message.value = strings.value.success;
  } catch (error) {
    message.value = error instanceof Error ? error.message : strings.value.validationError;
  } finally {
    saving.value = false;
  }
}

function validatePack(currentPack: Pack) {
  const errors: string[] = [];
  
  // Validate pack structure
  if (!currentPack.rounds || currentPack.rounds.length === 0) {
    errors.push('Пак должен содержать хотя бы один раунд');
  }
  
  currentPack.rounds.forEach((round, roundIndex) => {
    if (!round.questions || round.questions.length === 0) {
      errors.push(`Раунд ${roundIndex + 1} должен содержать хотя бы один вопрос`);
    }
    
    round.questions.forEach((question, questionIndex) => {
      const result = QuestionSchema.safeParse(question);
      if (!result.success) {
        const questionErrors = result.error.errors.map((issue) => 
          `Раунд ${roundIndex + 1}, Вопрос ${questionIndex + 1}: ${issue.message}`
        );
        errors.push(...questionErrors);
      }
      
      // Additional validation for specific question types
      if (question.type === 'BLITZ' && question.payload.options && question.payload.options.length < 2) {
        errors.push(`Раунд ${roundIndex + 1}, Вопрос ${questionIndex + 1}: BLITZ должен содержать минимум 2 варианта ответа`);
      }
      
      if (question.type === 'ODD_ONE_OUT' && question.payload.options) {
        const ruOptions = question.payload.options.ru || [];
        const enOptions = question.payload.options.en || [];
        if (ruOptions.length < 4 || enOptions.length < 4) {
          errors.push(`Раунд ${roundIndex + 1}, Вопрос ${questionIndex + 1}: ODD_ONE_OUT должен содержать минимум 4 варианта`);
        }
      }
      
      if (question.type === 'TIMELINE' && question.payload.steps) {
        const ruSteps = question.payload.steps.ru || [];
        const enSteps = question.payload.steps.en || [];
        if (ruSteps.length < 2 || enSteps.length < 2) {
          errors.push(`Раунд ${roundIndex + 1}, Вопрос ${questionIndex + 1}: TIMELINE должен содержать минимум 2 шага`);
        }
      }
    });
  });
  
  if (errors.length > 0) {
    throw new Error(errors.join('\n'));
  }
}

function noop() {}

// Media management functions
async function loadMediaAssets() {
  loadingMedia.value = true;
  try {
    mediaAssets.value = await fetchMediaAssets();
  } catch (err) {
    console.error('Failed to load media assets:', err);
  } finally {
    loadingMedia.value = false;
  }
}

function openMediaSelector(questionType: 'MELODY' | 'SCENE', mediaType?: 'AUDIO' | 'VIDEO' | 'IMAGE') {
  mediaSelectorType.value = questionType;
  
  if (mediaType) {
    mediaSelectorMediaType.value = mediaType;
    currentMediaField.value = mediaType === 'IMAGE' ? 'stillId' : 'clipId';
  } else if (questionType === 'MELODY') {
    mediaSelectorMediaType.value = 'AUDIO';
    currentMediaField.value = 'clipId';
  } else {
    mediaSelectorMediaType.value = 'VIDEO';
    currentMediaField.value = 'clipId';
  }
  
  selectedMediaId.value = '';
  mediaSearchQuery.value = '';
  showMediaSelector.value = true;
  
  // Load media assets if not already loaded
  if (mediaAssets.value.length === 0) {
    loadMediaAssets();
  }
}

function closeMediaSelector() {
  showMediaSelector.value = false;
  selectedMediaId.value = '';
  mediaSearchQuery.value = '';
}

function selectMedia(asset: MediaAsset) {
  selectedMediaId.value = asset.id;
}

function confirmMediaSelection() {
  if (!selectedMediaId.value || !selected.value) return;
  
  // Update the question payload
  const payload = selected.value.question.payload as any;
  payload[currentMediaField.value] = selectedMediaId.value;
  
  closeMediaSelector();
}

async function previewMedia(mediaId: string, expectedType: 'AUDIO' | 'VIDEO' | 'IMAGE') {
  if (!mediaId) return;
  
  // Load media assets if not already loaded
  if (mediaAssets.value.length === 0) {
    await loadMediaAssets();
  }
  
  const asset = mediaAssets.value.find(a => a.id === mediaId);
  if (asset) {
    previewMediaAsset.value = asset;
    showMediaPreview.value = true;
  } else {
    message.value = `Медиафайл с ID "${mediaId}" не найден`;
  }
}

function closeMediaPreview() {
  showMediaPreview.value = false;
  previewMediaAsset.value = null;
}

function formatDuration(durationMs?: number): string {
  if (!durationMs) return '—';
  const seconds = Math.round(durationMs / 1000);
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return mins > 0 ? `${mins}:${secs.toString().padStart(2, '0')}` : `${secs}s`;
}
</script>

<style scoped>
/* same styles as previous version */
.editor {
  display: grid;
  gap: 1.5rem;
}
.editor__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.layout {
  display: grid;
  grid-template-columns: 320px 1fr;
  gap: 1.5rem;
}
.sidebar {
  display: grid;
  gap: 1.5rem;
}
.sidebar__section {
  background: #fff;
  border-radius: 1rem;
  padding: 1rem 1.25rem;
  display: grid;
  gap: 0.75rem;
}
.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.75rem;
}

.round-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.round-item {
  margin-bottom: 1rem;
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 0.5rem;
  padding: 0.75rem;
}

.round-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.5rem;
  padding-bottom: 0.5rem;
  border-bottom: 1px solid rgba(148, 163, 184, 0.1);
}

.round-actions {
  display: flex;
  gap: 0.25rem;
}

.question-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.question-item {
  margin-bottom: 0.5rem;
}

.question-item button:first-child {
  width: 100%;
  text-align: left;
  background: rgba(148, 163, 184, 0.2);
  border: none;
  border-radius: 0.5rem;
  padding: 0.4rem 0.6rem;
  cursor: pointer;
  margin-bottom: 0.25rem;
}

.question-item--active button:first-child {
  background: #38bdf8;
  color: #0f172a;
}

.question-actions {
  display: flex;
  gap: 0.25rem;
  align-items: center;
  flex-wrap: wrap;
}

.btn-small {
  padding: 0.2rem 0.4rem;
  border: 1px solid rgba(148, 163, 184, 0.3);
  border-radius: 0.25rem;
  background: white;
  cursor: pointer;
  font-size: 0.8rem;
  line-height: 1;
}

.btn-small:hover {
  background: rgba(148, 163, 184, 0.1);
}

.btn-small:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-danger {
  color: #dc2626;
  border-color: #dc2626;
}

.btn-danger:hover:not(:disabled) {
  background: #fef2f2;
}

.move-select {
  padding: 0.2rem 0.3rem;
  border: 1px solid rgba(148, 163, 184, 0.3);
  border-radius: 0.25rem;
  font-size: 0.8rem;
  background: white;
}

.message {
  padding: 1rem;
  border-radius: 0.5rem;
  background: #d1fae5;
  color: #065f46;
  border: 1px solid #a7f3d0;
  margin-top: 1rem;
}

.message--error {
  background: #fef2f2;
  color: #991b1b;
  border-color: #fecaca;
}

.message pre {
  margin: 0;
  font-family: inherit;
  white-space: pre-wrap;
  word-wrap: break-word;
}

/* Media field styles */
.media-field {
  margin-bottom: 1rem;
}

.media-input-group {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  margin-top: 0.5rem;
}

.media-input-group input {
  flex: 1;
}

.media-select-btn,
.media-preview-btn {
  padding: 0.5rem 0.75rem;
  border: 1px solid #d1d5db;
  background: white;
  border-radius: 0.375rem;
  cursor: pointer;
  font-size: 0.875rem;
  white-space: nowrap;
  transition: all 0.2s;
}

.media-select-btn:hover,
.media-preview-btn:hover {
  background: #f3f4f6;
  border-color: #9ca3af;
}

.media-select-btn {
  background: #3b82f6;
  color: white;
  border-color: #3b82f6;
}

.media-select-btn:hover {
  background: #2563eb;
  border-color: #2563eb;
}

/* Media modal styles */
.media-modal {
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

.media-modal-content {
  background: white;
  border-radius: 0.75rem;
  max-width: 800px;
  max-height: 90vh;
  width: 100%;
  overflow: hidden;
  display: grid;
  grid-template-rows: auto 1fr auto;
}

.media-modal-content--large {
  max-width: 1000px;
}

.media-modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #e5e7eb;
}

.media-modal-header h4 {
  margin: 0;
  color: #374151;
  font-size: 1.125rem;
}

.close-btn {
  background: none;
  border: none;
  font-size: 1.5rem;
  cursor: pointer;
  color: #6b7280;
  padding: 0.25rem;
  border-radius: 0.25rem;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.close-btn:hover {
  background: #f3f4f6;
  color: #374151;
}

.media-modal-body {
  padding: 1.5rem;
  overflow-y: auto;
}

.media-filters {
  margin-bottom: 1rem;
}

.media-search {
  width: 100%;
  padding: 0.5rem;
  border: 1px solid #d1d5db;
  border-radius: 0.375rem;
  font-size: 0.875rem;
}

.loading-state,
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 3rem;
  text-align: center;
  color: #6b7280;
}

.spinner {
  width: 32px;
  height: 32px;
  border: 3px solid #e5e7eb;
  border-top: 3px solid #3b82f6;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 1rem;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.empty-icon {
  font-size: 3rem;
  margin-bottom: 1rem;
}

.media-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 1rem;
}

.media-item {
  background: white;
  border: 2px solid #e5e7eb;
  border-radius: 0.5rem;
  overflow: hidden;
  cursor: pointer;
  transition: all 0.2s;
}

.media-item:hover {
  border-color: #3b82f6;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
}

.media-item--selected {
  border-color: #3b82f6;
  background: #eff6ff;
}

.media-preview {
  height: 120px;
  background: #f3f4f6;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.media-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.media-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
}

.media-icon {
  font-size: 2rem;
  opacity: 0.5;
}

.media-info {
  padding: 0.75rem;
}

.media-title {
  margin: 0 0 0.5rem 0;
  font-size: 0.875rem;
  font-weight: 600;
  color: #374151;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.media-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.media-type {
  background: #3b82f6;
  color: white;
  padding: 0.125rem 0.375rem;
  border-radius: 0.25rem;
  font-size: 0.75rem;
  font-weight: 600;
}

.media-duration {
  font-family: monospace;
  font-size: 0.75rem;
  color: #6b7280;
}

.media-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  padding: 1rem 1.5rem;
  border-top: 1px solid #e5e7eb;
  background: #f8fafc;
}

.btn-secondary,
.btn-primary {
  padding: 0.5rem 1rem;
  border-radius: 0.375rem;
  cursor: pointer;
  font-weight: 600;
  transition: all 0.2s;
}

.btn-secondary {
  background: white;
  color: #374151;
  border: 1px solid #d1d5db;
}

.btn-secondary:hover {
  background: #f3f4f6;
}

.btn-primary {
  background: #3b82f6;
  color: white;
  border: 1px solid #3b82f6;
}

.btn-primary:hover:not(:disabled) {
  background: #2563eb;
  border-color: #2563eb;
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.preview-container {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 300px;
  background: #f8fafc;
  border-radius: 0.5rem;
  margin-bottom: 1rem;
}

.preview-image {
  max-width: 100%;
  max-height: 500px;
  object-fit: contain;
  border-radius: 0.5rem;
}

.preview-details {
  background: #f8fafc;
  border-radius: 0.5rem;
  padding: 1rem;
  display: grid;
  gap: 0.5rem;
}

.detail-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.detail-label {
  font-weight: 600;
  color: #374151;
}

.detail-value {
  color: #6b7280;
  font-family: monospace;
  font-size: 0.875rem;
}
.editor__content {
  background: #fff;
  border-radius: 1rem;
  padding: 1.5rem;
  display: grid;
  gap: 1rem;
}
.editor__content-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.form-grid {
  display: grid;
  gap: 1rem;
}
.list-editor {
  display: grid;
  gap: 0.5rem;
}
.list-editor__row {
  display: flex;
  gap: 0.5rem;
}
.primary,
.secondary {
  padding: 0.5rem 1.25rem;
  border-radius: 999px;
  border: none;
  font-weight: 600;
  cursor: pointer;
}
.primary {
  background: #38bdf8;
  color: #0f172a;
}
.secondary {
  background: rgba(59, 130, 246, 0.12);
  color: #1e3a8a;
}
.checkbox {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}
.preview {
  background: rgba(15, 23, 42, 0.05);
  border-radius: 1rem;
  padding: 1rem;
}
.placeholder {
  color: #475569;
}
.message {
  color: #166534;
}
</style>
