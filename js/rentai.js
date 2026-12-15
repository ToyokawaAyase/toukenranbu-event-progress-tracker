/* 03 連隊戰頁邏輯：讀 data-rentai.js（期間、報酬、名單）與 data-swords.js（掉落選單），產生畫面 */
(function(){
  const STORAGE_KEY = "rentaisenProgress_v1";
  const CAPS = {tama:99999999, tegata:99999};
  const BOSS_KEY = "__boss__";
  const OTHER_KEY = "__other__";
  const $ = id => document.getElementById(id);
  const fmt = n => n.toLocaleString();
  const clamp = (v, cap) => Math.min(cap, Math.max(0, v));

  let state = load();
  function emptyState(){ return {tama:0, tegata:0, end:RENTAI_END, targetOverride:null, drops:{}, customDrops:[]}; }
  function load(){
    const base = emptyState();
    try{
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if(!raw) return base;
      const s = Object.assign({}, base, raw);
      s.tama = clamp(parseInt(s.tama,10) || 0, CAPS.tama);
      s.tegata = clamp(parseInt(s.tegata,10) || 0, CAPS.tegata);
      // 下次開催時，上一次留下的結束時間不沿用
      if(isNaN(new Date(s.end)) || new Date(s.end) < new Date(RENTAI_START)) s.end = RENTAI_END;
      s.drops = (raw.drops && typeof raw.drops === "object") ? raw.drops : {};
      s.customDrops = Array.isArray(raw.customDrops) ? raw.customDrops.filter(x=>typeof x === "string" && x.trim()) : [];
      return s;
    }catch(e){ return base; }
  }
  function save(){ try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }catch(e){} }
  function update(){ save(); renderAll(); }
  function setCount(key, v){ state[key] = clamp(v, CAPS[key]); update(); }

  // ---------- 報酬進度 ----------
  // 離目標越遠越深，越接近越淺
  function barColor(p){
    p = Math.min(1, Math.max(0, p));
    return `hsl(${350 + p*2}, ${54 - p*5}%, ${31 + p*22.5}%)`;
  }
  function currentTarget(){
    return RENTAI_REWARDS.find(r=>r[0] === state.targetOverride)
      || RENTAI_REWARDS.find(r=>state.tama < r[0])
      || RENTAI_REWARDS[RENTAI_REWARDS.length-1];
  }
  function renderProgress(){
    const [t, label] = currentTarget();
    const remain = Math.max(0, t - state.tama);
    const p = Math.min(1, state.tama/t);
    // 無條件捨去，避免還沒達成就顯示100%
    const pct = (Math.floor(p*1000)/10).toFixed(1);
    $("progressFill").style.width = pct + "%";
    $("progressFill").style.background = barColor(p);
    $("progressLabel").textContent = remain ? `${pct}%（還差 ${fmt(remain)}）` : "已達成";
    $("targetNote").innerHTML = `目前目標：<span class="name">${escapeHtml(label)}</span>（累計 ${fmt(t)} 御歲魂）`;

    const msLeft = new Date(state.end) - new Date();
    if(remain <= 0){
      $("dailyTarget").textContent = state.tama >= RENTAI_REWARDS[RENTAI_REWARDS.length-1][0]
        ? "累計報酬已全部達成。" : "已達成目前目標，可點選下方報酬列換一個目標。";
    }else if(msLeft <= 0){
      $("dailyTarget").textContent = "活動已結束，可對照最終御歲魂累計數確認達成的報酬。";
    }else{
      const days = Math.max(1, Math.ceil(msLeft/86400000));
      $("dailyTarget").innerHTML = `距離結束約 <strong>${days} 天</strong>，平均每天需要 <strong>${fmt(Math.ceil(remain/days))}</strong> 御歲魂才能達成目前目標。`;
    }
  }
  function renderRewardList(){
    const list = $("rewardList");
    const top = list.scrollTop;
    list.innerHTML = "";
    const done = RENTAI_REWARDS.filter(r=>state.tama >= r[0]);
    const todo = RENTAI_REWARDS.filter(r=>state.tama < r[0]);
    todo.concat(done).forEach(([t, label, isSword])=>{
      const ok = state.tama >= t;
      const p = Math.min(1, state.tama/t);
      const row = document.createElement("button");
      row.type = "button";
      row.className = "reward-row" + (state.targetOverride === t ? " selected" : "") + (isSword ? " key" : "");
      const text = ok ? `已達成　${label}` : `${label}（還差 ${fmt(t - state.tama)}）`;
      row.innerHTML = `<span class="t">${fmt(t)}</span><span class="bar"><span class="bar-fill" style="width:${p*100}%;background:${ok ? "#4a5568" : barColor(p)}"></span><span class="txt">${escapeHtml(text)}</span></span>`;
      row.addEventListener("click", ()=>{
        state.targetOverride = state.targetOverride === t ? null : t;
        update();
      });
      list.appendChild(row);
    });
    list.scrollTop = top;
  }

  // ---------- 特德報酬 ----------
  function renderSeal(){
    const S = RENTAI_SEAL;
    const seals = Math.floor(Math.min(state.tama, S.max)/S.step)*S.per;
    const max = S.max/S.step*S.per;
    const next = state.tama < S.max ? `，再 ${fmt(S.step - state.tama % S.step)} 御歲魂可得下 ${S.per} 枚` : "，已達上限";
    $("sealResult").innerHTML = `目前累計可得貼紙 <strong>${seals}</strong> ／ ${max} 枚${next}。全部用來換刀劍男士（每振${S.swordCost}枚，3振各限2次）可換 <strong>${Math.min(6, Math.floor(seals/S.swordCost))}</strong> 振。`;
  }
  function renderExchange(){
    $("exchangeGrid").innerHTML = RENTAI_EXCHANGE.map(([n, cost, cap])=>
      `<div><span>${escapeHtml(n)}</span><span>${cost}枚・${cap === null ? "無限制" : "限"+cap+"次"}</span></div>`).join("");
  }

  // ---------- 首領掉落 ----------
  const rareNames = RENTAI_BOSS_DROPS.map(r=>r[0]);
  const dropCount = name => Math.max(0, parseInt(state.drops[name],10) || 0);
  function dropItem({name, label, note, custom}){
    const n = dropCount(name);
    const el = document.createElement("div");
    el.className = "drop-item" + (n > 0 ? " got" : "");
    el.innerHTML = `<span class="name">${escapeHtml(label)}${note ? `<small>${escapeHtml(note)}</small>` : ""}</span>${custom ? '<button type="button" class="del" title="移除">×</button>' : ""}<button type="button" data-dir="-1">-1</button><input type="number" min="0" value="${n}" aria-label="${escapeHtml(label)}"><button type="button" data-dir="1">+1</button>`;
    el.querySelectorAll("[data-dir]").forEach(b=> b.addEventListener("click", ()=>{
      state.drops[name] = Math.max(0, n + parseInt(b.dataset.dir,10)); update();
    }));
    const input = el.querySelector("input");
    input.addEventListener("change", ()=>{ state.drops[name] = Math.max(0, parseInt(input.value,10) || 0); update(); });
    if(custom) el.querySelector(".del").addEventListener("click", ()=>{
      if(n > 0 && !confirm(`移除「${label}」會一併刪除 ${n} 振掉落記錄，確定嗎？`)) return;
      state.customDrops = state.customDrops.filter(x=>x !== name);
      delete state.drops[name];
      update();
    });
    return el;
  }
  function fill(id, rows){
    $(id).innerHTML = "";
    rows.forEach(r=> $(id).appendChild(dropItem(r)));
  }
  function renderDrops(){
    const others = state.customDrops.map(n=>({name:n, label:n, custom:true}))
      .concat([{name:OTHER_KEY, label:"其他刀劍男士（不分角色）"}]);
    fill("bossGrid", [{name:BOSS_KEY, label:"首領擊破次數"}]);
    fill("rareGrid", RENTAI_BOSS_DROPS.map(([n, note])=>({name:n, label:n, note})));
    fill("dropGrid", others);
    const sum = names => names.reduce((a,n)=>a + dropCount(n), 0);
    $("dropTotal").textContent = `（擊破 ${fmt(dropCount(BOSS_KEY))} 次・稀有 ${sum(rareNames)} 振・其他 ${sum(others.map(r=>r.name))} 振）`;

    const used = new Set(rareNames.concat(state.customDrops));
    $("customDropName").innerHTML = '<option value="">選擇刀劍男士…</option>' + RECIPE_TABLE.map(({cat, rows})=>{
      const names = rows.reduce((a,r)=>a.concat(r[1]), []).filter(n=>!used.has(n));
      return `<optgroup label="${cat}">` + names.map(n=>`<option>${escapeHtml(n)}</option>`).join("") + "</optgroup>";
    }).join("");
  }

  // ---------- 倒數 ----------
  function jstText(d){
    return new Date(d).toLocaleString("zh-TW", {timeZone:"Asia/Tokyo", year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", hourCycle:"h23"});
  }
  function renderCountdown(){
    const ms = new Date(state.end) - new Date();
    const m = Math.floor(ms/60000);
    $("countdownBar").textContent = ms > 0
      ? `距離活動結束還有 ${Math.floor(m/1440)}天 ${Math.floor(m%1440/60)}時 ${m%60}分（結束時間：${jstText(state.end)} JST）`
      : `活動已結束（結束時間：${jstText(state.end)} JST）`;
  }
  // datetime-local 欄位一律以 JST 顯示與讀取
  function fillEndInput(){ $("endInput").value = new Date(new Date(state.end).getTime() + 9*3600000).toISOString().slice(0,16); }

  function renderAll(){
    $("tamaValue").textContent = fmt(state.tama);
    $("tegataValue").textContent = fmt(state.tegata);
    $("kobanValue").textContent = fmt(state.tegata * RENTAI_TEGATA_PRICE);
    renderProgress();
    renderRewardList();
    renderSeal();
    renderDrops();
    renderCountdown();
  }

  document.querySelectorAll("[data-delta]").forEach(b=> b.addEventListener("click", ()=>
    setCount(b.dataset.target, state[b.dataset.target] + parseInt(b.dataset.delta,10))));
  function bindManual(attr, calc){
    document.querySelectorAll(`[data-${attr}]`).forEach(b=> b.addEventListener("click", ()=>{
      const key = b.getAttribute("data-"+attr);
      const v = parseInt($(key+"Manual").value,10);
      if(!isNaN(v)) setCount(key, calc(state[key], v));
    }));
  }
  bindManual("add", (now, v)=>now + v);
  bindManual("set-direct", (now, v)=>v);
  ["help","settings"].forEach(k=> $(k+"Btn").addEventListener("click", ()=> $(k+"Panel").classList.toggle("show")));
  $("applyEnd").addEventListener("click", ()=>{
    const v = $("endInput").value;
    if(v){ state.end = new Date(v + ":00+09:00").toISOString(); update(); }
  });
  $("resetProgress").addEventListener("click", ()=>{
    if(!confirm("確定要清空本頁全部記錄（御歲魂、小判、掉落記錄）嗎？此動作無法復原。")) return;
    state = Object.assign(emptyState(), {end:state.end});
    update();
  });
  $("addCustomDrop").addEventListener("click", ()=>{
    const name = $("customDropName").value;
    if(!name || state.customDrops.includes(name)) return;
    state.customDrops.push(name);
    update();
  });

  renderExchange();
  fillEndInput();
  renderAll();
  setInterval(renderCountdown, 30000);
})();
