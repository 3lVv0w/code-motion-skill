// 9:16 portrait cut of megacity-race (Reels / Shorts / TikTok).
// The data-chart engine lays itself out natively for tall frames, so this only changes the size.
;(function () {
  'use strict'
  window.VIDEOS = window.VIDEOS || {}
  window.VIDEOS['megacity-race-vertical'] = {
    ...window.VIDEOS['megacity-race'],
    width: 1080,
    height: 1920,
  }
})()
