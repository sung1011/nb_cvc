<script setup lang="ts">
import { computed, ref } from 'vue'
import WordPicture from '../components/wordPicture.vue'
import {
  MAGIC_PAIRS,
  STAGES,
  WORD_BANK,
  type MagicPair,
  type StageId,
  type WordEntry,
} from '../data/wordBank'
import { getRecentCalendarDays } from '../logic/dailyQuest'
import { playMagicZap, playTileTap, warmSoundEffects } from '../logic/soundEffects'
import { playWord, resolvePublicUrl } from '../logic/speechEngine'
import type { AppSession } from '../session/appSession'

const props = defineProps<{
  session: AppSession
}>()

const emit = defineEmits<{
  back: []
}>()

type AtlasFilter = 'magic' | 'all' | 'short' | 'focus' | 'mastered'

const filter = ref<AtlasFilter>('magic')
const selectedStage = ref<StageId | null>(null)
const query = ref('')
const zappingPairId = ref('')

const recentDays = computed(() => getRecentCalendarDays(14))
const stampSet = computed(() => new Set(props.session.state.stampDays))
const gradSet = computed(() => new Set(props.session.graduationSuggestions.value))

const filteredPairs = computed<MagicPair[]>(() => {
  const q = query.value.trim().toLowerCase()
  return MAGIC_PAIRS.filter((p) => {
    if (selectedStage.value && p.stage !== selectedStage.value) return false
    if (!q) return true
    return (
      p.cvc.id.includes(q) ||
      p.cvce.id.includes(q) ||
      p.cvc.zh.includes(q) ||
      p.cvce.zh.includes(q)
    )
  })
})

const filteredWords = computed<WordEntry[]>(() => {
  const q = query.value.trim().toLowerCase()
  return WORD_BANK.filter((w) => {
    if (selectedStage.value && w.stage !== selectedStage.value) return false
    if (filter.value === 'short' && w.kind !== 'cvc') return false
    if (filter.value === 'focus' && !props.session.focusSet.value.has(w.id)) return false
    if (filter.value === 'mastered' && !props.session.masteredSet.value.has(w.id)) return false
    if (!q) return true
    return (
      w.id.includes(q) ||
      w.rime.includes(q) ||
      w.zh.includes(q) ||
      w.ipa.toLowerCase().includes(q)
    )
  })
})

function toggleStageFilter(stageId: StageId) {
  warmSoundEffects()
  playTileTap(stageId)
  if (selectedStage.value === stageId) {
    selectedStage.value = null
  } else {
    selectedStage.value = stageId
    if (stageId <= 5 && filter.value === 'magic') {
      filter.value = 'all'
    }
  }
}

function playPairDemo(pair: MagicPair) {
  warmSoundEffects()
  zappingPairId.value = pair.id
  void playWord(pair.cvc.id)
  window.setTimeout(() => {
    playMagicZap()
  }, 560)
  window.setTimeout(() => {
    void playWord(pair.cvce.id)
  }, 840)
  window.setTimeout(() => {
    if (zappingPairId.value === pair.id) zappingPairId.value = ''
  }, 1600)
}

function tileColorClass(letter: string, role: WordEntry['tiles'][number]['role']): string {
  void letter
  if (!props.session.state.showColorCode) return 'ch-cons'
  if (role === 'v-short') return 'ch-short'
  if (role === 'v-long') return 'ch-long'
  if (role === 'silent-e') return 'ch-silent'
  return 'ch-cons'
}
</script>

<template>
  <section class="atlas-page">
    <header class="atlas-top">
      <button type="button" class="pill-btn pill-btn--cream pill-btn--sm" @click="emit('back')">
        ← 返回练习
      </button>
      <h1 class="atlas-title">Phonics Atlas · 词墙</h1>
      <span class="star-counter">⭐ {{ session.practicedWordCount.value }} / {{ WORD_BANK.length }}</span>
    </header>

    <!-- 7 Stage Badges + Master Crown Ribbon (matching Demo #3!) -->
    <div class="story-card badges-panel">
      <div class="ribbon-title">Stage Badges · 阶段勋章</div>
      <div class="badges-grid">
        <button
          v-for="badge in session.stageBadges.value"
          :key="badge.stageId"
          type="button"
          class="badge-btn"
          :class="{
            'badge-btn--locked': !badge.unlocked,
            'badge-btn--selected': selectedStage === badge.stageId,
            'badge-btn--done': badge.completed,
          }"
          @click="toggleStageFilter(badge.stageId)"
        >
          <img
            :src="resolvePublicUrl(`art/badges/stage_${badge.stageId}.webp`)"
            :alt="`Stage ${badge.stageId}`"
            class="badge-img"
            loading="lazy"
          />
          <span class="badge-name">{{ STAGES[badge.stageId - 1]!.shortLabel }}</span>
          <span class="badge-stat">{{ badge.practiced }}/{{ badge.total }}</span>
        </button>

        <div
          class="badge-btn badge-btn--master"
          :class="{ 'badge-btn--locked': !session.masterBadgeUnlocked.value }"
        >
          <img
            :src="resolvePublicUrl('art/badges/master.webp')"
            alt="Master"
            class="badge-img"
            loading="lazy"
          />
          <span class="badge-name">Master</span>
          <span class="badge-stat">{{ session.masterBadgeUnlocked.value ? '已点亮' : '集齐 7 枚' }}</span>
        </div>
      </div>

      <!-- 14-day daily stamp tracker -->
      <div class="stamp-strip">
        <div class="stamp-strip__head">
          <span>📅 每日小印章（近 14 天）</span>
          <span class="streak-pill">🔥 连续 {{ session.streakDays.value }} 天</span>
        </div>
        <div class="cal-14">
          <div
            v-for="day in recentDays"
            :key="day"
            class="cal-cell"
            :class="{ 'cal-cell--lit': stampSet.has(day) }"
            :title="day"
          >
            <span>{{ day.slice(8) }}</span>
            <span>{{ stampSet.has(day) ? '★' : '·' }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Filter pills & Search -->
    <div class="controls-bar">
      <div class="filter-pills">
        <button
          type="button"
          class="filter-pill filter-pill--magic"
          :class="{ 'filter-pill--active': filter === 'magic' }"
          @click="filter = 'magic'"
        >
          🪄 Magic E ★ ({{ MAGIC_PAIRS.length }})
        </button>
        <button
          type="button"
          class="filter-pill"
          :class="{ 'filter-pill--active': filter === 'all' }"
          @click="filter = 'all'"
        >
          全部 ({{ WORD_BANK.length }})
        </button>
        <button
          type="button"
          class="filter-pill"
          :class="{ 'filter-pill--active': filter === 'short' }"
          @click="filter = 'short'"
        >
          短元音 CVC
        </button>
        <button
          type="button"
          class="filter-pill"
          :class="{ 'filter-pill--active': filter === 'focus' }"
          @click="filter = 'focus'"
        >
          📌 今日重点 ({{ session.state.focusIds.length }})
        </button>
        <button
          type="button"
          class="filter-pill"
          :class="{ 'filter-pill--active': filter === 'mastered' }"
          @click="filter = 'mastered'"
        >
          ⭐ 已掌握 ({{ session.state.masteredIds.length }})
        </button>
      </div>

      <div class="search-row">
        <input
          v-model="query"
          type="search"
          class="search-input"
          placeholder="搜索单词、韵脚或中文（如 hop / -at / 小猫）…"
        />
        <button
          v-if="selectedStage"
          type="button"
          class="pill-btn pill-btn--cream pill-btn--sm"
          @click="selectedStage = null"
        >
          清除 Stage {{ selectedStage }}
        </button>
      </div>

      <div v-if="selectedStage" class="batch-row">
        <span>Stage {{ selectedStage }} · {{ STAGES[selectedStage - 1]!.titleZh }}</span>
        <div class="batch-btns">
          <button
            type="button"
            class="mini-action"
            @click="session.setStageMastered(selectedStage, true)"
          >
            ✓ 本阶段全标已学
          </button>
          <button
            type="button"
            class="mini-action"
            @click="session.setStageMastered(selectedStage, false)"
          >
            ↺ 取消本阶段已学
          </button>
        </div>
      </div>
    </div>

    <!-- ==================== MAGIC E PAIRS GRID (Demo #3 Hero View!) ==================== -->
    <div v-if="filter === 'magic'" class="pairs-grid">
      <article
        v-for="pair in filteredPairs"
        :key="pair.id"
        class="story-card pair-card"
        :class="{ 'pair-card--zap': zappingPairId === pair.id }"
      >
        <div class="pair-top">
          <button
            type="button"
            class="pair-pic-btn"
            @click="playWord(pair.cvc.id)"
          >
            <WordPicture :word-id="pair.cvc.id" size="sm" />
          </button>
          <button
            type="button"
            class="pair-zap-btn"
            aria-label="演示魔法 E 变身发音"
            @click="playPairDemo(pair)"
          >
            🪄→
          </button>
          <button
            type="button"
            class="pair-pic-btn"
            @click="playWord(pair.cvce.id)"
          >
            <WordPicture :word-id="pair.cvce.id" size="sm" />
          </button>
        </div>

        <div class="pair-words">
          <button type="button" class="pair-word-btn" @click="playWord(pair.cvc.id)">
            <span
              v-for="(t, i) in pair.cvc.tiles"
              :key="i"
              :class="tileColorClass(t.letter, t.role)"
            >{{ t.letter }}</span>
          </button>
          <span class="pair-arrow">→</span>
          <button type="button" class="pair-word-btn" @click="playWord(pair.cvce.id)">
            <span
              v-for="(t, i) in pair.cvce.tiles"
              :key="i"
              :class="tileColorClass(t.letter, t.role)"
            >{{ t.letter }}</span>
            <span class="pair-spark">✦</span>
          </button>
        </div>

        <div class="pair-foot">
          <span class="pair-zh">{{ pair.cvc.zh }} → {{ pair.cvce.zh }}</span>
          <div class="card-tools">
            <button
              type="button"
              class="tool-dot"
              :class="{ 'tool-dot--on': session.focusSet.value.has(pair.cvce.id) }"
              title="设为今日重点"
              @click="session.toggleFocus(pair.cvce.id)"
            >
              📌
            </button>
            <button
              type="button"
              class="tool-dot"
              :class="{ 'tool-dot--done': session.masteredSet.value.has(pair.cvce.id) }"
              title="标记已掌握"
              @click="session.toggleMastered(pair.cvce.id)"
            >
              {{ session.masteredSet.value.has(pair.cvce.id) ? '⭐' : '☆' }}
            </button>
          </div>
        </div>
      </article>
    </div>

    <!-- ==================== ALL / FILTERED WORDS GRID ==================== -->
    <div v-else class="words-grid">
      <article v-for="w in filteredWords" :key="w.id" class="story-card word-card">
        <button type="button" class="word-card__main" @click="playWord(w.id)">
          <WordPicture :word-id="w.id" size="sm" />
          <div class="word-card__spelling">
            <span
              v-for="(t, i) in w.tiles"
              :key="i"
              :class="tileColorClass(t.letter, t.role)"
            >{{ t.letter }}</span>
          </div>
          <span class="word-card__ipa">{{ w.ipa }}</span>
          <span class="word-card__zh">{{ w.zh }}</span>
        </button>

        <div class="word-card__bar">
          <span class="stage-mini">S{{ w.stage }}</span>
          <span v-if="w.tier === 'extra'" class="tier-mini" title="进阶扩展词">进阶</span>
          <span v-if="gradSet.has(w.id)" class="grad-star" title="已非常熟练，可标为已掌握">🌟</span>
          <button
            type="button"
            class="tool-dot"
            :class="{ 'tool-dot--on': session.focusSet.value.has(w.id) }"
            title="今日重点"
            @click="session.toggleFocus(w.id)"
          >
            📌
          </button>
          <button
            type="button"
            class="tool-dot"
            :class="{ 'tool-dot--done': session.masteredSet.value.has(w.id) }"
            title="标记已掌握"
            @click="session.toggleMastered(w.id)"
          >
            {{ session.masteredSet.value.has(w.id) ? '⭐' : '☆' }}
          </button>
        </div>
      </article>
    </div>

    <p v-if="(filter === 'magic' ? filteredPairs.length : filteredWords.length) === 0" class="empty-msg">
      这个筛选条件下暂时没有单词，切换上面标签看看吧～
    </p>
  </section>
</template>

<style scoped>
.atlas-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-bottom: 24px;
}

.atlas-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: nowrap;
}

.atlas-top .pill-btn {
  white-space: nowrap;
  flex-shrink: 0;
}

.atlas-title {
  margin: 0;
  font-size: clamp(0.92rem, 3.3vw, 1.25rem);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.star-counter {
  padding: 5px 11px;
  border-radius: 999px;
  background: #ffffff;
  border: 2px solid #ffd45a;
  box-shadow: 0 4px 12px rgba(221, 161, 18, 0.18);
  color: var(--ink);
  font-weight: 700;
  font-size: 0.82rem;
  white-space: nowrap;
  flex-shrink: 0;
}

@media (max-width: 420px) {
  .atlas-top .pill-btn {
    padding: 6px 10px;
    font-size: 0.78rem;
  }
  .star-counter {
    padding: 4px 9px;
    font-size: 0.76rem;
  }
}

.badges-panel {
  padding: 16px 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ribbon-title {
  align-self: center;
  padding: 5px 16px;
  border-radius: 999px;
  background: #edf6ff;
  border: 1.5px solid #d6e7f7;
  color: var(--ink);
  font-size: 0.85rem;
  font-weight: 700;
}

.badges-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}

.badge-btn {
  padding: 8px 4px;
  border-radius: 18px;
  background: #f4f9ff;
  border: 1.5px solid transparent;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  transition: transform 0.12s ease;
}

.badge-btn:active {
  transform: scale(0.96);
}

.badge-btn--selected {
  border-color: var(--coral);
  background: var(--coral-light);
}

.badge-btn--done {
  box-shadow: 0 0 14px rgba(255, 201, 56, 0.45);
}

.badge-btn--locked .badge-img {
  filter: grayscale(0.85) opacity(0.45);
}

.badge-img {
  width: 58px;
  height: 58px;
  object-fit: contain;
}

.badge-name {
  font-size: 0.72rem;
  font-weight: 700;
  line-height: 1.1;
  text-align: center;
}

.badge-stat {
  font-size: 0.68rem;
  color: var(--muted);
}

.stamp-strip {
  border-top: 1.5px dashed #dcebfa;
  padding-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.stamp-strip__head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.82rem;
  font-weight: 700;
}

.streak-pill {
  padding: 3px 10px;
  border-radius: 99px;
  background: var(--coral-light);
  color: var(--coral-lip);
}

.cal-14 {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 5px;
}

.cal-cell {
  padding: 4px 2px;
  border-radius: 10px;
  background: #f4f9ff;
  border: 1.5px solid #e1effb;
  display: flex;
  flex-direction: column;
  align-items: center;
  font-size: 0.7rem;
}

.cal-cell--lit {
  background: var(--gold-light);
  border-color: var(--gold);
  color: var(--gold-dark);
  font-weight: 700;
}

.controls-bar {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.filter-pills {
  display: flex;
  gap: 7px;
  flex-wrap: wrap;
}

.filter-pill {
  padding: 7px 14px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.94);
  border: 1.5px solid #d5e6f7;
  box-shadow: 0 4px 10px rgba(45, 118, 196, 0.07);
  font-size: 0.84rem;
  font-weight: 700;
}

.filter-pill--active {
  background: linear-gradient(180deg, var(--coral-bright), var(--coral));
  color: #fff;
  border-color: transparent;
  box-shadow: 0 6px 14px rgba(40, 123, 232, 0.28);
}

.filter-pill--magic.filter-pill--active {
  background: linear-gradient(180deg, var(--purple-bright), var(--purple));
  color: #fff;
  box-shadow: 0 6px 14px rgba(125, 92, 230, 0.28);
}

.search-row {
  display: flex;
  gap: 8px;
}

.search-input {
  flex: 1;
  padding: 10px 15px;
  border-radius: 16px;
  border: 1.5px solid #d5e6f7;
  background: #ffffff;
  box-shadow: 0 4px 12px rgba(45, 118, 196, 0.06);
  font-size: 0.92rem;
}

.batch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 9px 14px;
  border-radius: 16px;
  background: var(--teal-light);
  font-size: 0.84rem;
  font-weight: 700;
}

.batch-btns {
  display: flex;
  gap: 8px;
}

.mini-action {
  padding: 5px 11px;
  border-radius: 999px;
  background: #ffffff;
  border: 1.5px solid #c9e5db;
  font-size: 0.78rem;
  font-weight: 700;
}

.pairs-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.pair-card {
  padding: 14px 12px;
  border-radius: 24px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  transition: transform 0.15s ease;
}

.pair-card--zap {
  box-shadow:
    0 12px 26px rgba(125, 92, 230, 0.22),
    0 0 0 2px #b8a4f2;
  transform: scale(1.02);
}

.pair-top {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.pair-pic-btn {
  padding: 0;
}

.pair-zap-btn {
  padding: 5px 8px;
  border-radius: 999px;
  background: var(--purple-light);
  border: 1.5px solid #d5c8f8;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--purple-lip);
}

.pair-words {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-family: 'Fredoka', sans-serif;
  font-size: 1.42rem;
  font-weight: 700;
}

.pair-word-btn {
  padding: 2px 4px;
}

.pair-arrow {
  color: var(--muted);
  font-size: 1rem;
}

.pair-spark {
  color: var(--gold);
  font-size: 0.85rem;
  margin-left: 1px;
}

.pair-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  border-top: 1px dashed #dfecf8;
  padding-top: 6px;
}

.pair-zh {
  font-size: 0.74rem;
  color: var(--muted);
  font-weight: 600;
}

.ch-cons {
  color: var(--ink);
}

.ch-short {
  color: var(--ink);
  border-bottom: 2.5px solid #ffd046;
  padding-bottom: 1px;
}

.ch-long {
  color: var(--ink);
  border-bottom: 2.5px solid rgba(125, 92, 230, 0.55);
  padding-bottom: 1px;
}

.ch-silent {
  color: #8c9eb4;
}

.words-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.word-card {
  padding: 12px 8px 10px;
  border-radius: 22px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.word-card__main {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  width: 100%;
}

.word-card__spelling {
  font-family: 'Fredoka', sans-serif;
  font-size: 1.24rem;
  font-weight: 700;
}

.word-card__ipa {
  font-size: 0.72rem;
  color: var(--muted);
}

.word-card__zh {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--ink);
}

.word-card__bar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  width: 100%;
  border-top: 1px dashed #dfecf8;
  padding-top: 6px;
}

.stage-mini {
  font-size: 0.68rem;
  font-weight: 700;
  color: var(--muted);
  margin-right: auto;
}

.tier-mini {
  padding: 1px 6px;
  border-radius: 99px;
  background: #edf5fd;
  color: #5b789a;
  font-size: 0.62rem;
  font-weight: 700;
}

.card-tools {
  display: flex;
  gap: 4px;
}

.tool-dot {
  width: 34px;
  height: 34px;
  border-radius: 11px;
  background: #f2f8ff;
  border: 1.5px solid #dcebfa;
  font-size: 0.88rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.tool-dot--on {
  background: var(--coral-light);
  border-color: #9ec5f8;
}

.tool-dot--done {
  background: var(--gold-light);
  border-color: var(--gold);
}

.grad-star {
  font-size: 0.85rem;
}

.empty-msg {
  text-align: center;
  color: var(--muted);
  padding: 20px;
}

@media (max-width: 540px) {
  .pairs-grid {
    grid-template-columns: 1fr;
  }
  .words-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
