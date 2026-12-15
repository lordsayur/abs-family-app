<script setup lang="ts">
import type { FamilyMember } from '@abs-family/shared'
const props = defineProps<{ member: Pick<FamilyMember, 'gender' | 'imageUrl'> }>()
const base = useRuntimeConfig().app.baseURL
const fallback = computed(() => `${base}avatar-${props.member.gender ?? 'neutral'}.svg`)
const broken = ref(false) // a photo that fails to load (offline, removed) falls back to the default picture
watch(() => props.member.imageUrl, () => { broken.value = false })
</script>

<template>
  <img class="avatar" :src="(!broken && member.imageUrl) || fallback" alt="" loading="lazy" draggable="false" @error="broken = true">
</template>
