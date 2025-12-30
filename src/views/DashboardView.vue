<script setup>
import { ref, onMounted } from 'vue'
import { isOwner, api, doCheckIn } from '@/utils/api'

const oldPassword = ref('');
const newPassword = ref('')
const mySessions = ref([])

// Owner State
const allUsers = ref([])
const newUser = ref({ username: '', password: '', role: 'f' })
const levels = ref([]) // For editing levels

// --- Actions ---

const changePassword = async () => {
  try {
    await api('/api/user/password', 'POST', { oldPassword: oldPassword.value, newPassword: newPassword.value })
    alert('Password changed')
    oldPassword.value = ''
    newPassword.value = ''
  } catch (e) {
    alert('Invalid credentials!');
    oldPassword.value = ''
  }
}

// Session Management
const fetchSessions = async () => {
  mySessions.value = await api('/api/user/sessions')
}

const revokeSession = async (targetToken) => {
  if (!confirm('Revoke this session?')) return
  await api(`/api/user/sessions/${targetToken}`, 'DELETE')
  fetchSessions()
}

// User Management (Owner)
const fetchUsers = async () => {
  if (!isOwner) return
  allUsers.value = await api('/api/owner/users')
}

const createUser = async () => {
  await api('/api/owner/users', 'POST', newUser.value)
  newUser.value = { username: '', password: '', role: 'f' }
  fetchUsers()
  alert('User created')
}

const resetUserPass = async (u) => {
  const pass = prompt(`Enter new password for ${u}:`)
  if (!pass) return
  await api(`/api/owner/users/${u}/password`, 'PATCH', { newPassword: pass })
  alert('Password reset')
}

const kickUser = async (u) => {
  if (!confirm(`Log out ${u} from all devices?`)) return
  await api(`/api/owner/users/${u}/logout`, 'POST')
  alert('User logged out')
}

const deleteUser = async (u) => {
  if (!confirm(`Delete user ${u}? This cannot be undone.`)) return
  await api(`/api/owner/users/${u}`, 'DELETE')
  fetchUsers()
}

// Levels (Owner) - Simplified for brevity
const fetchLevels = async () => { levels.value = await api('/api/levels') }
const saveLevels = async () => {
  await api('/api/owner/levels', 'POST', levels.value)
  alert('Saved')
}
const addLevel = () => levels.value.push({ id: Date.now(), timeout: 48, targetUsers: ['public'], content: '' })
const removeLevel = (idx) => levels.value.splice(idx, 1)
const handleLevelUserChange = (level, isTogglingPublic) => {
  if (isTogglingPublic && level.targetUsers.includes('public')) {
    level.targetUsers = ['public']
  } else { // remove public if user selected
    const i = level.targetUsers.indexOf('public')
    if (i > -1) {
      level.targetUsers.splice(i, 1)
    }
  }
}
function moveElement(a, from, to) {
  const e = a[from]
  const newa = a.filter((_, i) => i !== from)
  if (to > from) {
    return [...newa.slice(0, to - 1), e, ...newa.slice(to - 1)]
  } else {
    return [...newa.slice(0, to), e, ...newa.slice(to)]
  }
}
const moveUp = (i) => {
  if (i <= 0) return
  levels.value = moveElement(levels.value, i, i - 1)
}
const moveDown = (i) => {
  if (i >= levels.value.length - 1) return
  levels.value = moveElement(levels.value, i, i + 1)
}

onMounted(() => {
  fetchSessions()
  if (isOwner) {
    fetchUsers()
    fetchLevels()
  }
})
</script>

<template>
  <div class="dashboard">
    <h1>Dashboard</h1>

    <div v-if="isOwner" class="card">
      <h3>Are you alive?</h3>
      <button @click="doCheckIn" style="font-size: 1.2em; padding: 15px;">Check in!</button>
    </div>

    <div class="card">
      <h3>Account Security</h3>

      <h4>Change Password</h4>
      <form @submit.prevent="changePassword" style="margin-bottom: 30px;">
        <input v-model="oldPassword" type="password" placeholder="Old Password" required>
        <input v-model="newPassword" type="password" placeholder="New Password" required>
        <button type="submit">Update Password</button>
      </form>

      <hr>

      <h4>Active Sessions</h4>
      <table style="width:100%; border-collapse: collapse;">
        <thead>
          <tr style="text-align: left; background: var(--color-background-mute);">
            <th style="padding:8px;">Device/IP</th>
            <th>Location</th>
            <th>Login Time</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in mySessions" :key="s.token" class="bottom-border"
            style="border-bottom: 1px solid var(--color-border);">
            <td style="padding:8px;">
              {{ s.device }} <br>
              <small>{{ s.ip }}</small>
            </td>
            <td>{{ s.location }}</td>
            <td>{{ new Date(s.loginAt).toLocaleString() }}</td>
            <td>
              <span v-if="s.isCurrent" style="color:green; font-weight:bold;">Current</span>
              <button v-else @click="revokeSession(s.token)" class="danger">Revoke</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="isOwner" class="card">
      <h3>User Management</h3>

      <h4>Create User</h4>
      <form @submit.prevent="createUser" style="display: flex; gap: 10px; margin-bottom: 10px;">
        <input v-model="newUser.username" placeholder="Username" required>
        <input v-model="newUser.password" placeholder="Password" required>
        <!-- <select v-model="newUser.role" style="padding: 8px;">
          <option value="f">Friend</option>
          <option value="owner">Owner</option>
        </select> -->
        <button type="submit" style="margin-bottom: 10px;">Create</button>
      </form>

      <hr>

      <h4>Existing Users</h4>
      <table style="width:100%; border-collapse: collapse;">
        <thead>
          <tr style="text-align: left; background: var(--color-background-mute);">
            <th style="padding:8px;">Username</th>
            <!-- <th>Role</th> -->
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="u in allUsers" :key="u.username" class="bottom-border">
            <td style="padding:8px;" class="allow-wrap">{{ u.username }}</td>
            <!-- <td>{{ u.role }}</td> -->
            <td>
              <button @click="resetUserPass(u.username)" class="danger" style="margin-right:5px;">Reset
                password</button>
              <button @click="kickUser(u.username)" class="danger" style="margin-right:5px;">Logout all
                sessions</button>
              <button @click="deleteUser(u.username)" class="danger">Delete user</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="isOwner" class="card">
      <h3>Inactivity Messages Configuration</h3>
      <div v-for="(l, idx) in levels" :key="l.id" class="full-border" style="padding: 15px; margin-bottom: 10px;">
        <label>Hours of Inactivity:</label>
        <input type="number" v-model.number="l.timeout">

        <label>Target Users:</label>
        <a v-if="l.targetUsers.length === 0">no one?</a>
        <div class="user-selector" style="margin: 10px 0;">
          <label class="button-checkbox">
            <input type="checkbox" value="public" v-model="l.targetUsers" @change="handleLevelUserChange(l, true)">
            <span>public</span>
          </label>
          <label v-for="u in allUsers" :key="u.username" class="button-checkbox"
            :class="{ 'is-active': l.targetUsers.includes(u.username) }">
            <input type="checkbox" :value="u.username" v-model="l.targetUsers"
              @change="handleLevelUserChange(l, false)">
            <span style="overflow-wrap: anywhere;">{{ u.username }}</span>
          </label>
        </div>

        <label>Content (HTML):</label>
        <textarea v-model="l.content"></textarea>

        <label>Preview</label>
        <div class="full-border allow-wrap" v-html="l.content" />

        <br>

        <button :disabled="idx <= 0" @click="moveUp(idx)" style="margin-right:5px;">↑</button>
        <button :disabled="idx >= levels.length - 1" @click="moveDown(idx)" style="margin-right:5px;">↓</button>
        <button @click="removeLevel(idx)" class="danger">Remove</button>
      </div>
      <button @click="addLevel">+ Add Level</button>
      <button @click="saveLevels" style="margin-left: 10px;">Save All Changes</button>
    </div>

  </div>
</template>

<style scoped>
.dashboard {
  max-width: 1000px;
  width: 100%;
}

.buttom-border {
  border-bottom: 1px solid var(--color-border);
}

.full-border {
  border: 1px solid var(--color-border);
}

.full-border:hover {
  border: 1px solid var(--color-border-hover);
}

.user-selector {
  display: flex;
  flex-wrap: wrap;
  gap: 15px 5px;
}

.user-selector label input {
  display: none;
}

.user-selector label span {
  color: var(--color-text);
  padding: 5px 20px;
  border: 1px solid var(--color-text);
  border-radius: 20px;
  cursor: pointer;
}

.user-selector label input:checked+span {
  color: #FFF;
  background: var(--color-background-highlight);
  border: 1px solid var(--color-background-highlight);
}
</style>