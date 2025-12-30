<script setup>
import { RouterLink, RouterView } from 'vue-router'
import { ref, onMounted } from 'vue'
import { api, token, ownerShownName } from './utils/api'

const isLoggedIn = ref(false)
const username = ref('')
onMounted(() => {
  document.title = `Is ${ownerShownName} alive?`
  isLoggedIn.value = !!localStorage.getItem('token')
  username.value = localStorage.getItem('username')
})

function logout() {
  if (!confirm('Are you sure to LOGOUT?')) return
  api(`/api/user/sessions/${token}`, 'DELETE')
  localStorage.removeItem('token')
  localStorage.removeItem('role')
  localStorage.removeItem('username')
  isLoggedIn.value = false
  // Force reload to update nav state or use store
  window.location.href = '/'
}

</script>

<template>
  <header>
    <div class="wrapper">
      <nav>
        <RouterLink to="/">Home</RouterLink>
        <RouterLink v-if="!isLoggedIn" to="/login">Login</RouterLink>
        <RouterLink v-if="isLoggedIn" to="/dashboard">Dashboard</RouterLink>
        <a v-if="isLoggedIn" href="#" @click.prevent="logout">Logged in as {{ username }}</a>
      </nav>
    </div>
  </header>

  <RouterView />
</template>

<style>
body {
  margin: 0;
  padding: 5px;
}

.allow-wrap {
  overflow-wrap: anywhere;
}

.wrapper {
  margin: 0 auto;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

nav a {
  margin-left: 15px;
  text-decoration: none;
  color: var(--color-text-highlight);
  font-weight: bold;
}

nav a.router-link-active {
  color: var(--color-text-highlight-2);
}

button {
  cursor: pointer;
  padding: 8px 12px;
  background: var(--color-background-highlight);
  color: white;
  border: none;
  border-radius: 4px;
  transition: .2s;
}

button:hover {
  opacity: 0.8;
}

button:disabled {
  background: var(--color-background-disabled);
}

button:disabled:hover {
  opacity: 1.0;
  cursor: not-allowed;
}

button.danger {
  background: var(--color-background-danger);
}

input,
textarea {
  width: 100%;
  padding: 8px;
  margin: 5px 0 15px;
  border: 1px solid var(--color-border);
  background: var(--color-background);
  color: var(--color-text);
  border-radius: 4px;
  box-sizing: border-box;
}

.card {
  background: var(--color-background-soft);
  padding: 20px;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  margin-bottom: 20px;
}
</style>
