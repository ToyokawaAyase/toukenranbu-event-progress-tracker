/* =========================================================
   03 共用組裝：導覽列、首頁卡片、浮動提醒、手機鈴鐺、小工具
   - 只讀 data-site.js 的資料，不寫死任何內容
   - 各頁在 </body> 前依序載入：data-site.js → common.js → 該頁資料 → 該頁 js
   ========================================================= */
(function(){
  function escapeHtml(t){
    return String(t).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; });
  }
  window.escapeHtml = escapeHtml;

  function storageGet(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  function storageSet(k, v){ try{ localStorage.setItem(k, v); }catch(e){} }

  // 導覽列：<div class="nav-links" data-current="檔名"></div>
  document.querySelectorAll(".nav-links[data-current]").forEach(function(nav){
    var cur = nav.dataset.current;
    var links = [{href:"index.html", nav:"首頁"}].concat(SITE_PAGES);
    nav.innerHTML = links.map(function(p){
      return '<a href="' + p.href + '"' + (p.href === cur ? ' class="current"' : '') + '>' + escapeHtml(p.nav) + '</a>';
    }).join("\n");
  });

  // 首頁卡片：<div id="homeCards"></div>
  var cards = document.getElementById("homeCards");
  if(cards){
    cards.innerHTML = SITE_PAGES.map(function(p){
      return '<a class="card" href="' + p.href + '" style="--c:' + p.color + '"><h2 class="home-serif">' + escapeHtml(p.title || p.nav) +
        '</h2><p>' + escapeHtml(p.desc) + '</p></a>';
    }).join("\n");
  }

  // 浮動提醒：由 SITE_NOTICES 產生，到期自動隱藏；電腦版收合狀態記在瀏覽器
  var stack = document.createElement("div");
  stack.className = "notice-stack";
  stack.id = "noticeStack";
  var fab = document.createElement("button");
  fab.className = "notice-fab";
  fab.type = "button";
  fab.setAttribute("aria-label", "活動提醒");
  fab.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22zm7-6V11a7 7 0 0 0-5.5-6.84V3.5a1.5 1.5 0 0 0-3 0v.66A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2z"/></svg><span class="badge"></span>';
  var backdrop = document.createElement("div");
  backdrop.className = "notice-backdrop";
  document.body.insertBefore(backdrop, document.body.firstChild);
  document.body.insertBefore(fab, document.body.firstChild);
  document.body.insertBefore(stack, document.body.firstChild);

  var items = SITE_NOTICES.map(function(n){
    var el = document.createElement("div");
    el.className = "exp-notice" + (n.important ? " important" : "");
    el.innerHTML = '<button class="exp-close" type="button" title="收合">‹</button><strong>' + escapeHtml(n.title) + '</strong>' + escapeHtml(n.body);
    stack.appendChild(el);
    function setCollapsed(c){
      el.classList.toggle("collapsed", c);
      storageSet(n.key, c ? "1" : "0");
    }
    if(storageGet(n.key) === "1"){
      // 重新整理時直接套用收合狀態，不播放滑出動畫
      el.style.transition = "none";
      el.classList.add("collapsed");
      void el.offsetWidth;
      el.style.transition = "";
    }
    el.querySelector(".exp-close").addEventListener("click", function(e){ e.stopPropagation(); setCollapsed(true); });
    el.addEventListener("click", function(){ if(el.classList.contains("collapsed")) setCollapsed(false); });
    return {el:el, start:n.start ? new Date(n.start) : null, end:new Date(n.end), important:!!n.important};
  });

  function setOpen(o){ document.body.classList.toggle("notices-open", o); }
  fab.addEventListener("click", function(){ setOpen(!document.body.classList.contains("notices-open")); });
  backdrop.addEventListener("click", function(){ setOpen(false); });

  function refresh(){
    var now = new Date();
    var live = items.filter(function(it){
      var on = now <= it.end && (!it.start || now >= it.start);
      it.el.style.display = on ? "" : "none";
      return on;
    });
    fab.querySelector(".badge").textContent = live.length;
    fab.classList.toggle("has", live.length > 0);
    fab.classList.toggle("important", live.some(function(it){ return it.important; }));
    if(!live.length) setOpen(false);
  }
  refresh();
  setInterval(refresh, 60000);
})();
