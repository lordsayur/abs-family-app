<script setup lang="ts">
const route = useRoute()
const email = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)

const submit = async () => {
  busy.value = true
  error.value = ''
  const { error: e } = await useSupabase().auth.signInWithPassword({ email: email.value, password: password.value })
  busy.value = false
  if (e) { error.value = e.message; return }
  const to = String(route.query.redirect ?? '')
  await navigateTo(to.startsWith('/') && !to.startsWith('//') ? to : '/family-tree') // same-site paths only
}
</script>

<template>
  <h2 class="title">Sign in</h2>
  <form @submit.prevent="submit">
    <fieldset class="row">
      <label>Email<input v-model="email" type="email" required autocomplete="username"></label>
      <label>Password<input v-model="password" type="password" required autocomplete="current-password"></label>
    </fieldset>
    <p v-if="error" class="hint err">{{ error }}</p>
    <button class="btn primary" :disabled="busy">Sign in</button>
  </form>
</template>
