// 全ページ共通のヘッダーとフッターを差し込む
document.body.insertAdjacentHTML(
  "afterbegin",
  '<header class="app-header"><a class="app-title" href="index.html">現場是正ノート</a></header>'
);
document.body.insertAdjacentHTML(
  "beforeend",
  '<footer class="app-footer">© 2026 現場是正ノート</footer>'
);