# MVVM 答辩参考答案

每题 15 分。先用自己的话作答，再对照要点。项目示例取自 G04 智能排班助手课程版，代码和命令为答辩速记片段。

可对照 [Vue 响应式基础](https://vuejs.org/guide/essentials/reactivity-fundamentals.html)、[Vue Router 路由模式](https://router.vuejs.org/guide/essentials/history-mode.html)和 [Vite 环境变量](https://vite.dev/guide/env-and-mode)复习解构、刷新回退和构建配置。

## A01 MVVM 中的 Model、View、ViewModel 分别指什么？

### 精简版

1. Model 管业务数据和规则。
2. View 展示页面、接收操作。
3. ViewModel 用响应式状态和方法连接两端。
4. 筛选班次后更新列表，表格自动刷新。

### 完整版

1. Model 表示业务数据和规则，例如后端返回的排班记录与班次状态。
2. View 是用户看到并操作的页面，例如安排表格、筛选框、详情按钮。
3. ViewModel 用响应式状态、计算属性和方法把两者连起来，Vue 3 中可用组合式 API 实现。
4. 用户改筛选条件触发查询，结果写入 `rows.value`，Vue 根据绑定更新表格，无须逐行操作 DOM。

```vue
<script setup>
import { ref, computed } from 'vue'
const shifts = [{ name: '早班' }, { name: '晚班' }] // Model
const keyword = ref('')
const rows = computed(() =>                        // ViewModel
  shifts.filter(s => s.name.includes(keyword.value)))
</script>
<template>
  <!-- View：输入“早”后只显示早班 -->
  <input v-model="keyword">
  <p v-for="row in rows" :key="row.name">{{ row.name }}</p>
</template>
```

## A02 ref 与 reactive 有什么区别？

### 精简版

1. ref 能装任意值，脚本用 .value。
2. reactive 代理对象，直接改属性。
3. 页码用 ref，表单用 reactive。
4. 解构表单字段用 toRefs 保持响应性。

### 完整版

1. `ref` 能装基本值或对象，适合页码、加载状态和会整体替换的列表。
2. 脚本里通过 `page.value` 读写，模板中的顶层 ref 通常自动解包。
3. `reactive` 把对象或数组转成响应式代理，适合把多个表单字段放在一起，直接写 `form.name`。
4. 保留代理引用，用 `Object.assign(form, data)` 回填。解构基本类型字段要用 `toRefs(form)` 才能保持关联。

```js
import { ref, reactive, toRefs } from 'vue'
const page = ref(1)
const form = reactive({ name: '早班' })
const { name } = toRefs(form)
page.value++              // ref 在脚本中通过 .value 读写
form.name = '晚班'         // 代理对象直接改属性
console.log(name.value)   // 晚班，解构后仍关联原字段
```

## A03 computed 与 watch 有什么区别？各适合什么场景？

### 精简版

1. computed 算派生值，依赖不变就复用缓存。
2. 计算过程保持纯粹。
3. watch 监听变化，适合发请求等副作用。
4. 统计条数用计算属性，翻页查询用监听。

### 完整版

1. `computed` 根据响应式依赖派生值，按需计算并缓存，依赖没变就复用结果。
2. 计算函数应保持纯粹，例如用 `computed(() => rows.value.length)` 得到本页条数。
3. `watch` 监听指定来源的变化，回调可读取新旧值，默认等值变化再执行。
4. 翻页要请求接口，可用 `watch(page, loadPage, { immediate: true })`，首次也加载，连续切页时防止旧响应覆盖新结果。

```js
import { ref, computed, watch } from 'vue'
const page = ref(1)
const rows = ref([])
const count = computed(() => rows.value.length) // 派生值
watch(page, async p => {                       // 副作用
  const result = await loadPage(p)
  if (p === page.value) rows.value = result
}, { immediate: true })
```

## A04 v-if 与 v-show 有什么区别？

### 精简版

1. v-if 按条件挂载或卸载，初始为假不渲染。
2. v-show 切换 display，保留状态。
3. 少开详情用 v-if，常切筛选用 v-show。
4. 隐藏按钮不能代替后端鉴权。

### 完整版

1. `v-if` 根据条件创建或卸载子树，初始为假时不会挂载该分支。
2. `v-show` 始终渲染元素，通过 CSS 的 `display` 控制显示，组件内部状态保留。
3. 频繁开合的筛选区用 `v-show`，很少打开、初始化较重的详情面板可用 `v-if`。
4. `v-if` 可以搭配 `v-else`。两者都只能控制界面，接口仍要检查用户权限。

```vue
<script setup>
import { ref } from 'vue'
const open = ref(false)
</script>
<template>
  <button @click="open = !open">切换显示</button>
  <!-- 输入文字后关闭再打开，对比两个输入框 -->
  <input v-if="open" placeholder="重新创建，内容清空">
  <input v-show="open" placeholder="仅隐藏，内容保留">
</template>
```

## A05 v-for 中 key 的作用是什么？

### 精简版

1. key 唯一标识同级列表项。
2. Vue 据此复用、移动或删除节点。
3. 用下标会让排序后的输入状态错位。
4. 排班列表用稳定的 row.id。

### 完整版

1. `key` 给同一父节点下的列表项提供唯一标识，帮助 Vue 在更新时识别同一条记录。
2. 插入、删除或排序时，Vue 据此移动、复用或卸载对应节点和组件。
3. 用下标作 key 时，排序后同一位置可能换了记录，输入框内容或子组件状态就可能串行。
4. 正式安排列表可写 `<tr v-for="row in rows" :key="row.id">`，使用稳定的业务 ID。

```vue
<script setup>
import { ref } from 'vue'
const rows = ref([{ id: 7, name: '早班' }, { id: 9, name: '晚班' }])
</script>
<template>
  <button @click="rows.reverse()">倒序</button>
  <!-- 输入备注再倒序，备注仍跟着原班次 -->
  <label v-for="row in rows" :key="row.id">
    {{ row.name }} <input placeholder="备注">
  </label>
</template>
```

## A06 v-model 在表单元素上的原理是什么？

### 精简版

1. v-model 把状态绑定和事件回写合在一起。
2. 文本框用 value 与 input。
3. 勾选框用 checked 与 change。
4. 搜索词用 .trim，人数用 .number。

### 完整版

1. `v-model` 把状态到控件的绑定和控件到状态的事件处理合在一起，初值由响应式状态提供。
2. 普通文本框相当于绑定 `:value="name"`，再用 `@input="name = $event.target.value"` 回写。
3. 复选框和单选框主要用 checked 与 change，下拉框用 value 与 change。
4. 搜索词可用 `v-model.trim` 去首尾空白，人数可用 `.number` 尝试转数字，提交前仍要检查范围和空值。

```vue
<script setup>
import { ref } from 'vue'
const name = ref('早班')
</script>
<template>
  <!-- 两个输入框绑定同一状态，修改一个，另一个随之更新 -->
  <input v-model="name">
  <input :value="name" @input="name = $event.target.value">
</template>
```

## A07 什么是单向数据流？子组件能否直接修改 props？

### 精简版

1. 父组件持有数据，props 向下传。
2. props 浅只读，子组件不能重新赋值。
3. 嵌套对象共享引用，也别直接改。
4. 弹窗编辑副本，保存时 emit 给父组件。

### 完整版

1. 父组件管理源数据，绑定 props 传给子组件，父状态变化时子组件会收到新值。
2. 子组件的 props 是浅只读的，直接给 prop 重新赋值会触发警告。
3. 对象的嵌套字段仍共享引用，直接改会使父状态在未知位置发生变化。
4. 编辑弹窗可以复制字段作草稿，保存时 `emit('save', draft)`，由父组件决定是否更新，取消则丢弃草稿。

```vue
<!-- 子组件 ShiftName.vue。父组件使用 <ShiftName :name="shift" @save="shift = $event" /> -->
<script setup>
import { ref } from 'vue'
const props = defineProps({ name: String })
const emit = defineEmits(['save'])
const draft = ref(props.name)
</script>
<template>
  <input v-model="draft">
  <button @click="emit('save', draft)">保存</button>
</template>
```

## A08 emits 如何声明与触发？

### 精简版

1. 子组件用 defineEmits 声明事件。
2. 用 emit('select', id) 传出记录 ID。
3. 父组件用 @select 接收并打开详情。
4. 事件只到直接父组件，跨层需转发。

### 完整版

1. 在 `<script setup>` 中用 `const emit = defineEmits(['select'])` 声明组件对外发送的事件。
2. 点击某行时执行 `emit('select', row.id)`，第一个参数是事件名，后面是载荷。
3. 父组件通过 `<RowList @select="openDetail" />` 接收，处理函数会拿到该 ID。
4. 组件事件只通知直接父组件。跨层传递可逐层转发或将共享状态放进 store。

```vue
<!-- 父组件写 <RowButton :id="7" @select="openDetail" /> -->
<script setup>
defineProps({ id: Number })
const emit = defineEmits(['select'])
</script>
<template>
  <!-- 点击后父组件的 openDetail 收到 7 -->
  <button @click="emit('select', id)">查看安排</button>
</template>
```

## A09 插槽解决什么问题？默认插槽与具名插槽有什么区别？

### 精简版

1. 子组件定布局，父组件填内容。
2. 默认 slot 放正文。
3. 具名插槽用 #footer 定制底部。
4. 表格通过作用域插槽传 row 给操作按钮。

### 完整版

1. 插槽让子组件决定页面结构，父组件决定某个位置放什么内容。
2. 没有指定名称的内容放到默认 `<slot />`，适合对话框正文。
3. 具名插槽 `<slot name="footer" />` 对应父组件的 `<template #footer>`，可以单独定制底部按钮。
4. 表格还可用 `<slot name="actions" :row="row" />` 传出当前行，父组件据此渲染详情按钮。

```vue
<!-- 子组件 DialogPanel.vue -->
<template>
  <main><slot /></main>
  <footer><slot name="footer" /></footer>
</template>
<!-- 父组件中的用法
<DialogPanel>
  确认发布班表？
  <template #footer><button @click="publish">发布</button></template>
</DialogPanel>
-->
```

## A10 history 模式与 hash 模式有什么区别？

### 精简版

1. history 用真实路径，刷新会请求服务器。
2. Nginx 要回退到对应入口 HTML。
3. hash 用 # 后的片段，服务器收不到它。
4. G04 用 history，离线刷题用 hash。

### 完整版

1. `createWebHistory()` 使用正常路径，如 `/workspace/statistics`，站内导航借助 History API 完成。
2. 刷新或直接访问时服务器会收到完整路径，需要把前端路由回退到对应的入口 HTML。
3. `createWebHashHistory()` 把路由写在 # 后，片段不会发给服务器，静态部署更简单。
4. G04 的工作台用 history 并配 Nginx 回退。这个刷题应用用 hash，适合本地离线打开。

```js
import { createRouter, createWebHistory, createWebHashHistory } from 'vue-router'
// 同一条 /statistics 路由，两种地址
const history = createWebHistory('/workspace/') // /workspace/statistics
const router = createRouter({ history, routes })
// 静态部署时改用下面这一行
// const history = createWebHashHistory('/workspace/') // /workspace/#/statistics
```

## A11 动态路由如何定义，如何获取参数？

### 精简版

1. 路由用 /assignments/:id 声明参数。
2. 按路由名和 params 跳转。
3. useRoute().params.id 取安排 ID。
4. 详情页复用时监听 ID 并重新查询。

### 完整版

1. 在路由路径中用冒号标出变化的参数，如 `/assignments/:id`。
2. 点击列表时可按路由名跳转，传 `params: { id: row.id }`，路由器负责生成路径。
3. 详情页通过 `const route = useRoute()` 读取 `route.params.id`，问号后的筛选条件从 `route.query` 读。
4. 同一组件切换 ID 时可能被复用，可监听 `() => route.params.id` 重新请求，并由后端核对该安排的所属范围。

```js
// 路由表中的一项
const detail = { path: '/assignments/:id', name: 'detail', component: Detail }
// 列表页点击第 7 条安排
router.push({ name: 'detail', params: { id: '7' } })
// 详情页 setup 内，首次进入和 ID 改变都会加载
const route = useRoute()
watch(() => route.params.id, id => loadDetail(id), { immediate: true })
```

## A12 全局前置守卫的执行流程是什么？

### 精简版

1. beforeEach 按注册顺序执行，异步检查会等待。
2. 先恢复会话，放行公开页。
3. 返回地址重定向，false 取消，正常返回放行。
4. 未登录去登录页，无权去受限页。

### 完整版

1. 通过 `router.beforeEach` 注册全局前置守卫，导航时依注册顺序执行，接收目标 to 和来源 from。
2. 异步检查结束前导航会等待。G04 先等待 `auth.ready`，避免刷新时误判成未登录。
3. 返回路由位置会重定向，返回 false 取消，返回 true 或不返回值则继续后续守卫。
4. 公开登录页要放行。受保护页未登录跳登录并保留站内地址，已登录但无权则去受限页，避免循环跳转。

```js
router.beforeEach(async to => {
  await auth.ready
  if (to.meta.public) return true // 登录页标记为公开
  if (!auth.session.value) return { name: 'edition-login' }
  if (to.meta.action && !hasGrant(auth.session.value, to.meta.action))
    return { name: 'forbidden' }
  return true
})
```

## A13 meta 元信息在路由中起什么作用？

### 精简版

1. meta 存权限、标题和菜单标识。
2. 父子信息浅合并，子级同名字段优先。
3. 守卫读 action，布局读 page。
4. 安排列表与详情共用菜单和 plan.edit 权限。

### 完整版

1. `meta` 是自定义的路由附加信息，可放标题、是否公开、所需动作或菜单标识。
2. `to.meta` 汇总匹配的父子路由元信息，同名字段由子级覆盖，嵌套对象不会深层合并。
3. 守卫读取 `to.meta.action` 决定能否进入，布局可按 `route.meta.page` 高亮菜单。
4. G04 安排列表和详情都用 `page: 'assignments'`，并要求 `plan.edit`。接口再独立检查动作和范围。

```js
const routes = [
  { path: '/assignments', component: List,
    meta: { page: 'assignments', action: 'plan.edit' } },
  { path: '/assignments/:id', component: Detail,
    meta: { page: 'assignments', action: 'plan.edit' } }
]
// 布局组件中，进入详情也高亮“正式安排列表”
const route = useRoute()
const activeMenu = computed(() => route.meta.page)
```

## A14 路由懒加载有什么好处？如何实现？

### 精简版

1. 同步引入所有页面会拖慢首屏。
2. 路由组件用函数返回 import()。
3. 构建时拆包，首次访问再加载。
4. G04 统计页按需加载，之后可复用。

### 完整版

1. 同步引入所有页面会加大首屏需要下载和解析的代码量。
2. 把路由组件写成返回动态导入的函数，构建器可将对应页面拆成独立代码块。
3. 首次访问时才加载，后续访问可复用已加载模块。首次进入较大页面可能需要等待。
4. 例如统计页配置 `component: () => import('../views/StatisticsView.vue')`，登录时无须先加载统计视图。

```js
const routes = [{
  path: '/statistics',
  name: 'statistics',
  // 传入加载函数，首次访问时才请求统计页代码
  component: () => import('../views/StatisticsView.vue')
}]
```

## A15 Pinia 的 state、getters、actions 分别对应什么？

### 精简版

1. state 存会话和授权等原始状态。
2. getters 算能否编辑排班等派生值。
3. actions 封装登录、退出等异步操作。
4. 组合式写法对应 ref、computed 和函数。

### 完整版

1. state 保存响应式原始状态，例如会话、授权列表、当前业务范围。
2. getters 根据状态计算结果，例如当前账号能否编辑排班，适合重复读取的派生值。
3. actions 封装业务操作，可异步调用接口并更新状态，例如登录、恢复会话和退出。
4. 选项式 store 对应这三项。组合式 store 常分别返回 ref、computed 和函数。

```js
import { defineStore } from 'pinia'
const usePlanStore = defineStore('plan', {
  state: () => ({ grants: [] }),
  getters: { canEdit: s => s.grants.includes('plan.edit') },
  actions: {
    setGrants(actions) { this.grants = actions }
  }
})
const plan = usePlanStore()
plan.setGrants(['plan.edit'])
console.log(plan.canEdit) // true
```

## A16 哪些数据适合放在 Pinia，哪些适合放在组件内部？

### 精简版

1. 跨页共享的会话和范围放 Pinia。
2. 退出、切换范围由 store 统一处理。
3. 弹窗、输入草稿、按钮忙碌状态放组件。
4. 刷新后还需恢复并复验会话。

### 完整版

1. 多个页面共享且需要一致的数据适合 Pinia，例如登录会话、业务范围、数据字典。
2. 多个页面会触发的操作也可放进 store，统一处理切换范围、退出和清理缓存。
3. 只影响当前组件的数据放本地，例如弹窗开关、未提交的表单、某按钮的 loading。
4. Pinia 默认保存在内存中。刷新后要恢复会话，需要单独设计凭据恢复和后端复验。

```js
// 页面 setup 内
const session = useSessionStore() // 多个页面共用账号与授权
const dialogOpen = ref(false)     // 只影响当前弹窗
const draft = ref('')
function cancel() {
  draft.value = ''
  dialogOpen.value = false       // 取消编辑不改登录状态
}
```

## A17 Axios 请求拦截器和响应拦截器各做什么？

### 精简版

1. 请求拦截器给本系统 API 加认证头。
2. 响应拦截器统一解包 Result。
3. 401 清失效会话，403 提示无权。
4. 只处理当前会话的 401，错误继续抛出。

### 完整版

1. 请求拦截器在发出请求前统一补充头信息，例如给本系统 API 带上当前会话的 Bearer 令牌。
2. 响应拦截器在业务代码拿到响应前处理成功结果，例如识别 `Result<T>` 并返回 data。
3. 失败分支区分网络异常、401 和 403，处理后继续抛出错误，供页面结束加载或展示重试。
4. G04 只清理发起请求的当前会话，避免旧请求迟到的 401 把新登录用户踢出。

```js
// 专供本站接口的 Axios 实例
const api = axios.create({ baseURL: '/api' })
api.interceptors.request.use(config => {
  if (auth.token) config.headers.Authorization = 'Bearer ' + auth.token
  return config
})
api.interceptors.response.use(
  res => res.data.data, // 约定成功体为 Result<T>
  err => {
    if (err.response?.status === 401) handleSessionExpiry(err.config)
    return Promise.reject(err)
  }
)
```

## A18 什么是跨域？开发时 Vite proxy 如何解决？

### 精简版

1. 协议、主机或端口不同即跨源。
2. 浏览器同源策略限制读取响应。
3. 开发时请求 /api，Vite 代理转给后端。
4. 部署后由 Nginx 转发或后端配置 CORS。

### 完整版

1. 浏览器用协议、主机和端口判断同源，任一项不同就是跨源，例如开发页 5173 直接请求后端 8080。
2. 浏览器按同源策略限制脚本读取跨源响应，后端可按需用 CORS 允许指定来源。
3. 开发时前端请求相对地址 `/api`，Vite 开发服务器把它转发给后端，浏览器看到的是同源请求。
4. 构建后没有开发代理，G04 由 Nginx 继续转发 API。

```js
// vite.config.js
export default {
  server: { proxy: { '/api': { target: 'http://localhost:8080' } } }
}
// 页面调用 fetch('/api/v1/health')
// 浏览器请求开发服务器，Vite 再转发给 8080 端口
```

## A19 npm run build 产生什么？部署到 Nginx 需要注意什么？

### 精简版

1. build 脚本把页面和静态资源打包进 dist。
2. Nginx 目录要与 base 对齐。
3. history 回退到入口，/api/ 单独转发。
4. 验证首页、详情刷新、资源和接口。

### 完整版

1. `npm run build` 执行 package.json 里的 build 脚本，Vite 默认输出 dist，含 HTML、打包后的 JS、CSS 和其他静态资源。
2. 把产物放到 Nginx 静态目录，确认构建 base、路由 base 与部署子路径一致。
3. history 模式下按入口配置回退，静态文件缺失应返回 404，`/api/` 要单独转发。
4. G04 前端镜像把 dist 复制到 `/usr/share/nginx/html`。部署后检查首页、详情直达、刷新和接口响应。

```nginx
# npm run build 后，将 dist 内容部署到此目录
server {
    listen 80;
    root /usr/share/nginx/html;
    location /api/ { proxy_pass http://g04-backend:8080; }
    location /assets/ { try_files $uri =404; }
    location /workspace/ {
        try_files $uri $uri/ /workspace/index.html;
    }
}
```

## A20 为什么环境变量以 VITE_ 开头？为什么不能把密钥放进前端环境变量？

### 精简版

1. Vite 默认仅向客户端暴露 VITE_ 前缀的用户变量。
2. 用 import.meta.env 读取。
3. 构建后浏览器可见，适合公开接口地址。
4. 密码和签名密钥只由后端持有。

### 完整版

1. Vite 默认只把带 `VITE_` 前缀的用户环境变量暴露给客户端，减少无意打包其他配置的机会。
2. 代码可用 `import.meta.env.VITE_T34_CLIENT_API_ORIGIN` 读取公开的服务地址，变量值通常是字符串。
3. 构建时这些引用会被替换，访问者可检查静态文件和请求内容，压缩也挡不住读取。
4. 数据库密码、JWT 签名密钥和模型密钥只在服务端注入，浏览器通过有权限检查的业务接口调用。

```js
// .env.development 中设置 VITE_API_BASE=/api
const base = import.meta.env.VITE_API_BASE
fetch(base + '/v1/health') // 公开的路径可以打进包中
// 数据库密码只在后端配置，前端无需也不应读取
```

## B01 数据已经修改但页面没有更新，可能原因有哪些？

### 精简版

1. 先查实际绑定和请求结果。
2. 排查漏写 .value、操作原对象、解构丢响应。
3. 再查 key 和旧请求覆盖。
4. 状态正确却读到旧 DOM 时等 nextTick。

### 完整版

1. 用 Vue Devtools 看组件实际绑定的状态有没有变化，先排除拼错字段、写错组件或请求未完成。
2. 检查脚本是否漏了 ref 的 .value，是否修改了原始对象或把 reactive 的基本类型字段解构成了普通变量。
3. 保留响应式引用，给列表项使用稳定 ID，确认没有旧请求把新结果覆盖。
4. 如果数据正确但立即读到旧 DOM，等 Vue 刷新后再读。nextTick 只能等待已触发的更新。

```js
const form = reactive({ name: '' })
const { name } = toRefs(form)
name.value = '白班'
await nextTick()
```

## B02 不同业务状态要显示不同颜色的标签，你怎样实现？

### 精简版

1. 状态枚举映射到文字和样式类。
2. 用 :class 动态绑定，颜色配合文字。
3. 未知状态用默认标签，测发布和核销两种状态。

### 完整版

1. 先和后端约定状态枚举，再用一个映射表维护中文名称和样式类。
2. 通过动态 class 绑定渲染标签，保留文字以便不依赖颜色也能识别。
3. 给未知值加默认标签，测试已发布、已核销和异常值三种情况。

```vue
<script setup>
const tags = {
  PUBLISHED: ['已发布', 'blue'],
  RECONCILED: ['已核销', 'green']
}
const tag = s => tags[s] ?? ['未知状态', 'gray']
defineProps(['status'])
</script>
<template><span :class="tag(status)[1]">{{ tag(status)[0] }}</span></template>
<style scoped>
.blue { color: #0369a1 } .green { color: #047857 } .gray { color: #52525b }
</style>
```

## B03 分页组件切换页码后，如何通知父组件重新加载数据？

### 精简版

1. 父组件持有页码，用 v-model:page 绑定。
2. 子组件 emit('update:page', 新页码)。
3. 父组件 watch 页码刷新列表，避免重复请求。

### 完整版

1. 父组件保存页码、页大小和查询条件，传入分页组件。
2. 子组件点击下一页时发出新页码，父组件用 v-model:page 接收。
3. 让父组件的 watch 负责请求和更新列表，避免事件处理和 watch 各发一次请求。筛选变化时回到第一页。

```js
// 子组件
const props = defineProps(['page'])
const emit = defineEmits(['update:page'])
function next() { emit('update:page', props.page + 1) }
// 父组件模板 <Pager v-model:page="page" />
const page = ref(1)
watch(page, p => loadList(p), { immediate: true })
```

## B04 新增与编辑共用同一个弹窗组件，数据与状态如何设计？

### 精简版

1. 有 ID 编辑，无 ID 新增。
2. 打开时初始化副本并清校验，取消丢弃。
3. 校验后按 ID 选 POST 或 PUT，成功关闭并刷新。

### 完整版

1. 父组件用 visible 和当前记录控制弹窗。记录为空表示新增，有 ID 表示编辑。
2. 每次打开都初始化独立草稿并清除旧校验结果，嵌套对象也要复制，取消时不影响原行。
3. 校验通过后根据 ID 选择新增或更新接口，成功才关闭并刷新，失败保留输入。

```js
const draft = ref({})
function open(row) {
  draft.value = row ? { id: row.id, name: row.name } : { name: '' }
  visible.value = true
}
const save = () => draft.value.id == null
  ? api.post('/shifts', draft.value)
  : api.put('/shifts/' + draft.value.id, draft.value)
```

## B05 子组件需要修改父组件传来的数据，应如何处理？

### 精简版

1. 父传只读 prop，子组件编辑副本。
2. 用 update:modelValue 回传新值。
3. 父组件用 v-model 接收，取消时原数据不变。

### 完整版

1. 父组件保留源数据，子组件接收只读 prop，编辑时产生新值。
2. 通过 update 事件把值交回父组件，由父组件决定是否接受，也可使用组件 v-model 简写。
3. 对象表单先复制再提交，验证取消编辑后列表中的原值不变。

```vue
<!-- 父组件使用 <NameInput v-model="name" /> -->
<script setup>
defineProps(['modelValue'])
const emit = defineEmits(['update:modelValue'])
</script>
<template>
  <input :value="modelValue" @input="emit('update:modelValue', $event.target.value)">
</template>
```

## B06 部署后刷新页面出现 404，原因是什么？如何解决？

### 精简版

1. 点击正常、刷新 404，查 history 路径。
2. 核对 base，try_files 回退到工作台入口。
3. API 与静态资源单独处理，再刷新详情验证。

### 完整版

1. 从首页点击能进入、粘贴地址或刷新却返回服务器 404，先检查是否用了 history 模式。
2. Nginx 找不到统计页对应的物理文件时，应回退到工作台入口，让 Vue Router 匹配路径。
3. 核对部署目录和 base，保留独立的 API 与资源规则。刷新详情页要能加载，缺失脚本不能返回 HTML。

```nginx
location /workspace/ {
    try_files $uri $uri/ /workspace/index.html =404;
}
location /api/ { proxy_pass http://g04-backend:8080; }
```

## B07 学生手动输入管理员页面的地址，应如何拦截？前端拦截是否足够？

### 精简版

1. 路由 meta 声明所需权限。
2. 守卫等会话恢复，未登录去登录页，无权去受限页。
3. 后端核对动作和范围，验证学生直调接口返回 403。

### 完整版

1. 在管理页的 meta 声明所需权限，隐藏无权菜单，直接输入 URL 时也走全局守卫。
2. 守卫先等待会话恢复，未登录转登录页，已登录但没有权限转受限页。
3. 后端从可信身份检查动作和数据范围。以员工账号直接请求排班统计也应得到 403，且无统计数据。

```js
router.beforeEach(async to => {
  await auth.ready
  if (to.meta.public) return
  if (!auth.session.value) return { name: 'edition-login' }
  if (to.meta.action && !hasGrant(auth.session.value, to.meta.action))
    return { name: 'forbidden' }
})
```

## B08 登录后刷新页面登录状态丢失，如何处理？

### 精简版

1. 刷新会清空 Pinia 内存状态。
2. 恢复 JWT 或携带 Cookie，调用会话接口复验。
3. 守卫等待结果，401 清凭据，网络失败允许重试。

### 完整版

1. 刷新会重建应用，内存中的 Pinia 状态随之清空，先检查是否有可恢复的登录凭据。
2. G04 课程版恢复 JWT 后向会话接口复验，生产工作台用同源 HttpOnly Cookie。不要持久化明文密码。
3. 启动时先恢复用户和权限，守卫等待该过程结束再判断路由。401 清理失效凭据，网络失败允许重试。

```js
// api 已配置相应的凭据，返回解包后的数据
async function restore() {
  try { user.session = await api.get('/api/v1/session') }
  catch (e) {
    if (e.response?.status === 401) user.clear()
    else throw e
  }
}
```

## B09 退出登录时应清理哪些状态？

### 精简版

1. 通知服务端注销或撤销凭据。
2. 清令牌、用户、授权、范围与私有缓存，停旧请求。
3. replace 回登录页，换账号验证看不到旧班表。

### 完整版

1. 按认证方式通知后端注销会话或撤销凭据，课程版无状态 JWT 清除本地副本后仍可能在过期前有效。
2. 清空凭据、用户、授权、业务范围及与用户相关的缓存，停止轮询，取消旧请求。
3. 用 replace 回登录页。切换账号并尝试后退，确认不会显示前一人的班表。

```js
try { await signOut() }
finally {
  cancelPendingRequests()
  user.clear()
  clearPrivateCache()
  await router.replace({ name: 'edition-login' })
}
```

## B10 接口返回 200 但页面没有数据，你的排查顺序是什么？

### 精简版

1. 查 Network 中的参数、业务码和实际数据。
2. 核对拦截器解包层级与分页字段。
3. 查 rows.value、列名和渲染条件，按同一 ID 比对。

### 完整版

1. 查看 Network 中的实际 URL、请求参数和响应体，确认不是入口 HTML，业务码成功且当前页确实有记录。
2. 核对 Axios 是否已经解包，确认分页列表在什么字段，避免重复读取 data。
3. 看 Vue Devtools 中的 rows，检查 .value、条件渲染和列字段名，筛选后重置页码。
4. 用一条已知记录比对响应、组件状态和表格三处的 ID。

```js
// 假设接口返回 { code: 200, data: { records: [...] } }
const page = await api.get('/tickets')  // 拦截器已返回响应体的 data
rows.value = page.records
```

## B11 后端返回 401，前端应如何统一处理？

### 精简版

1. 响应拦截器识别当前会话的 401。
2. 清登录态，并发失败只跳登录一次，保留站内回跳。
3. 排除登录请求，继续抛错，403 只提示无权。

### 完整版

1. 在共享 Axios 实例中处理 401，先排除登录请求自身，核实失败请求属于当前会话。
2. 清理失效认证和私有数据，多个并发失败只提示和跳转一次，保留合法的站内回跳地址。
3. 继续向调用者抛出错误，使页面结束 loading。403 单独提示权限不足，保留登录态。

```js
api.interceptors.response.use(r => r, async err => {
  if (err.response?.status === 401 && isCurrentSession(err.config)
      && !isLoginRequest(err.config)) {
    await redirectToLoginOnce()
  }
  return Promise.reject(err)
})
```

## B12 接口较慢时，页面如何展示加载状态并避免重复点击提交？

### 精简版

1. 用 submitting 禁用按钮并显示加载中。
2. 入口判重，失败保留输入，finally 恢复。
3. 发布班表等写操作由后端用幂等键防重。

### 完整版

1. 用 submitting 表示请求是否在途，按钮禁用并显示“提交中”，处理函数入口再拦一次重复调用。
2. 等待结果，成功后提示或关闭弹窗，失败保留输入并给出重试入口。
3. 在 finally 恢复状态。发布排班等重要写操作还要由后端按幂等键处理重复请求。

```js
const submitting = ref(false)
async function submit() {
  if (submitting.value) return
  submitting.value = true
  try { await save() }
  catch { showError('保存失败，请重试') }
  finally { submitting.value = false }
}
// <button :disabled="submitting" @click="submit">提交</button>
```

## B13 表单提交前如何做校验？前后端为什么都要校验？

### 精简版

1. 前端查必填、格式、范围和起止时间。
2. 失败定位字段，通过再提交 DTO。
3. 请求可绕过页面，后端复验参数、权限和排班冲突。

### 完整版

1. 在提交函数里检查必填项、格式、范围和字段关系，例如同一日期内结束时间必须晚于开始时间。
2. 失败时定位字段并说明改法，不发送无效请求。通过后按接口要求组装 DTO。
3. 前端校验提供即时反馈，客户端请求可被修改，后端必须重新校验并检查资格、时间冲突和权限。把后端错误显示到对应位置。

```js
if (!form.name.trim()) return showError('请填写班次名称')
if (!Number.isInteger(form.count) || form.count < 1)
  return showError('人数必须是正整数')
await save(form)
```

## B14 不同角色登录后看到不同的菜单和按钮，如何实现？后端还需要做什么？

### 精简版

1. 登录后取可信的动作与范围授权。
2. 菜单、按钮和路由共用权限判断。
3. 后端逐次校验，审核员直调排班统计应被拒绝。

### 完整版

1. 登录后取得后端核实的动作授权和范围，放在会话 store 中。
2. 从同一份权限数据派生菜单、按钮和路由准入条件，例如有 plan.edit 才显示排班统计，有 review.decide 才能提交审查决定。
3. 服务端每次根据当前账号、动作、业务范围和目标状态重新判断。用审核账号直达统计页和调用统计 API 分别验证。

```js
const canEdit = computed(() => hasGrant(session.value, 'plan.edit'))
const menus = computed(() => allMenus.filter(
  m => !m.action || hasGrant(session.value, m.action)
))
// <button v-if="canEdit" @click="edit">编辑草案</button>
```

## B15 列表页需要处理哪三种状态（加载中、空数据、错误）？如何展示？

### 精简版

1. 请求开始清错误、显示加载中。
2. 失败给重试，finally 结束加载。
3. 成功后才判空，有数据展示表格，无数据提示调整筛选。

### 完整版

1. 请求开始置 loading 并清除旧错误，显示加载提示或骨架，避免一开始就闪过空态。
2. 失败时显示错误和重试按钮，在 finally 结束 loading，错误优先于空数据展示。
3. 成功且数组为空才提示“暂无安排”，可引导清空筛选。有记录时显示表格。

```vue
<template>
  <p v-if="loading">正在加载安排…</p>
  <div v-else-if="error">加载失败 <button @click="load">重试</button></div>
  <p v-else-if="!rows.length">暂无安排，请调整筛选条件</p>
  <AssignmentTable v-else :rows="rows" />
</template>
```

## B16 说明本组路由表与菜单的对应关系。

### 精简版

1. 工作台按入口和授权生成菜单。
2. 列表与统计要 plan.edit，详情沿用列表高亮。
3. review 对应审查，my-schedule 对应我的班表。
4. 守卫拦直达，接口再核权。

### 完整版

1. 以 G04 的 /workspace/ 入口为例。路由表定义能到达的页面，菜单按当前入口、已启用功能和会话授权筛选，点击时按路由名跳转。
2. 正式安排列表和排班统计要求 plan.edit。安排详情沿用列表的 meta.page，因此进入详情仍高亮列表，无需新增菜单。
3. 审核员进入监督审查，员工通过我的班表查看自己的安排。登录、受限页和 404 单独注册。
4. 演示时用审核员直达统计地址，守卫检查菜单和权限跳转至受限页，后端统计接口也会拒绝。

```text
/workspace/assignments      → 正式安排列表
/workspace/assignments/:id  → 安排详情（沿用列表菜单）
/workspace/statistics       → 排班统计
/workspace/review           → 监督审查
/workspace/my-schedule      → 我的班表
```
