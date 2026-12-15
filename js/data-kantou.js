/* 02A 內容 SSOT：鍛刀頁的期間限定活動與配方資料
   新的限定鍛刀或掉落活動：改這裡的期間與名單即可，畫面由 kantou.js 產生 */
// 期間限定鍛刀：期間內消耗量預設帶入All700，結束後自動隱藏活動提示與快選按鈕
const LIMITED_END = new Date("2026-10-27T12:59:00+09:00");
const LIMITED_MAT = {tan:700, tama:700, rei:700, to:700};

const RECIPE_PRESETS = [
  {label:"期間限定・朝倉藤四郎 All700", mat:LIMITED_MAT, limited:true},
  {label:"短刀・高機率 60/60/60/60", mat:{tan:60,tama:60,rei:60,to:60}},
  {label:"短刀・高效率 50/50/50/50", mat:{tan:50,tama:50,rei:50,to:50}},
  {label:"脇差・高機率 150/450/150/150", mat:{tan:150,tama:450,rei:150,to:150}},
  {label:"脇差・高效率 100/400/100/100", mat:{tan:100,tama:400,rei:100,to:100}},
  {label:"打刀・高機率 100/400/200/50", mat:{tan:100,tama:400,rei:200,to:50}},
  {label:"大太刀・高機率 700/850/550/250", mat:{tan:700,tama:850,rei:550,to:250}},
  {label:"大太刀・高效率 500/600/500/200", mat:{tan:500,tama:600,rei:500,to:200}},
  {label:"槍・高機率 590/265/690/690", mat:{tan:590,tama:265,rei:690,to:690}},
  {label:"槍・高效率 410/60/530/570", mat:{tan:410,tama:60,rei:530,to:570}},
  {label:"薙刀・高機率 610/710/810/810", mat:{tan:610,tama:710,rei:810,to:810}}
];
