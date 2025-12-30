<script setup>
import { ref, onMounted, computed } from 'vue'
import { isOwner, doCheckIn, ownerShownName } from '@/utils/api'

const lastCheckIn = ref(null)
const now = ref(Date.now())
const levels = ref([])
const loading = ref(true)

const status = computed(() => {
  if (!lastCheckIn.value) return 'unknown'
  const hours = (now.value - lastCheckIn.value) / 36e5
  if (hours > 24 * 7 * 4) return 'dead' // 4 weeks
  if (hours > 24 * 3) return 'warning' // 3 days
  return 'alive'
})

function formatRelativeTime(pastDate, locale = navigator.language) {
  const msPerMinute = 60 * 1000;
  const msPerHour = msPerMinute * 60;
  const msPerDay = msPerHour * 24;
  const msPerMonth = msPerDay * 30;
  const msPerYear = msPerDay * 365;

  const elapsed = pastDate - new Date(); // ms

  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });

  if (Math.abs(elapsed) < msPerMinute) {
    return rtf.format(Math.round(elapsed / 1000), 'second');
  } else if (Math.abs(elapsed) < msPerHour) {
    return rtf.format(Math.round(elapsed / msPerMinute), 'minute');
  } else if (Math.abs(elapsed) < msPerDay) {
    return rtf.format(Math.round(elapsed / msPerHour), 'hour');
  } else if (Math.abs(elapsed) < msPerMonth) {
    return rtf.format(Math.round(elapsed / msPerDay), 'day');
  } else if (Math.abs(elapsed) < msPerYear) {
    return rtf.format(Math.round(elapsed / msPerMonth), 'month');
  } else {
    return rtf.format(Math.round(elapsed / msPerYear), 'year');
  }
}

const formatDate = (ts) => ts ? new Date(ts).toLocaleString() : 'Unknown'

const fetchData = async () => {
  try {
    const statusRes = await fetch('/api/status').then(r => r.json())
    lastCheckIn.value = statusRes.lastCheckIn
    now.value = statusRes.now

    // Pass token if logged in to see protected levels
    const headers = {}
    const token = localStorage.getItem('token')
    if (token) headers['Authorization'] = `Bearer ${token}`

    const levelsRes = await fetch('/api/levels', { headers }).then(r => r.json())
    levels.value = levelsRes
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
}

onMounted(fetchData)

async function checkIn() {
  await doCheckIn()
  fetchData()
}
</script>

<template>
  <main>
    <div class="card" style="text-align: center; padding: 40px;">
      <h2>Is {{ ownerShownName }} alive?</h2>
      <div v-if="loading">Loading...</div>
      <div v-else>
        <p>Last Check-in:</p>
        <h1 style="font-size: 2.5em; margin-top: 20px;">{{ formatDate(lastCheckIn) }}</h1>
        <h2 style="margin-bottom: 20px;">({{ formatRelativeTime(lastCheckIn) }})</h2>
        <div v-if="status === 'warning'" class="alert warning">Warning: {{ ownerShownName }} has not checked in for over
          3 days ;w;
          try
          contact?
        </div>
        <div v-if="status === 'dead'" class="alert dead">
          {{ ownerShownName }} has not checked in for over 4 weeks and is probably dead TwT</div>
        <div v-if="status === 'alive'" style="color: var(--color-text-highlight); font-weight: bold;"> {{ ownerShownName
          }} is
          probably alive :D</div>
      </div>
    </div>

    <div v-if="isOwner" class="card" align="center">
      <button @click="checkIn" style="font-size: 1.2em; padding: 15px;">Check in!</button>
    </div>

    <div v-if="levels.length" class="card">
      <h3>Information & Messages</h3>
      <div v-for="level in levels" :key="level.id"
        style="border-bottom: 1px solid var(--color-border); padding: 15px 0;">
        <details v-if="!level.unlocked">
          <summary style="color: var(--color-text-highlight-2)">(Locked content)</summary>
          <div class="allow-wrap" v-html="level.content"></div>
        </details>
        <div v-else class="allow-wrap" v-html="level.content"></div>
        <small style="color: var(--color-text-2);"><span v-if="level.targetUserCount > 0">Unlocked to {{
          level.targetUserCount }} user(s)</span><span v-else>Published</span>
          <span v-if="level.timeout"> after {{ level.timeout }} hours of inactivity</span></small>
      </div>
    </div>
  </main>
</template>

<style scoped>
main {
  max-width: 1000px;
  width: 100%;
}

.alert {
  padding: 10px;
  border-radius: 4px;
  margin-bottom: 10px;
  font-size: medium;
}

.warning {
  background: #ffe598;
  color: #856404;
}

.dead {
  background: var(--color-background-disabled);
  color: white;
}
</style>