import { createApp } from 'vue';
import App from './App.vue';
import { registerOffline } from './services/offline';
import './styles/site.css';

createApp(App).mount('#app');
registerOffline();
