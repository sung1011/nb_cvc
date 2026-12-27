<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import LetterTile from '../components/letterTile.vue'
import ProgressBeads from '../components/progressBeads.vue'
import RoundComplete from '../components/roundComplete.vue'
import WordPicture from '../components/wordPicture.vue'
import { PHONEMES, SHORT_VOWEL_KEY, type VowelLetter } from '../data/phonemes'
import { STAGES, type WordEntry } from '../data/wordBank'
import { buildVowelRound, type VowelProblem } from '../logic/problems'
import { playCorrectChime, playSoftNudge, warmSoundEffects } from '../logic/soundEffects'
import { cancelSpeech, playPhoneme, playWord } from '../logic/speechEngine'
import type { AppSession } from '../session/appSession'

const props = defineProps<{
  session: AppSession
}>()

const emit = defineEmits<{
  openAtlas: []
}>()

const problems = ref<VowelProblem[]>([])
const index = ref(0)
const solved = ref(false)
const finished = ref(false)
const wrongVowel = ref<'' | VowelLetter>('')
const wrongCountOnCard = ref(0)
const totalMisses = ref(0)

const current = computed(() => problems.value[index.value] ?? null)
const stageMeta = computed(() => {
  const s = current.value?.word.stage ?? 1
  return STAGES.find((m) => m.id === s) ?? STAGES[0]!
})
const practicedWords = computed<WordEntry[]>(() => problems.value.map((p) => p.word))
const earnedStars = computed(() => (totalMisses.value === 0 ? 3 : totalMisses.value <= 2 ? 2 : 1))

function startNewRound() {
  cancelSpeech()
  problems.value = buildVowelRound({
    activeStages: props.session.state.activeStages,
    masteredIds: props.session.masteredSet.value,
    focusIds: props.session.state.focusIds,
    dueIds: props.session.dueWordIds.value,
    count: props.session.state.roundSize,
    includeExtra: props.session.state.includeExtraWords,
  })
  index.value = 0
  totalMisses.value = 0
  finished.value = false
  setupCard()
}

function setupCard() {
  cancelSpeech()
  solved.value = false
  wrongVowel.value = ''
  wrongCountOnCard.value = 0
  const cur = current.value
  if (!cur) return
  window.setTimeout(() => {
    if (current.value?.id === cur.id) {
      void playWord(cur.word.id, { rate: props.session.state.slowDefault ? 0.82 : 1 })
    }
  }, 240)
}

function pickVowel(v: VowelLetter) {
  warmSoundEffects()
  const cur = current.value
  if (!cur || solved.value) return
  if (v === cur.word.vowel) {
    solved.value = true
    playCorrectChime()
    props.session.recordOutcome(cur.word.id, wrongCountOnCard.value === 0, 'vowel')
    window.setTimeout(() => {
      void playWord(cur.word.id)
    }, 220)
  } else {
    wrongVowel.value = v
    wrongCountOnCard.value += 1
    totalMisses.value += 1
    playSoftNudge()
    props.session.recordOutcome(cur.word.id, false, 'vowel')
    // Play the short sound of the tapped vowel so child hears why it differs!
    void playPhoneme(SHORT_VOWEL_KEY[v])
    window.setTimeout(() => {
      wrongVowel.value = ''
    }, 520)
  }
}

function playHintVowel() {
  warmSoundEffects()
  const cur = current.value
  if (!cur) return
  void playPhoneme(SHORT_VOWEL_KEY[cur.word.vowel], { rate: 0.85 })
}

function nextCard() {
  warmSoundEffects()
  if (index.value + 1 >= problems.value.length) {
    props.session.recordRoundFinished()
    finished.value = true
    return
  }
  index.value += 1
  setupCard()
}

watch(
  () => [
    props.session.state.activeStages.join(','),
    props.session.state.roundSize,
    props.session.state.includeExtraWords,
  ],
  startNewRound,
  { immediate: true },
)

onUnmounted(cancelSpeech)
</script>

<template>
  <section class="mode-wrap">
    <RoundComplete
      v-if="finished"
      mode-title="元音小耳朵"
      :practiced-words="practicedWords"
      :stars="earnedStars"
      @again="startNewRound"
      @atlas="emit('openAtlas')"
    />

    <template v-else-if="current">
      <ProgressBeads
        :current="index + (solved ? 1 : 0)"
        :total="problems.length"
        :stage-label="stageMeta.titleEn"
      />

      <div class="story-card vowel-card">
        <div class="vowel-head">
          <WordPicture
            v-if="session.state.showPictures || solved"
            :word-id="current.word.id"
            size="md"
            clickable
            @tap="playWord(current.word.id)"
          />
          <div class="listen-row">
            <button
              type="button"
              class="pill-btn pill-btn--coral pill-btn--sm"
              @click="playWord(current.word.id)"
            >
              🔊 听单词
            </button>
            <button
              type="button"
              class="pill-btn pill-btn--cream pill-btn--sm"
              @click="playHintVowel"
            >
              👂 只听中间元音
            </button>
          </div>
          <p v-if="solved && session.state.showZh" class="solved-gloss anim-confetti">
            ✅ <strong>{{ current.word.word }}</strong>
            <span v-if="session.state.showIpa"> {{ current.word.ipa }}</span> · {{ current.word.zh }}
          </p>
        </div>

        <!-- C _ C slot frame -->
        <div class="tiles-row">
          <LetterTile
            :letter="current.word.tiles[0]!.letter"
            role="c"
            :ipa="current.word.tiles[0]!.ipa"
            :color-coded="session.state.showColorCode"
            :show-ipa="session.state.showIpa"
            @tap="current.word.tiles[0]!.phoneme && playPhoneme(current.word.tiles[0]!.phoneme)"
          />
          <LetterTile
            :letter="solved ? current.word.tiles[1]!.letter : '?'"
            :role="solved ? 'v-short' : 'empty'"
            :ipa="solved ? current.word.tiles[1]!.ipa : '选元音'"
            :color-coded="session.state.showColorCode"
            :show-ipa="session.state.showIpa"
            :active="solved"
            @tap="playHintVowel"
          />
          <LetterTile
            :letter="current.word.tiles[2]!.letter"
            role="c"
            :ipa="current.word.tiles[2]!.ipa"
            :color-coded="session.state.showColorCode"
            :show-ipa="session.state.showIpa"
            @tap="current.word.tiles[2]!.phoneme && playPhoneme(current.word.tiles[2]!.phoneme)"
          />
        </div>

        <!-- Vowel choices -->
        <div v-if="!solved" class="vowel-tray">
          <button
            v-for="v in current.choices"
            :key="v"
            type="button"
            class="vowel-choice"
            :class="{
              'anim-wobble': wrongVowel === v,
              'vowel-choice--hint': wrongCountOnCard >= 2 && v === current.word.vowel,
            }"
            @click="pickVowel(v)"
          >
            <span class="vowel-choice__letter">{{ v }}</span>
            <span v-if="session.state.showIpa" class="vowel-choice__ipa">
              {{ PHONEMES[SHORT_VOWEL_KEY[v]].ipa }}
            </span>
          </button>
        </div>

        <!-- After solving: optional minimal-pair ear compare bar -->
        <div v-if="solved && current.neighbors.length > 0" class="minimal-box">
          <span class="minimal-box__label">✨ 易混兄弟词（点一点听区别）：</span>
          <div class="minimal-chips">
            <button
              type="button"
              class="minimal-chip minimal-chip--now"
              @click="playWord(current.word.id)"
            >
              🔊 {{ current.word.word }}
            </button>
            <button
              v-for="n in current.neighbors"
              :key="n.id"
              type="button"
              class="minimal-chip"
              @click="playWord(n.id)"
            >
              🔊 {{ n.word }}
            </button>
          </div>
        </div>
      </div>

      <div v-if="solved" class="next-wrap">
        <button type="button" class="pill-btn pill-btn--teal" @click="nextCard">
          {{ index + 1 >= problems.length ? '完成本轮 ★' : '下一题 →' }}
        </button>
      </div>
    </template>
  </section>
</template>

<style scoped>
.mode-wrap {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.vowel-card {
  padding: 16px 14px 18px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.vowel-head {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.listen-row {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: center;
}

.solved-gloss {
  margin: 0;
  padding: 5px 14px;
  border-radius: 999px;
  background: var(--teal-light);
  color: var(--teal-lip);
  font-size: 0.96rem;
}

.tiles-row {
  display: flex;
  gap: 6px;
  justify-content: center;
}

.vowel-tray {
  display: flex;
  gap: 8px;
  flex-wrap: nowrap;
  justify-content: center;
  width: 100%;
  padding-top: 4px;
}

.vowel-choice {
  flex: 1 1 0;
  max-width: 64px;
  min-width: 48px;
  height: 66px;
  border-radius: 18px;
  background: linear-gradient(180deg, #ffffff, #f7fbff);
  color: var(--ink);
  border: 1.5px solid #d6e5f3;
  box-shadow:
    0 4px 0 #d5e4f2,
    0 6px 14px rgba(45, 118, 196, 0.08);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  transition: transform 0.12s ease;
}

.vowel-choice:active {
  transform: translateY(3px);
  box-shadow: 0 1px 0 #d5e4f2;
}

.vowel-choice--hint {
  border-color: var(--gold);
  background: var(--gold-light);
  box-shadow:
    0 4px 0 #e5c35a,
    0 0 0 4px rgba(255, 201, 56, 0.35);
  transform: scale(1.06);
}

.vowel-choice__letter {
  font-size: 1.95rem;
  font-weight: 700;
  line-height: 1;
}

.vowel-choice__ipa {
  font-size: 0.72rem;
  color: var(--muted);
}

.minimal-box {
  width: 100%;
  padding: 12px;
  border-radius: 18px;
  background: #f2f8ff;
  border: 1.5px solid #dcebfa;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.minimal-box__label {
  font-size: 0.82rem;
  color: var(--muted);
  font-weight: 700;
}

.minimal-chips {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: center;
}

.minimal-chip {
  padding: 6px 13px;
  border-radius: 999px;
  background: #ffffff;
  border: 1.5px solid #d5e5f5;
  box-shadow: 0 3px 8px rgba(45, 118, 196, 0.08);
  font-weight: 700;
  font-size: 0.92rem;
}

.minimal-chip--now {
  background: var(--gold-light);
  border-color: var(--gold);
}

.next-wrap {
  display: flex;
  justify-content: center;
}
</style>
