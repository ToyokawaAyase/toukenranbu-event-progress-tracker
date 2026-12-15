(function(){
  const STORAGE_KEY = "koujisenProgress_v1";
  const KAISOU_GOAL = 30;
  const SHIZAI_GOAL = 800;
  const CAP = {kaisou:200, shizai:99999};
  const SHIZAI_WEEKLY = 200;

  // 每週獲得上限的週期起點：每週一05:00 JST，回傳該週一的日期字串當作週次代號
  function currentWeekKey(){
    const t = new Date(Date.now() + (9-5)*3600000);
    const back = (t.getUTCDay()+6) % 7;
    return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()-back)).toISOString().slice(0,10);
  }

  let state = load();
  function load(){
    const base = {aonohara:false, kaisou:0, shizai:0, weekly:0, weekKey:currentWeekKey()};
    try{
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if(!raw) return base;
      const merged = Object.assign({}, base, raw);
      merged.aonohara = !!merged.aonohara;
      merged.kaisou = Math.min(CAP.kaisou, Math.max(0, parseInt(merged.kaisou,10)||0));
      merged.shizai = Math.min(CAP.shizai, Math.max(0, parseInt(merged.shizai,10)||0));
      merged.weekly = Math.min(SHIZAI_WEEKLY, Math.max(0, parseInt(merged.weekly,10)||0));
      return merged;
    }catch(e){ return base; }
  }
  function save(){ try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }catch(e){} }
  function checkWeekReset(){
    const key = currentWeekKey();
    if(state.weekKey !== key){ state.weekKey = key; state.weekly = 0; save(); return true; }
    return false;
  }

  function shizaiEstimate(v){
    const remain = SHIZAI_GOAL - v;
    const weekLeft = SHIZAI_WEEKLY - state.weekly;
    if(remain <= weekLeft) return "（本週內即可湊齊）";
    const weeks = (weekLeft > 0 ? 1 : 0) + Math.ceil((remain - weekLeft) / SHIZAI_WEEKLY);
    return "（以每週上限" + SHIZAI_WEEKLY + "個計算，最快約" + weeks + "週" + (weekLeft > 0 ? "，本週還可獲得" + weekLeft + "個" : "，從下週起算") + "）";
  }

  function renderGauge(key, goal, unit){
    const v = state[key];
    document.getElementById(key+"Value").textContent = v.toLocaleString();
    document.getElementById(key+"Bar").style.width = Math.min(100, v/goal*100) + "%";
    document.getElementById(key+"Card").classList.toggle("done", v >= goal);
    document.getElementById(key+"Remain").textContent = v >= goal ? "已達成" : "還差 " + (goal-v).toLocaleString() + unit
      + (key==="shizai" ? shizaiEstimate(v) : "");
  }

  function renderWeekly(){
    document.getElementById("weeklyValue").textContent = state.weekly;
    document.getElementById("weekCapNote").classList.toggle("show", state.weekly >= SHIZAI_WEEKLY);
  }

  function renderSummary(){
    const el = document.getElementById("summaryBar");
    const qualified = state.aonohara && state.kaisou >= KAISOU_GOAL;
    const enough = state.shizai >= SHIZAI_GOAL;
    const missing = [];
    if(!state.aonohara) missing.push("通關青野原的記憶 京都（五條）");
    if(state.kaisou < KAISOU_GOAL) missing.push("回想還差" + (KAISOU_GOAL-state.kaisou) + "話");
    if(!enough) missing.push("建造資材還差" + (SHIZAI_GOAL-state.shizai).toLocaleString() + "個");
    el.classList.toggle("ready", qualified && enough);
    if(qualified && enough){
      el.textContent = "建造資格與建造資材皆已達成，可以建造航時船。";
    }else{
      el.textContent = (qualified ? "已取得建造資格。" : "尚未取得建造資格。") + "未完成項目：" + missing.join("、");
    }
  }

  function renderAll(){
    checkWeekReset();
    document.getElementById("aonoharaCheck").checked = state.aonohara;
    renderWeekly();
    renderGauge("kaisou", KAISOU_GOAL, "話");
    renderGauge("shizai", SHIZAI_GOAL, "個");
    renderSummary();
  }

  function setWeekly(v){
    state.weekly = Math.min(SHIZAI_WEEKLY, Math.max(0, v));
  }
  // countWeekly：用加減按鈕、累加調整持有數時，實際增減的數量同步計入本週已獲得，
  // 增加量不能超過本週剩餘可獲得數；直接設定不計入也不受限
  function setValue(key, v, countWeekly){
    checkWeekReset();
    const before = state[key];
    let next = Math.min(CAP[key], Math.max(0, v));
    if(key === "shizai" && countWeekly){
      next = Math.min(next, before + (SHIZAI_WEEKLY - state.weekly));
      setWeekly(state.weekly + (next - before));
    }
    state[key] = next;
    save(); renderAll();
  }

  document.querySelectorAll("[data-target]").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      setValue(btn.dataset.target, (state[btn.dataset.target]||0) + parseInt(btn.dataset.delta,10), true);
    });
  });
  document.querySelectorAll("[data-add]").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      const key = btn.dataset.add;
      const v = parseInt(document.getElementById(key+"Manual").value,10);
      if(!isNaN(v)) setValue(key, (state[key]||0) + v, true);
    });
  });
  setInterval(()=>{ if(checkWeekReset()) renderAll(); }, 60000);
  document.querySelectorAll("[data-set-direct]").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      const key = btn.dataset.setDirect;
      const v = parseInt(document.getElementById(key+"Manual").value,10);
      if(!isNaN(v)) setValue(key, v);
    });
  });
  ["kaisou","shizai"].forEach(key=>{
    document.getElementById(key+"Manual").addEventListener("keydown", e=>{ if(e.key==="Enter") document.querySelector(`[data-add="${key}"]`).click(); });
  });

  document.getElementById("aonoharaCheck").addEventListener("change", e=>{
    state.aonohara = e.target.checked;
    save(); renderAll();
  });
  document.getElementById("helpBtn").addEventListener("click", ()=>{
    document.getElementById("helpPanel").classList.toggle("show");
  });
  document.getElementById("settingsBtn").addEventListener("click", ()=>{
    document.getElementById("settingsPanel").classList.toggle("show");
  });
  document.getElementById("resetProgress").addEventListener("click", ()=>{
    if(confirm("確定要清空本頁的通關／回想／建造資材記錄嗎？此動作無法復原。")){
      state = {aonohara:false, kaisou:0, shizai:0, weekly:0, weekKey:currentWeekKey()};
      save(); renderAll();
    }
  });

  renderAll();

})();
