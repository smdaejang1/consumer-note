// 소비자 관리 노트 서비스워커
// ─────────────────────────────────────────────────────────
// 전략: 네트워크 우선(network-first)
//   온라인  → 항상 서버에서 최신을 받음. 구버전이 박히지 않음
//   오프라인 → 마지막으로 받아둔 것으로 작동
//
// ▼ 새 버전을 올릴 때 이 줄의 번호만 바꾼다
const CACHE_NAME = 'consumer-note-v38';
// ─────────────────────────────────────────────────────────

const FILES = [
  './consumer-note.html',
  './consumer-note-manifest.json',
  './consumer-note-icon-192.png',
  './consumer-note-icon-512.png'
];

// 설치: 파일을 미리 받아두고, 기다리지 않고 바로 교체한다
self.addEventListener('install', event => {
  self.skipWaiting();   // ← 새 버전이 즉시 활성화되게 한다
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(FILES))
      .catch(() => {})  // 파일 하나가 없어도 설치는 계속
  );
});

// 활성화: 이전 버전 캐시를 모두 지우고 즉시 제어를 가져온다
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// 요청 처리: 네트워크를 먼저 시도하고, 실패하면 캐시에서 꺼낸다
self.addEventListener('fetch', event => {
  const req = event.request;

  // GET 이 아니거나 다른 도메인 요청은 건드리지 않는다
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;

  event.respondWith(
    fetch(req)
      .then(res => {
        // 정상 응답만 캐시에 넣는다
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, clone));
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then(hit =>
          // 캐시에도 없으면 앱 화면이라도 띄운다
          hit || caches.match('./consumer-note.html')
        )
      )
  );
});

// 수동 갱신 요청 (예비)
self.addEventListener('message', event => {
  if (event.data && event.data.action === 'skipWaiting') {
    self.skipWaiting();
  }
});
