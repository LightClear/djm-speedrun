<script setup lang="ts">
import { highlightParts } from '../services/search';

defineProps<{ text: string; query: string }>();
</script>

<template>
  <template v-if="query">
    <template v-for="(part, index) in highlightParts(text, query)" :key="index">
      <mark v-if="part.match">{{ part.text }}</mark>
      <template v-else>{{ part.text }}</template>
    </template>
  </template>
  <template v-else>{{ text }}</template>
</template>
