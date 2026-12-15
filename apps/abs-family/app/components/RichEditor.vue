<script setup lang="ts">
// Minimal WYSIWYG on contenteditable + execCommand (deprecated but works in every browser incl. iOS Safari); output is always sanitised.
const props = defineProps<{ modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [string] }>()
const el = ref<HTMLElement>()
const file = ref<HTMLInputElement>()
const busy = ref(false)
const problem = ref('')
let range: Range | null = null // the cursor, remembered across the file picker

onMounted(() => { el.value!.innerHTML = sanitizeHtml(props.modelValue) })
const sync = () => emit('update:modelValue', sanitizeHtml(el.value!.innerHTML))
const keep = () => { const s = getSelection(); if (s?.rangeCount && el.value!.contains(s.anchorNode)) range = s.getRangeAt(0).cloneRange() }
const focus = () => {
  el.value!.focus()
  if (range) { const s = getSelection()!; s.removeAllRanges(); s.addRange(range) }
}
const cmd = (c: string, v?: string) => { focus(); document.execCommand(c, false, v); sync() }
const link = () => {
  keep()
  const u = prompt('Link address (https://…)')?.trim()
  if (u && /^https?:\/\//i.test(u)) cmd('createLink', u)
}
const pick = async (e: Event) => {
  const f = (e.target as HTMLInputElement).files?.[0]
  ;(e.target as HTMLInputElement).value = ''
  if (!f) return
  busy.value = true
  problem.value = ''
  try { cmd('insertImage', await uploadEventImage(f)) } catch (err) { problem.value = (err as Error).message } finally { busy.value = false }
}
</script>

<template>
  <div class="rte">
    <div class="rte-bar" role="toolbar" aria-label="Formatting" @mousedown.prevent>
      <button type="button" aria-label="Bold" @click="cmd('bold')"><b>B</b></button>
      <button type="button" aria-label="Italic" @click="cmd('italic')"><i>I</i></button>
      <button type="button" aria-label="Underline" @click="cmd('underline')"><u>U</u></button>
      <button type="button" aria-label="Heading" @click="cmd('formatBlock', 'H3')">H</button>
      <button type="button" aria-label="Bulleted list" @click="cmd('insertUnorderedList')">•≡</button>
      <button type="button" aria-label="Numbered list" @click="cmd('insertOrderedList')">1.</button>
      <button type="button" aria-label="Link" @click="link">🔗</button>
      <button type="button" aria-label="Add picture" :disabled="busy" @click="keep(); file!.click()">{{ busy ? '…' : '🖼' }}</button>
      <input ref="file" type="file" accept="image/*" hidden @change="pick">
    </div>
    <div ref="el" class="rte-body rich" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Details" @input="sync" @blur="keep" @keyup="keep" @mouseup="keep" />
    <p v-if="problem" class="hint err left" role="alert">{{ problem }}</p>
  </div>
</template>
