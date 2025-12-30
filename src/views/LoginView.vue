<script setup>
import { ref } from 'vue'

const username = ref('')
const password = ref('')
const errorMsg = ref('')

const handleLogin = async () => {
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username.value, password: password.value })
    })

    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Login failed')

    localStorage.setItem('token', data.token)
    localStorage.setItem('username', data.username)
    localStorage.setItem('role', data.role)

    // Force reload to update nav state or use store
    window.location.href = '/'
  } catch (e) {
    errorMsg.value = e.message
  }
}
</script>

<template>
  <div class="card" style="max-width: 400px; margin: 50px auto;">
    <h2>Login</h2>
    <form @submit.prevent="handleLogin">
      <label>Username</label>
      <input v-model="username" type="text" required>

      <label>Password</label>
      <input v-model="password" type="password" required>

      <div v-if="errorMsg" style="color: red; margin-bottom: 10px;">{{ errorMsg }}</div>

      <button type="submit" style="width: 100%;">Login</button>
    </form>
  </div>
</template>