import { createRouter, createWebHistory } from 'vue-router';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      component: () => import('@/pages/Landing.vue'),
    },
    {
      path: '/create',
      component: () => import('@/pages/CreateRoom.vue'),
    },
    {
      path: '/room/:code/join',
      component: () => import('@/pages/JoinRoom.vue'),
    },
    {
      path: '/room/:code/lobby',
      component: () => import('@/pages/Lobby.vue'),
    },
    {
      path: '/room/:code/host',
      component: () => import('@/pages/Host.vue'),
    },
    {
      path: '/admin',
      component: () => import('@/pages/admin/AdminShell.vue'),
      children: [
        { path: '', redirect: '/admin/import' },
        { path: 'import', component: () => import('@/pages/admin/Import.vue') },
        { path: 'packs', component: () => import('@/pages/admin/Packs.vue') },
        { path: 'packs/:id', component: () => import('@/pages/admin/PackEditor.vue') },
        { path: 'media', component: () => import('@/pages/admin/Media.vue') },
        { path: 'review', component: () => import('@/pages/admin/Review.vue') },
      ],
    },
    {
      path: '/:pathMatch(.*)*',
      component: () => import('@/pages/NotFound.vue'),
    },
  ],
});

export default router;


