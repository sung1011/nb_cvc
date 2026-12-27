<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import {
  classifyRecorderError,
  getRecorderSupportInfo,
  type RecorderSupportInfo,
} from '../logic/audioRecorder'
import { playTileTap } from '../logic/soundEffects'

const props = defineProps<{
  wordKey: string
}>()

const emit = defineEmits<{
  startRecord: []
}>()

type EchoState = 'idle' | 'recording' | 'ready' | 'playing'

const support = ref<RecorderSupportInfo>({
  canRecord: false,
  preferredMimeType: '',
  isAppleWebKit: false,
  isStandalonePwa: false,
})
const state = ref<EchoState>('idle')
const errorMsg = ref('')
const audioEl = ref<HTMLAudioElement | null>(null)

let recorder: MediaRecorder | null = null
let stream: MediaStream | null = null
let chunks: Blob[] = []
let blobUrl = ''
let maxTimer = 0
let negotiatedMime = ''

function stopTracks() {
  if (stream) {
    for (const track of stream.getTracks()) {
      try {
        track.stop()
      } catch {
        /* ignore */
      }
    }
    stream = null
  }
}

function cleanupAudio() {
  if (maxTimer) {
    window.clearTimeout(maxTimer)
    maxTimer = 0
  }
  if (audioEl.value) {
    try {
      audioEl.value.pause()
      audioEl.value.currentTime = 0
    } catch {
      /* ignore */
    }
  }
  if (recorder && recorder.state !== 'inactive') {
    try {
      recorder.ondataavailable = null
      recorder.onstop = null
      recorder.onerror = null
      recorder.stop()
    } catch {
      /* ignore */
    }
  }
  recorder = null
  stopTracks()
}

function revokeBlob() {
  if (audioEl.value) {
    audioEl.value.removeAttribute('src')
    try {
      audioEl.value.load()
    } catch {
      /* ignore */
    }
  }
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

  if (typeof window !== 'undefined' && window.isSecureContext === false) {
    errorMsg.value = classifyRecorderError(null, { isSecureContext: false })
    return
  }

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
      },
    })
    chunks = []
    negotiatedMime = support.value.preferredMimeType
    if (negotiatedMime) {
      try {
        recorder = new MediaRecorder(stream, { mimeType: negotiatedMime })
      } catch {
        negotiatedMime = ''
        recorder = new MediaRecorder(stream)
      }
    } else {
      recorder = new MediaRecorder(stream)
    }

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data)
    }

    recorder.onerror = () => {
      stopTracks()
      errorMsg.value = '录音中断了，点一下重新录吧'
      state.value = 'idle'
    }

    recorder.onstop = () => {
      stopTracks()
      if (chunks.length > 0) {
        const finalMime =
          recorder?.mimeType ||
          negotiatedMime ||
          (support.value.isAppleWebKit ? 'audio/mp4' : 'audio/webm')
        const blob = new Blob(chunks, { type: finalMime })
        blobUrl = URL.createObjectURL(blob)
        state.value = 'ready'
        playBack()
      } else {
        state.value = 'idle'
      }
    }

    // Small timeslice ensures iOS Safari flushes audio frames reliably even on brief utterances
    try {
      recorder.start(250)
    } catch {
      recorder.start()
    }
    state.value = 'recording'
    playTileTap(2)
    maxTimer = window.setTimeout(() => stopRecording(), 4500)
  } catch (err) {
    stopTracks()
    errorMsg.value = classifyRecorderError(err, {
      isSecureContext: typeof window !== 'undefined' ? window.isSecureContext : true,
      isStandaloneIos: support.value.isAppleWebKit && support.value.isStandalonePwa,
    })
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
      stopTracks()
      state.value = 'idle'
    }
  }
}

function playBack() {
  if (!blobUrl) return
  const el = audioEl.value
  if (!el) return
  try {
    el.pause()
    if (el.src !== blobUrl) {
      el.src = blobUrl
      el.load()
    } else {
      el.currentTime = 0
    }
    state.value = 'playing'
    const p = el.play()
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        state.value = 'ready'
      })
    }
  } catch {
    state.value = 'ready'
  }
}

function onPlaybackEnded() {
  if (state.value === 'playing') state.value = 'ready'
}

watch(() => props.wordKey, resetAll)

onMounted(() => {
  support.value = getRecorderSupportInfo()
})

onUnmounted(resetAll)
</script>

<template>
  <div v-if="support.canRecord" class="echo-wrap">
    <audio
      ref="audioEl"
      class="echo-audio"
      playsinline
      preload="auto"
      @ended="onPlaybackEnded"
      @error="onPlaybackEnded"
    />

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
    <p v-if="errorMsg" class="echo-err" role="alert">{{ errorMsg }}</p>
  </div>
</template>

<style scoped>
.echo-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.echo-audio {
  display: none;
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
  text-align: center;
  max-width: 300px;
}
</style>
