(function(){
  const STORAGE_KEY = "shugyouPriority_v1";


  function slotStatus(name, type){
    // 回傳 "up" | "none" | "unknown"
    if(CONFIRMED_UPGRADE.has(name)) return "up";
    if(CONFIRMED_NO_UPGRADE.has(name)) return "none";
    if(type === "短刀" && SHORT_SWORD_ASSUMED_UPGRADE.has(name)) return "up";
    return "unknown";
  }
  function defaultSlotUpgrade(name, type){
    return slotStatus(name, type) === "up";
  }

  const BENCHMARK_TRIGGER = 6;
  // 可拖曳排序的規則清單，tier 回傳數字，數字越小越優先
  const RULES = {
    typeCoverage: { label:"每個刀種優先分配到1隻（未分配過的刀種優先）", tier:(c,ctx)=> ctx.represented.has(c[1]) ? 1 : 0 },
    ken: { label:"「劍」種一律優先送出（若有符合條件的劍）", tier:(c)=> c[1]==="劍" ? 0 : 1 },
    lowCoverage: { label:"該刀種已極化未滿6隻，自動優先補齊", tier:(c,ctx)=> ctx.polarizedCountByType[c[1]] < BENCHMARK_TRIGGER ? 0 : 1 },
    shortBoost: { label:"短刀加成（卡地圖6、7時開啟，已極化短刀超過6隻自動停用）", tier:(c,ctx)=> (ctx.mapStuck && c[1]==="短刀") ? 0 : 1 },
    benchmark: { label:"同刀種已極化超過6隻時，需超過前6強最低值才優先", tier:(c,ctx)=>{ const [,t,total]=c; const b=ctx.benchmarkByType[t]; return (total!==null && b!==null && total<b) ? 1 : 0; } },
    slotUp: { label:"極化後刀裝格數會增加的優先（稀有度1→2、3→4，或打刀極化後為稀有度3）", tier:(c)=> slotOf(c[0], c[1]) ? 0 : 1 },
    statVal: { label:"極化總合值高的優先", tier:(c)=> c[2]===null ? 1 : -c[2] }
  };
  const DEFAULT_RULE_ORDER = ["typeCoverage","ken","lowCoverage","shortBoost","benchmark","slotUp","statVal"];

  let state = load();
  function load(){
    const base = {owned:{}, polarized:{}, level:{}, slot:{}, mapStuck:false, ruleOrder:DEFAULT_RULE_ORDER.slice()};
    try{
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      const merged = Object.assign({}, base, raw, {
        owned:Object.assign({},base.owned,raw.owned||{}),
        polarized:Object.assign({},base.polarized,raw.polarized||{}),
        level:Object.assign({},base.level,raw.level||{}),
        slot:Object.assign({},base.slot,raw.slot||{})
      });
      // 等級一律轉成數字，壞掉的存檔內容不會被當成網頁標記顯示
      Object.keys(merged.level).forEach(n=>{ merged.level[n] = Math.max(0, parseInt(merged.level[n],10) || 0); });
      // 若儲存的順序缺項或多項不合法，回退預設值，避免壞資料讓排序邏輯出錯
      const valid = Array.isArray(merged.ruleOrder) &&
        merged.ruleOrder.length === DEFAULT_RULE_ORDER.length &&
        DEFAULT_RULE_ORDER.every(id=>merged.ruleOrder.includes(id));
      if(!valid) merged.ruleOrder = DEFAULT_RULE_ORDER.slice();
      return merged;
    }catch(e){ return base; }
  }
  function save(){ try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }catch(e){} }
  function slotOf(name, type){
    if(state.slot[name] !== undefined) return state.slot[name];
    return defaultSlotUpgrade(name, type);
  }

  function renderRuleList(){
    const el = document.getElementById("ruleList");
    el.innerHTML = "";
    let dragSrcIdx = null;
    state.ruleOrder.forEach((id, idx)=>{
      const li = document.createElement("li");
      li.className = "rule-item";
      li.draggable = true;
      li.dataset.idx = idx;
      li.innerHTML = `<span class="handle">☰</span><span class="rnum">${idx+1}</span><span class="rlabel">${RULES[id].label}</span>`;
      li.addEventListener("dragstart", (e)=>{
        dragSrcIdx = idx;
        li.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
      });
      li.addEventListener("dragend", ()=>{
        li.classList.remove("dragging");
        el.querySelectorAll(".rule-item").forEach(x=>x.classList.remove("drag-over"));
      });
      li.addEventListener("dragover", (e)=>{
        e.preventDefault();
        li.classList.add("drag-over");
      });
      li.addEventListener("dragleave", ()=>{
        li.classList.remove("drag-over");
      });
      li.addEventListener("drop", (e)=>{
        e.preventDefault();
        li.classList.remove("drag-over");
        const targetIdx = idx;
        if(dragSrcIdx===null || dragSrcIdx===targetIdx) return;
        const moved = state.ruleOrder.splice(dragSrcIdx,1)[0];
        state.ruleOrder.splice(targetIdx,0,moved);
        save(); renderRuleList(); renderResult();
      });
      el.appendChild(li);
    });
  }

  function renderRoster(){
    const el = document.getElementById("rosterArea");
    el.innerHTML = "";
    TYPE_ORDER.forEach(type=>{
      const items = SWORD_DB.filter(s=>s[1]===type);
      if(!items.length) return;
      const block = document.createElement("div");
      block.className = "type-block";
      block.innerHTML = `<h3><span>${type}（修行需 Lv${LEVEL_REQ[type]}+）</span>
        <span style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap;">
          <button class="bulk-btn" data-bulk-all="${type}" type="button">全選擁有</button>
          <button class="bulk-btn" data-bulk-polarized="${type}" type="button">全部已極化</button>
          <button class="bulk-btn" data-bulk-none="${type}" type="button" title="連同已極化狀態一起清除">全部取消</button>
        </span>
      </h3>`;
      const grid = document.createElement("div");
      grid.className = "char-grid";
      items.forEach(([name,,total])=>{
        const owned = !!state.owned[name];
        const polarized = !!state.polarized[name];
        const lvl = state.level[name]||"";
        const meetsLevel = (state.level[name]||0) >= LEVEL_REQ[type];
        const slotOn = slotOf(name, type);
        const isUnknown = state.slot[name]===undefined && slotStatus(name, type)==="unknown";
        const row = document.createElement("div");
        row.className = "char-row" + (polarized ? " polarized" : "");
        row.innerHTML = `
          <label class="chk-lbl" title="已擁有此角色"><input type="checkbox" data-owned="${name}" ${owned?"checked":""}>擁</label>
          <label class="chk-lbl" title="已經極化完成"><input type="checkbox" data-polarized="${name}" ${polarized?"checked":""}>極</label>
          <span class="cname">${name}</span>
          <input type="number" class="lvl-input ${owned && !meetsLevel ? 'under':''}" data-level="${name}" placeholder="Lv" value="${lvl}" min="1" max="99">
          <button type="button" class="bulk-btn" data-maxlv="${name}" title="直接填入滿等99" style="padding:2px 6px;font-size:var(--fs-xs);">滿</button>
          <span class="cstat">${total===null?"—":total}</span>
          <span class="slot-tag ${slotOn?"on":""} ${isUnknown?"unknown":""}" data-slot="${name}" title="${isUnknown?"未確認資料，點擊可手動標記":"刀裝是否升級"}">刀裝${isUnknown?"?":""}</span>
        `;
        grid.appendChild(row);
      });
      block.appendChild(grid);
      el.appendChild(block);
    });

    el.querySelectorAll("[data-bulk-all]").forEach(btn=>{
      btn.addEventListener("click", ()=>{
        const type = btn.dataset.bulkAll;
        SWORD_DB.filter(s=>s[1]===type).forEach(([name])=>{ state.owned[name] = true; });
        save(); renderRoster(); renderResult();
      });
    });
    el.querySelectorAll("[data-bulk-none]").forEach(btn=>{
      btn.addEventListener("click", ()=>{
        const type = btn.dataset.bulkNone;
        SWORD_DB.filter(s=>s[1]===type).forEach(([name])=>{
          state.owned[name] = false;
          state.polarized[name] = false;
        });
        save(); renderRoster(); renderResult();
      });
    });
    el.querySelectorAll("[data-bulk-polarized]").forEach(btn=>{
      btn.addEventListener("click", ()=>{
        const type = btn.dataset.bulkPolarized;
        SWORD_DB.filter(s=>s[1]===type).forEach(([name])=>{ state.polarized[name] = true; });
        save(); renderRoster(); renderResult();
      });
    });
    el.querySelectorAll("[data-owned]").forEach(cb=>{
      cb.addEventListener("change", ()=>{
        state.owned[cb.dataset.owned] = cb.checked;
        save(); renderResult();
      });
    });
    el.querySelectorAll("[data-level]").forEach(inp=>{
      inp.addEventListener("change", ()=>{
        const v = parseInt(inp.value,10);
        state.level[inp.dataset.level] = isNaN(v) ? 0 : v;
        save(); renderRoster(); renderResult();
      });
    });
    el.querySelectorAll("[data-maxlv]").forEach(btn=>{
      btn.addEventListener("click", ()=>{
        state.level[btn.dataset.maxlv] = 99;
        save(); renderRoster(); renderResult();
      });
    });
    el.querySelectorAll("[data-polarized]").forEach(cb=>{
      cb.addEventListener("change", ()=>{
        state.polarized[cb.dataset.polarized] = cb.checked;
        save(); renderRoster(); renderResult();
      });
    });
    el.querySelectorAll("[data-slot]").forEach(tag=>{
      tag.addEventListener("click", ()=>{
        const name = tag.dataset.slot;
        const cur = slotOf(name, SWORD_DB.find(s=>s[0]===name)[1]);
        state.slot[name] = !cur;
        save(); renderRoster(); renderResult();
      });
    });
  }

  function renderResult(){
    const el = document.getElementById("resultList");
    const noteEl = document.getElementById("levelBlockedNote");
    el.innerHTML = "";
    const eligible = SWORD_DB.filter(([name])=>state.owned[name] && !state.polarized[name]);
    const owned = eligible.filter(([name,type])=> (state.level[name]||0) >= LEVEL_REQ[type]);
    const levelBlocked = eligible.length - owned.length;
    noteEl.textContent = levelBlocked>0 ? `另有 ${levelBlocked} 隻已擁有但等級未達修行門檻，先不列入推薦，等級到了會自動出現。` : "";
    if(!owned.length){
      el.innerHTML = eligible.length
        ? "<div class='notes'>已擁有且未極化的角色都還沒達到修行等級門檻。</div>"
        : "<div class='notes'>目前沒有「已擁有且未極化」的角色，請展開下面標記。</div>";
      return;
    }
    const polarizedShortCount = SWORD_DB.filter(([name,type])=>type==="短刀" && state.polarized[name]).length;
    const mapStuck = state.mapStuck && polarizedShortCount <= 6;
    const shortCountEl = document.getElementById("shortCountNote");
    if(shortCountEl){
      shortCountEl.textContent = `目前已極化短刀：${polarizedShortCount}隻` + (state.mapStuck && polarizedShortCount>6 ? "（已超過6隻，短刀加成自動停用）" : "");
    }

    // 每個刀種：已極化超過6隻時，取數值前6強的最低值當基準線
    // 未超過6隻的刀種不設門檻；未滿6隻的刀種另外會被優先推薦（見 lowCoverage 規則）
    const benchmarkByType = {};
    const polarizedCountByType = {};
    TYPE_ORDER.forEach(type=>{
      const stats = SWORD_DB
        .filter(([name,t,total])=>t===type && state.polarized[name] && total!==null)
        .map(([,,total])=>total)
        .sort((a,b)=>b-a);
      const count = SWORD_DB.filter(([name,t])=>t===type && state.polarized[name]).length;
      polarizedCountByType[type] = count;
      benchmarkByType[type] = (count > BENCHMARK_TRIGGER && stats.length) ? stats.slice(0,6).pop() : null;
    });
    if(shortCountEl && benchmarkByType["短刀"]!==null){
      shortCountEl.textContent += `　前6強基準線：${benchmarkByType["短刀"]}（新短刀候選需超過此值才優先推薦）`;
    }

    const represented = new Set();
    const remaining = owned.slice();
    const order = [];

    function compareKey(a, b){
      for(let i=0;i<a.length;i++){
        if(a[i] !== b[i]) return a[i] - b[i];
      }
      return 0;
    }
    function buildKey(c){
      const ctx = { represented, polarizedCountByType, mapStuck, benchmarkByType };
      return state.ruleOrder.map(id => RULES[id].tier(c, ctx));
    }
    function pickBest(candidates){
      let best = null;
      candidates.forEach(c=>{
        const key = buildKey(c);
        if(!best || compareKey(key, best.key) < 0) best = {c, key};
      });
      return best ? best.c : null;
    }

    while(remaining.length){
      const pick = pickBest(remaining);
      if(!pick) break;
      order.push(pick);
      represented.add(pick[1]);
      remaining.splice(remaining.indexOf(pick),1);
    }

    order.forEach(([name,type,total], idx)=>{
      const tags = [];
      if(type==="劍") tags.push({text:"劍種最優先"});
      if(polarizedCountByType[type] < BENCHMARK_TRIGGER) tags.push({icon:"📈", title:`${type}未滿6隻，優先補齊`});
      if(mapStuck && type==="短刀") tags.push({text:"短刀加成"});
      const benchmark = benchmarkByType[type];
      if(total!==null && benchmark!==null && total < benchmark){
        tags.push({icon:"🔽", title:`未達${type}前6強基準，順位往後`});
      }
      if(slotOf(name,type)){
        const unknown = state.slot[name]===undefined && slotStatus(name,type)==="unknown";
        tags.push({icon: unknown ? "🎒?" : "🎒", title: unknown ? "刀裝升級（未確認）" : "刀裝升級"});
      }
      const curLvl = state.level[name]||0;
      const excess = curLvl - LEVEL_REQ[type];
      if(curLvl>0) tags.push({icon:`Lv${curLvl}`, title:`目前等級Lv${curLvl}，超過修行門檻${excess}等`});
      const row = document.createElement("div");
      row.className = "result-row";
      const tagsHtml = tags.map(t=> t.icon
        ? `<span class="tag" title="${t.title}">${t.icon}</span>`
        : `<span class="tag">${t.text}</span>`
      ).join("");
      row.innerHTML = `<span class="rank">${idx+1}</span><span class="rname">${name}<span style="font-weight:400;font-size:var(--fs-sm);color:var(--sub);">（${type}）</span></span><span class="cstat">${total===null?"—":total}</span><span class="rtags">${tagsHtml}</span>`;
      el.appendChild(row);
    });
  }

  document.getElementById("mapStuck").addEventListener("change", (e)=>{
    state.mapStuck = e.target.checked; save(); renderResult();
  });
  document.getElementById("mapStuck").checked = state.mapStuck;

  document.getElementById("ruleHelpBtn").addEventListener("click", ()=>{
    document.getElementById("ruleHelpDetail").classList.toggle("show");
  });
  document.getElementById("ruleHelpBtnMobile").addEventListener("click", ()=>{
    document.getElementById("ruleHelpDetail").classList.toggle("show");
  });
  document.getElementById("ruleResetBtn").addEventListener("click", ()=>{
    state.ruleOrder = DEFAULT_RULE_ORDER.slice();
    save(); renderRuleList(); renderResult();
  });

  document.getElementById("resetBtn").addEventListener("click", ()=>{
    if(confirm("確定要清空本頁所有勾選狀態嗎？排序規則的自訂順序不會被清空。此動作無法復原。")){
      state = {owned:{}, polarized:{}, level:{}, slot:{}, mapStuck:false, ruleOrder:state.ruleOrder};
      save(); document.getElementById("mapStuck").checked=false; renderRoster(); renderResult();
    }
  });

  renderRuleList();
  renderRoster();
  renderResult();
})();
