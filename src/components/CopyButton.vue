<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { Check, Copy, Link2 } from 'lucide-vue-next';

const props = defineProps<{ value: string; link?: boolean }>();
const feedback = ref('');
let timer: number;

async function copy() {
  try {
    await navigator.clipboard.writeText(props.value);
    feedback.value = '已复制';
  } catch {
    window.prompt('请手动复制', props.value);
    return;
  }
  clearTimeout(timer);
  timer = window.setTimeout(() => { feedback.value = ''; }, 1600);
}
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <button class="copy" :title="link ? '复制本题链接' : '复制示例'" @click="copy">
    <Check v-if="feedback" :size="16" />
    <Link2 v-else-if="link" :size="17" />
    <Copy v-else :size="15" />
    <span aria-live="polite">{{ feedback || (link ? '复制链接' : '复制') }}</span>
  </button>
</template>
