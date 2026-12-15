(function(){
  const STORAGE_KEY = "kantouCampaignProgress_v1";
  const DEFAULT_MAT = {tan:0, tama:0, rei:0, to:0};
  const isLimitedActive = ()=> new Date() <= LIMITED_END;



  function allTimesSorted(){
    const set = new Set();
    RECIPE_TABLE.forEach(c=>c.rows.forEach(([t])=>set.add(t)));
    return [...set].sort();
  }

  let state = load();
  function load(){
    const base = {tries:0, mat:Object.assign({},DEFAULT_MAT), got:{}, dayTrack:null};
    try{
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return {
        tries: typeof raw.tries === "number" ? Math.max(0, raw.tries) : base.tries,
        mat: Object.assign({}, base.mat, raw.mat || {}),
        got: Object.assign({}, base.got, raw.got || {}),
        dayTrack: raw.dayTrack || null
      };
    }catch(e){ return base; }
  }
  function save(){ try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }catch(e){} }
  function jstDateStr(d){ return d.toLocaleDateString("en-CA",{timeZone:"Asia/Tokyo"}); }

  function charToggle(name){
    const got = !!state.got[name];
    return `<span class="name">${name}</span><span class="mark">${got?"已入手":"未入手"}</span>`;
  }
  function makeCharCard(name){
    const got = !!state.got[name];
    const card = document.createElement("div");
    card.className = "char-item" + (got ? " got" : "");
    card.innerHTML = charToggle(name);
    card.addEventListener("click", ()=>{
      state.got[name] = !state.got[name];
      save(); renderTimeResult(); renderFullCharList(); renderMissingByTime();
    });
    return card;
  }

  function renderTimeSelect(){
    const sel = document.getElementById("timeSelect");
    if(sel.options.length) return;
    allTimesSorted().forEach(t=>{
      const opt = document.createElement("option");
      opt.value = t; opt.textContent = t.slice(0,5);
      sel.appendChild(opt);
    });
    sel.addEventListener("change", renderTimeResult);
  }

  function renderTimeResult(){
    const t = document.getElementById("timeSelect").value;
    const el = document.getElementById("timeResult");
    el.innerHTML = "";
    RECIPE_TABLE.forEach(({cat, rows})=>{
      const row = rows.find(r=>r[0]===t);
      if(!row) return;
      const label = document.createElement("div");
      label.style.cssText = "flex-basis:100%;font-size:var(--fs-sm);color:var(--sub);margin-top:8px;";
      label.textContent = cat + "：";
      el.appendChild(label);
      row[1].forEach(name=> el.appendChild(makeCharCard(name)));
    });
    if(!el.children.length){
      el.innerHTML = "<div class='notes'>這個時間目前沒有對照到的角色資料。</div>";
    }
  }

  function renderFullCharList(){
    const el = document.getElementById("fullCharList");
    el.innerHTML = "";
    RECIPE_TABLE.forEach(({cat, rows})=>{
      const title = document.createElement("div");
      title.className = "cat-title";
      title.textContent = cat;
      el.appendChild(title);
      const list = document.createElement("div");
      list.className = "char-list";
      const names = [...new Set(rows.flatMap(r=>r[1]))];
      names.forEach(name=> list.appendChild(makeCharCard(name)));
      el.appendChild(list);
    });
  }

  function renderMissingByTime(){
    const el = document.getElementById("missingByTime");
    el.innerHTML = "";
    const byTime = {};
    RECIPE_TABLE.forEach(({cat, rows})=>{
      rows.forEach(([t, names])=>{
        names.forEach(name=>{
          if(state.got[name]) return;
          if(!byTime[t]) byTime[t] = [];
          byTime[t].push(cat+"："+name);
        });
      });
    });
    const times = Object.keys(byTime).sort((a,b)=>{
      const diff = byTime[a].length - byTime[b].length;
      return diff !== 0 ? diff : a.localeCompare(b);
    });
    if(!times.length){
      el.innerHTML = "<div class='notes'>目前標記的角色都已入手，或還沒開始勾選下方清單。</div>";
      return;
    }
    times.forEach(t=>{
      const row = document.createElement("div");
      row.style.cssText = "background:#eef7f2;border-left:4px solid var(--header);border-radius:6px;padding:8px 12px;margin-bottom:8px;font-size:var(--fs-sm);";
      const count = byTime[t].length;
      row.innerHTML = `<strong>${t.slice(0,5)}</strong>　<span style="color:var(--sub);font-size:var(--fs-sm);">（${count}隻可能）</span>　${byTime[t].join("、")}`;
      el.appendChild(row);
    });
  }

  function renderPresetRow(){
    const el = document.getElementById("presetRow");
    el.innerHTML = "";
    RECIPE_PRESETS.forEach(p=>{
      if(p.limited && !isLimitedActive()) return;
      const btn = document.createElement("button");
      btn.textContent = p.label;
      btn.addEventListener("click", ()=>{
        state.mat = Object.assign({}, p.mat);
        save(); fillMatInputs(); renderCounters();
      });
      el.appendChild(btn);
    });
  }

  function renderCounters(){
    document.getElementById("triesValue").textContent = state.tries.toLocaleString()+" 次";
    document.getElementById("matTan").textContent = (state.tries*state.mat.tan).toLocaleString();
    document.getElementById("matTama").textContent = (state.tries*state.mat.tama).toLocaleString();
    document.getElementById("matRei").textContent = (state.tries*state.mat.rei).toLocaleString();
    document.getElementById("matTo").textContent = (state.tries*state.mat.to).toLocaleString();
    document.getElementById("matFuda").textContent = state.tries.toLocaleString();

    const today = jstDateStr(new Date());
    if(!state.dayTrack || state.dayTrack.date !== today){
      state.dayTrack = {date: today, start: state.tries};
      save();
    }
    const todayGain = Math.max(0, state.tries - state.dayTrack.start);
    document.getElementById("triesTodayBadge").textContent = "今日 +"+todayGain.toLocaleString();
  }

  function renderAll(){
    renderCounters();
    renderTimeSelect();
    renderTimeResult();
    renderFullCharList();
    renderMissingByTime();
    renderPresetRow();
  }

  document.querySelectorAll("[data-target]").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      const key = btn.dataset.target;
      const delta = parseInt(btn.dataset.delta,10);
      state[key] = Math.max(0, state[key] + delta);
      save(); renderAll();
    });
  });
  document.querySelectorAll("[data-add]").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      const key = btn.dataset.add;
      const input = document.getElementById(key+"Manual");
      const v = parseInt(input.value,10);
      if(!isNaN(v)){
        state[key] = Math.max(0, (state[key]||0)+v);
        save(); renderAll();
      }
    });
  });
  document.querySelectorAll("[data-set-direct]").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      const key = btn.dataset.setDirect;
      const input = document.getElementById(key+"Manual");
      const v = parseInt(input.value,10);
      if(!isNaN(v)){
        state[key] = Math.max(v,0);
        save(); renderAll();
      }
      input.value="";
    });
  });

  document.getElementById("helpBtn").addEventListener("click", ()=>{
    document.getElementById("helpPanel").classList.toggle("show");
  });
  document.getElementById("settingsBtn").addEventListener("click", ()=>{
    document.getElementById("settingsPanel").classList.toggle("show");
  });
  document.getElementById("rangeHelpBtn").addEventListener("click", ()=>{
    document.getElementById("rangePanel").classList.toggle("show");
  });

  if(isLimitedActive()){
    // 還沒設定過消耗量（四欄皆0）時，期間內直接帶入All700
    if(["tan","tama","rei","to"].every(k=>!state.mat[k])){ state.mat = Object.assign({}, LIMITED_MAT); save(); }
  }else{
    document.getElementById("limitedCampaignBar").style.display = "none";
  }

  function fillMatInputs(){
    document.getElementById("matTanInput").value = state.mat.tan;
    document.getElementById("matTamaInput").value = state.mat.tama;
    document.getElementById("matReiInput").value = state.mat.rei;
    document.getElementById("matToInput").value = state.mat.to;
  }
  fillMatInputs();

  ["tan","tama","rei","to"].forEach(key=>{
    const id = "mat"+key.charAt(0).toUpperCase()+key.slice(1)+"Input";
    const input = document.getElementById(id);
    const apply = ()=>{
      const v = parseInt(input.value,10);
      if(!isNaN(v) && v>=0){ state.mat[key] = v; save(); renderCounters(); }
    };
    input.addEventListener("change", apply);
    input.addEventListener("keydown", e=>{ if(e.key==="Enter"){ apply(); input.blur(); } });
  });

  document.getElementById("resetProgress").addEventListener("click", ()=>{
    if(confirm("確定要清空本頁的鍛刀次數／角色入手紀錄嗎？此動作無法復原。")){
      state = {tries:0, mat:Object.assign({},DEFAULT_MAT), got:{}, dayTrack:null};
      save(); renderAll(); fillMatInputs();
      document.getElementById("fullCharDetails").open = true;
    }
  });

  const hasAnyGot = Object.values(state.got).some(Boolean);
  document.getElementById("fullCharDetails").open = !hasAnyGot;

  renderAll();
})();
