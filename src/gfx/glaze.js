// 獣ごとの釉薬の色（地の色・模様の色・腹や差し色）
export const COAT = {
  piyo: ['#ffc933', '#f07f2e', '#fff3cf'], kame: ['#2fb39a', '#0e5f73', '#ffd98c'], toguro: ['#e5533d', '#7a1f3d', '#ffd27a'], tsugai: ['#29a7d9', '#f26d5b', '#fff0c9'], kaba: ['#27b4c4', '#0d4f8c', '#bdf0ea'],
  rakuda: ['#e9a23b', '#8c3b2a', '#fff0cf'], chou: ['#8b5fd6', '#ffcf4a', '#ff8fb8'], ishikui: ['#c97b4a', '#5d2f2a', '#ffe3b0'], kubi: ['#ffd35c', '#c4502f', '#fff6dc'], zou: ['#5fa3e0', '#1e3f8f', '#ffd1d9'],
  ido: ['#b9cc3a', '#2b7f8f', '#fff3c4'], futago: ['#3fae5a', '#0f5b4a', '#ffe07a'], usagi: ['#f7f1e6', '#f08aa8', '#ffd3a8'], sasori: ['#b5323e', '#2a1b3d', '#ffb347'], lion: ['#f7a832', '#b8391f', '#ffe9b5'],
  koumori: ['#4b3f9c', '#ff7fa3', '#c9b8ff'], jackal: ['#2c2f4f', '#e8b83a', '#5fd0c8'], tako: ['#ef6f8b', '#8a2a5b', '#ffe2ea'], mimi: ['#e8c9a0', '#4a86c9', '#fffaf0'], gurifu: ['#f1f4ff', '#3a62c4', '#ffc23d'],
  kimera: ['#18b0a2', '#f2b02e', '#e8503f'],
};
export const GLAZE = Object.fromEntries(Object.entries(COAT).map(([k, v]) => [k, v[0]]));
