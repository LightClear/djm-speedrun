<script setup lang="ts">
import { computed } from 'vue';
import { colorize } from '../services/snippet';
import { highlightParts } from '../services/search';
import type { DefenseQuestion } from '../types/contract';
import CopyButton from './CopyButton.vue';

const props = defineProps<{ example: NonNullable<DefenseQuestion['example']>; query: string }>();
const tokens = computed(() => highlightParts(props.example.code, props.query)
  .flatMap(part => part.match ? [{ text: part.text, style: 'match' }] : colorize(part.text)));
</script>

<template>
  <div class="sample">
    <div class="code-bar">
      <span>{{ example.language }}</span>
      <CopyButton :value="example.code" />
    </div>
    <pre tabindex="0"><code><span v-for="(token, i) in tokens" :key="i" :class="token.style">{{ token.text }}</span></code></pre>
  </div>
</template>
