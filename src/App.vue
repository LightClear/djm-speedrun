<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  ArrowLeft, ArrowRight, BookOpen, ChevronDown, ChevronRight, CodeXml, ListFilter,
  Moon, Search, SearchX, Shuffle, Sun, X,
} from 'lucide-vue-next';
import CopyButton from './components/CopyButton.vue';
import MatchText from './components/MatchText.vue';
import CodeExample from './components/CodeExample.vue';
import { defenseBank } from './services/defenseBank';
import { prefersDark, setDark } from './services/platform';
import { searchQuestions } from './services/search';
import type { CourseId, DefenseQuestion } from './types/contract';

const courses = { all: '全部', mvvm: 'MVVM', javaweb: 'JavaWeb', docker: 'Docker' } as const;
const kinds = { all: '全部题型', A: '机制题', B: '场景题' } as const;
const sources = { question: '题目', brief: '精简版', full: '完整版', example: '示例' };
const bank = Object.values(defenseBank).flat();
const page = location.href.split('#')[0];
const dark = ref(prefersDark());
watch(dark, setDark, { immediate: true });
const course = ref<CourseId | 'all'>('all');
const kind = ref<keyof typeof kinds>('all');
const search = ref('');
const query = computed(() => search.value.trim());
const filtered = computed(() => bank.filter(q =>
  (course.value === 'all' || q.courseId === course.value) &&
  (kind.value === 'all' || q.kind === kind.value)));
const hits = computed(() => searchQuestions(filtered.value, query.value));
const titleCount = computed(() => hits.value.filter(hit => hit.source === 'question').length);
const selected = ref('');
const index = computed(() => Math.max(0, hits.value.findIndex(h => h.question.id === selected.value)));
const active = computed(() => hits.value[index.value]);
const question = computed(() => active.value?.question);
const preferredFull = ref(false);
const full = ref(false);
const input = ref<HTMLInputElement>();
const list = ref<HTMLElement>();
const reader = ref<HTMLElement>();
const mobile = window.matchMedia('(max-width: 760px)');

function clearFilters() {
  search.value = '';
  course.value = 'all';
  kind.value = 'all';
}

function select(q: DefenseQuestion) {
  if (!selected.value && mobile.matches) {
    history.pushState({ fromList: true }, '', '#' + q.id);
  } else {
    history.replaceState(history.state, '', '#' + q.id);
  }
  selected.value = q.id;
  if (mobile.matches) input.value?.blur();
}

function readHash() {
  const id = location.hash.slice(1);
  const q = bank.find(item => item.id === id);
  if (q && !hits.value.some(h => h.question.id === id)) clearFilters();
  selected.value = q?.id ?? '';
}

function backToList() {
  if (history.state?.fromList) history.back();
  else {
    history.replaceState(null, '', page);
    selected.value = '';
  }
}

function move(step: number) {
  const hit = hits.value[index.value + step];
  if (hit) select(hit.question);
}

function randomQuestion() {
  const length = hits.value.length;
  if (!length) return;
  const excludeCurrent = length > 1 && (!mobile.matches || selected.value);
  const choice = excludeCurrent ? (index.value + 1 + Math.floor(Math.random() * (length - 1))) % length
    : Math.floor(Math.random() * length);
  select(hits.value[choice].question);
}

function changeVersion(toFull: boolean) {
  full.value = preferredFull.value = toFull;
}

function onKey(event: KeyboardEvent) {
  if (event.isComposing || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.target === input.value) {
    if (event.key === 'Escape') search.value = '';
    return;
  }
  if (event.target instanceof HTMLSelectElement) return;
  if (event.key === '/' && (!mobile.matches || !selected.value)) {
    event.preventDefault();
    input.value?.focus();
  }
  if (mobile.matches && !selected.value) return;
  if (event.key === 'ArrowLeft') move(-1);
  if (event.key === 'ArrowRight') move(1);
  if (event.key === 'Escape' && mobile.matches) backToList();
}

watch([search, course, kind], () => {
  if (location.hash) history.replaceState(null, '', page);
  selected.value = '';
  list.value?.scrollTo(0, 0);
}, { flush: 'sync' });

watch([active, selected], async () => {
  const source = active.value?.source;
  full.value = source === 'full' || (source !== 'brief' && preferredFull.value);
  document.title = selected.value && question.value
    ? courses[question.value.courseId] + ' ' + question.value.code + ' · ' + question.value.prompt
    : '答辩题库 · DJM SpeedRun';
  await nextTick();
  reader.value?.scrollTo(0, 0);
  if (selected.value && !mobile.matches) {
    list.value?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
  }
}, { immediate: true });

readHash();
onMounted(() => {
  window.addEventListener('keydown', onKey);
  window.addEventListener('hashchange', readHash);
});
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey);
  window.removeEventListener('hashchange', readHash);
});
</script>

<template>
  <header class="top">
    <div class="bar">
      <div class="brand"><img src="/mark.svg" alt="">DJM SpeedRun</div>
      <h1>答辩题库</h1>
      <div class="tools">
        <button class="shuffle" :disabled="!hits.length" title="从当前列表随机抽取一道题" @click="randomQuestion">
          <Shuffle :size="16" />随机一题
        </button>
        <button class="theme" :title="dark ? '切换浅色模式' : '切换深色模式'" @click="dark = !dark">
          <Sun v-if="dark" :size="19" /><Moon v-else :size="19" />
        </button>
      </div>
    </div>
  </header>

  <main :class="{ reading: selected }">
    <aside aria-label="题目目录">
      <div class="search-box">
        <Search :size="18" />
        <input ref="input" v-model="search" type="search" aria-label="搜索题目、答案或代码" autocomplete="off"
          enterkeyhint="search" placeholder="搜索题目、答案或代码" @keydown.enter="input?.blur()">
        <button v-if="search" title="清空搜索" @click="search = ''; input?.focus()"><X :size="16" /></button>
        <kbd v-else>/</kbd>
      </div>
      <nav aria-label="课程" class="courses">
        <button v-for="(name, key) of courses" :key="key" :aria-pressed="course === key" @click="course = key">
          <i v-if="key !== 'all'" class="dot" :class="key" />{{ name }}
        </button>
      </nav>
      <div class="filters">
        <span role="status">
          <template v-if="query">题目 {{ titleCount }} · 内容 {{ hits.length - titleCount }}</template>
          <template v-else>共 {{ hits.length }} 题</template>
        </span>
        <label :class="{ applied: kind !== 'all' }">
          <ListFilter :size="15" />{{ kinds[kind] }}<ChevronDown :size="13" />
          <select v-model="kind" aria-label="题型">
            <option v-for="(name, key) in kinds" :key="key" :value="key">{{ name }}</option>
          </select>
        </label>
      </div>
      <div ref="list" class="list">
        <div v-if="!hits.length" class="empty">
          <SearchX :size="30" />
          <strong>没有找到相关题目</strong>
          <span>试试更短的关键词或切换课程</span>
          <button @click="clearFilters">清空搜索与筛选</button>
        </div>
        <button v-for="hit of hits" :key="hit.question.id" class="row"
          :aria-current="question?.id === hit.question.id" @click="select(hit.question)">
          <span class="row-meta">
            <i class="dot" :class="hit.question.courseId" />{{ courses[hit.question.courseId] }}
            <b><MatchText :text="hit.question.code" :query="query" /></b>
            <span v-if="query" class="source">{{ hit.source === 'question' ? '题目' : '内容 · ' + sources[hit.source] }}</span>
          </span>
          <span class="row-title"><MatchText :text="hit.question.prompt" :query="query" /></span>
          <span v-if="hit.excerpt" class="excerpt"><MatchText :text="hit.excerpt" :query="query" /></span>
          <ChevronRight v-if="question?.id === hit.question.id" class="pointer" :size="17" />
        </button>
      </div>
    </aside>

    <article v-if="question" aria-label="答辩参考答案">
      <button class="back" @click="backToList"><ArrowLeft :size="17" />返回题目列表</button>
      <div ref="reader" class="reader">
        <div class="metadata">
          <i class="dot" :class="question.courseId" />{{ courses[question.courseId] }}
          <span class="slash">/</span><b>{{ question.code }}</b>
          <span class="kind">{{ kinds[question.kind] }}</span>
          <CopyButton :key="question.id" :value="page + '#' + question.id" link />
        </div>
        <h2><MatchText :text="question.prompt" :query="query" /></h2>
        <section>
          <div class="section-heading">
            <h3><BookOpen :size="19" />参考答案</h3>
            <div class="versions">
              <button :aria-pressed="!full" @click="changeVersion(false)">精简版</button>
              <button :aria-pressed="full" @click="changeVersion(true)">完整版</button>
            </div>
          </div>
          <ol>
            <li v-for="(point, n) of full ? question.points : question.briefPoints" :key="n">
              <span><MatchText :text="point" :query="query" /></span>
            </li>
          </ol>
        </section>
        <section v-if="question.example">
          <h3><CodeXml :size="20" />{{ question.example.language === 'text' ? '示例' : '代码示例' }}</h3>
          <CodeExample :key="question.id" :example="question.example" :query="query" />
        </section>
      </div>
      <footer>
        <button :disabled="!index" @click="move(-1)"><ArrowLeft :size="16" />上一题</button>
        <span>{{ index + 1 }} <span class="slash">/</span> {{ hits.length }}</span>
        <button :disabled="index === hits.length - 1" @click="move(1)">下一题<ArrowRight :size="16" /></button>
      </footer>
    </article>
    <article v-else class="empty">
      <SearchX :size="38" />
      <strong>没有匹配的题目或答案</strong>
      <span>可以用空格分隔多个关键词，例如「容器 虚拟机」</span>
    </article>
  </main>
</template>
