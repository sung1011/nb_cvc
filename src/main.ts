import { createApp } from 'vue'
import App from './app.vue'
import './style.css'

createApp(App).mount('#app')

if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  import.meta.env.PROD &&
  window.location.protocol === 'https:'
) {
  window.addEventListener('load', () => {
    const base = import.meta.env.BASE_URL || '/nb_cvc/'
    const swUrl = `${base.endsWith('/') ? base : `${base}/`}sw.js`
    navigator.serviceWorker.register(swUrl, { scope: base }).catch(() => {
      /* ignore offline/unsupported registration errors */
    })
  })
}
