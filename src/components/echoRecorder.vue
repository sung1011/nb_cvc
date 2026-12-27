<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { playTileTap } from '../logic/soundEffects'

const props = defineProps<{
  wordKey: string
}>()

const emit = defineEmits<{
  startRecord: []
}>()

type EchoState = 'idle' | 'recording' | 'ready' | 'playing'

const supported = ref(false)
const state = ref<EchoState>('idle')
const errorMsg = ref('')

let recorder: MediaRecorder | null = null
let stream: MediaStream | null = null
let chunks: Blob[] = []
let blobUrl = ''
let playback: HTMLAudioElement | null = null
let maxTimer = 0

function cleanupAudio() {
  if (maxTimer) {
    window.clearTimeout(maxTimer)
    maxTimer = 0
  }
  if (playback) {
    playback.pause()
    playback.onended = null
    playback.onerror = null
    playback = null
  }
  if (recorder && recorder.state !== 'inactive') {
    try {
      recorder.stop()
    } catch {
      /* ignore */
    }
  }
  recorder = null
  if (stream) {
    for (const track of stream.getTracks()) track.stop()
    stream = null
  }
}

function revokeBlob() {
  if (blobUrl) {
    URL.revokeObjectURL(blobUrl)
    blobUrl = ''
  }
}

function resetAll() {
  cleanupAudio()
  revokeBlob()
  state.value = 'idle'
  errorMsg.value = ''
}

async function startRecording() {
  errorMsg.value = ''
  emit('startRecord')
  cleanupAudio()
  revokeBlob()
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    chunks = []
    recorder = new MediaRecorder(stream)
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data)
    }
    recorder.onstop = () => {
      if (stream) {
        for (const track of stream.getTracks()) track.stop()
        stream = null
      }
      if (chunks.length > 0) {
        const blob = new Blob(chunks, { type: recorder?.mimeType || 'audio/webm' })
        blobUrl = URL.createObjectURL(blob)
        state.value = 'ready'
        playBack()
      } else {
        state.value = 'idle'
      }
    }
    recorder.start()
    state.value = 'recording'
    playTileTap(2)
    maxTimer = window.setTimeout(() => stopRecording(), 4500)
  } catch {
    errorMsg.value = '没打开麦克风权限，可以直接翻牌跟读哦'
    state.value = 'idle'
  }
}

function stopRecording() {
  if (maxTimer) {
    window.clearTimeout(maxTimer)
    maxTimer = 0
  }
  if (recorder && recorder.state === 'recording') {
    try {
      recorder.stop()
    } catch {
      state.value = 'idle'
    }
  }
}

function playBack() {
  if (!blobUrl) return
  if (playback) {
    playback.pause()
    playback = null
  }
  playback = new Audio(blobUrl)
  state.value = 'playing'
  playback.onended = () => {
    state.value = 'ready'
  }
  playback.onerror = () => {
    state.value = 'ready'
  }
  playback.play().catch(() => {
    state.value = 'ready'
  })
}

watch(() => props.wordKey, resetAll)

onMounted(() => {
  supported.value =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
})

onUnmounted(resetAll)
</script>

<template>
  <div v-if="supported" class="echo-wrap">
    <button
      v-if="state === 'idle'"
      type="button"
      class="pill-btn pill-btn--cream pill-btn--sm"
      @click="startRecording"
    >
      🎙️ 录下我的声音
    </button>
    <button
      v-else-if="state === 'recording'"
      type="button"
      class="pill-btn pill-btn--coral pill-btn--sm echo-rec"
      @click="stopRecording"
    >
      ⏹️ 正在录…点此停止
    </button>
    <div v-else class="echo-ready">
      <button
        type="button"
        class="pill-btn pill-btn--gold pill-btn--sm"
        @click="playBack"
      >
        {{ state === 'playing' ? '🔊 播放中…' : '👂 听听我的声音' }}
      </button>
      <button
        type="button"
        class="pill-btn pill-btn--cream pill-btn--sm"
        @click="startRecording"
      >
        🔄 重录
      </button>
    </div>
    <p v-if="errorMsg" class="echo-err">{{ errorMsg }}</p>
  </div>
</template>

<style scoped>
.echo-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.echo-ready {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: center;
}

.echo-rec {
  animation: magicPulse 1s ease-in-out infinite;
}

.echo-err {
  margin: 0;
  font-size: 0.78rem;
  color: var(--coral-lip);
}
</style>
