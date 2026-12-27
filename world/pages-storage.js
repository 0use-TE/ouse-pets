'use strict';

// GitHub 的默认域名会转到 HTTP。统一到 HTTPS，防止同一玩家有两份在线进度。
if (location.protocol === 'http:' && location.hostname === '0use.net') {
  const url = new URL(location.href);
  url.protocol = 'https:';
  location.replace(url.href);
}

// 同一域名下的 /jimi-pet/ 也用 jimi-care 等键。只给在线双宠脚本提供带前缀的存储，
// 不修改 window.localStorage，离线版和桌面版也不加载这个文件。
const localStorage = Object.freeze({
  getItem(key) { return window.localStorage.getItem('ouse-pets:' + key); },
  setItem(key, value) { window.localStorage.setItem('ouse-pets:' + key, value); },
  removeItem(key) { window.localStorage.removeItem('ouse-pets:' + key); },
});
