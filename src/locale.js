(() => {
  const STORAGE_KEY = "retro-breaker-language";
  const translations = [
    ["解放済み ","Unlocked "],["　・　クリア済み ","  ·  Cleared "],[" / 100"," / 100"],
    [" を開始 ▶"," · START ▶"],["タップで外す","Tap to remove"],["空き","Empty"],
    [" を編成から外したよ！"," removed from your team!"],
    ["編成中のキャラをタップすると外せるよ。下のキャラは空いている枠へ左から順に入るよ！","Tap a team member to remove them. Tap a character below to fill the next empty slot."],
    ["🔥 火属性：ブロックへのダメージアップ（","🔥 Fire: bonus block damage ("],["体）", " members)"],
    ["💧 水属性：貫通ブロック数 +","💧 Water: extra blocks pierced +"],
    ["🌳 木属性：パドル反射 ","🌳 Wood: split balls every "],["回ごとに分裂（装備 "," paddle bounces (equipped: "],
    ["合計画数：","Total strokes: "],["画　","  ·  "],["💥 爆破：Lv.","💥 Blast: Lv."],["💥 爆破：未発動","💥 Blast: Inactive"],
    ["⭐ スコア倍率：","⭐ Score multiplier: "],["倍","x"],["❤️ ステージ開始時ライフ ＋","❤️ Starting lives +"],["↔ パドル幅 ＋","↔ Paddle width +"],["px（ステージ中）","px (during stage)"],
    ["発動中のチーム効果","ACTIVE TEAM EFFECTS"],["現在、特殊効果はありません。","No special effects active."],
    ["画</b>"," strokes</b>"],["未入手","Not owned"],["はすでに SLOT "," is already in SLOT "],[" に編成中！同じキャラは重複できないよ。","! You cannot equip the same character twice."],
    ["編成枠がいっぱいだよ！編成中のキャラをタップして外してね。","Your team is full! Tap an equipped character to remove them first."],
    [" を SLOT "," added to SLOT "],[" に編成したよ！","!"],
    ["キャラクター収集率","Character collection progress"],["キャラクター獲得数","Characters collected"],[" ・ 検索 "," · Search results: "],
    ["もっと表示（","Show more ("],["通常","Standard"],["★3〜★5限定","★3–★5 Only"],["未入手限定","Unowned Only"],
    ["やめる","Cancel"],["1回 · ","1 Pull · "],["10連 · ","10 Pulls · "],["通常ガチャ","Standard Gacha"],["★3〜★5限定ガチャ","★3–★5 Gacha"],["未入手キャラ限定ガチャ","Unowned Characters Gacha"],
    ["解放には5,000コイン必要だよ！","You need 5,000 coins to unlock this mode!"],["ガチャモードを解放する？","Unlock this gacha mode?"],["を解放するには5,000コイン必要だよ。解放後は何度でも利用できるよ。"," costs 5,000 coins to unlock. You can use it anytime after unlocking."],["5,000コインで解放","Unlock for 5,000 Coins"],["コインが足りないよ！","Not enough coins!"],
    ["10連ガチャを引く？","Pull 10 characters?"],["ガチャを1回引く？","Pull one character?"],["を引くために "," gacha will cost "],[" コインを使うよ。現在の所持コイン："," coins. Your current balance: "],["枚。"," coins."],["引く","Pull"],
    ["対象キャラクターは全員入手済み！","You already own every eligible character!"],["画"," strokes"],[" / 重複 +"," / Duplicate bonus +"],["獲得結果はありませんでした。","No results were obtained."],["ガチャを引くと結果が表示されるよ！","Your results will appear here after a pull!"],
    ["コイン購入は決済サービスとの連携後に利用できるようになるよ！","Coin purchases will be available once payment services are connected."],["動画広告は広告配信サービスとの連携後に視聴・コイン獲得できるよ！","Watch videos and earn coins once an ad service is connected."],
    ["コンティニューする？","Continue?"],["100コインを使うか、動画広告を見て復帰できるよ。復帰後のライフは3になるよ。","Spend 100 coins or watch a video ad to continue. You will return with 3 lives."],["100コインで復帰","Continue for 100 Coins"],["動画広告で復帰（準備中）","Continue with Video Ad (Coming Soon)"],["あきらめる","Give Up"],["所持コイン：","Coins: "],["コイン不足（100枚必要）","Not enough coins (100 required)"],["動画広告で復帰（広告連携後）","Continue with Video Ad (when ads are available)"],["広告サービス連携後に利用できるよ","Available after ad service integration"],
    ["特殊効果なし","No special effect"],["パドル反射時にボール分裂","Balls split when bouncing off the paddle"],["ブロックへの追加ダメージ","Deals extra damage to blocks"],["ボールの貫通数アップ","Increases ball pierce count"],["ステージ開始時のライフ＋1","Start each stage with +1 life"],["パドル幅アップ","Increases paddle width"],
    ["スコア倍率 1.1倍","Score multiplier x1.1"],["スコア倍率 1.2倍","Score multiplier x1.2"],["スコア倍率 1.3倍","Score multiplier x1.3"],["スコア倍率 1.4倍","Score multiplier x1.4"],["スコア倍率 1.5倍","Score multiplier x1.5"],["スコア倍率 1.6倍","Score multiplier x1.6"],["スコア倍率 1.7倍","Score multiplier x1.7"],["スコア倍率 1.8倍","Score multiplier x1.8"],["スコア倍率 1.9倍","Score multiplier x1.9"],
    ["旧バージョンのキャラクター","Legacy character"],["排出率：","Rates: "],["通常ガチャと同じ確率","Same rates as Standard Gacha"],[" · 重複コイン +"," · Duplicate coins +"],
    ["未所持限定","Unowned Only"],["ステージページ","Stage pages"],["ステージ選択","Stage selection"],["現在のチーム編成","Current team"],
    ["コインを使って新しい仲間を獲得しよう。","Spend coins to recruit new allies."],["仲間との出会いが待っている！","Your next ally is waiting!"],
    ["バトルに連れていく5体を選ぼう。","Choose five characters to take into battle."],["枠を選んでからキャラをタップ","Select a slot, then tap a character."],
    ["並び替え","Sort by"],["レア度順","Rarity"],["画数が多い順","Most strokes"],["属性順","Element"],["入手順","Acquisition order"],["お気に入り","Favorites"],
    ["属性で絞り込み","Filter by element"],["すべての属性","All elements"],["火属性","Fire"],["水属性","Water"],["木属性","Wood"],["ライフ属性","Life"],["パドル属性","Paddle"],["スコア属性","Score"],
    ["出会ったキャラクターと能力を確認しよう。","Review the characters you have discovered and their abilities."],["キャラクター名で検索","Search character names"],["もっと表示","Show more"],
    ["コインを購入するか、広告を見て無料で獲得しよう。","Buy coins or earn them for free by watching ads."],["コインをまとめてチャージ","Get a bundle of coins"],["お手軽パック","Starter pack"],["おすすめパック","Popular pack"],["たっぷりパック","Large pack"],["お得パック","Best value"],["いちばんお得","Best value"],
    ["広告視聴でコインGET","Earn coins by watching ads"],["動画広告を見る","Watch a video ad"],["広告を最後まで見るとコインを獲得！","Watch the full ad to earn coins!"],["1回の視聴につき +100 COINS（予定）","+100 COINS per view (planned)"],["広告を見る","Watch Ad"],["購入","Buy"],["購入・広告機能は準備中です。","Purchases and ads are coming soon."],
    ["ゲームの遊び方と保存について。","How to play and save data."],["ゲーム画面を指でなぞるとパドルが左右に動くよ。タップするとボールが発射されるよ。","Move the paddle by dragging across the game screen. Tap to launch the ball."],
    ["鉄ブロックは破壊できないブロック。キャラクターの属性やアイテムを活用してステージを攻略しよう。","Iron blocks cannot be destroyed. Use character elements and items to clear each stage."],
    ["コイン・ステージクリア状況・所持キャラクター・編成は、このブラウザに保存されるよ。","Coins, stage progress, owned characters, and your team are saved in this browser."],
    ["メインメニュー","Main menu"],["解放済み","Unlocked"],["クリア済み","Cleared"],["開始","Start"],["通常","Standard"],
    ["旧バージョンのキャラクター","Legacy character"]
  ];
  const toEnglish = [...translations].sort((a,b)=>b[0].length-a[0].length);
  const toJapanese = [...translations].map(([ja,en])=>[en,ja]).sort((a,b)=>b[0].length-a[0].length);
  let language = localStorage.getItem(STORAGE_KEY) || ((navigator.language || "en").toLowerCase().startsWith("ja") ? "ja" : "en");
  if (!["ja","en"].includes(language)) language = "en";
  function translate(value, target=language) {
    let result = String(value);
    for (const [from,to] of (target === "en" ? toEnglish : toJapanese)) result = result.split(from).join(to);
    if (target === "en") result = result.replace(/(\\d+)画/g,"$1 strokes").replace(/(\\d+)枚/g,"$1 coins").replace(/(\\d+)件/g,"$1 results");
    else result = result.replace(/(\\d+) strokes/g,"$1画").replace(/(\\d+) coins/g,"$1枚").replace(/(\\d+) results/g,"$1件");
    return result;
  }
  function translateNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const next = translate(node.nodeValue);
      if (next !== node.nodeValue) node.nodeValue = next;
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    for (const attr of ["placeholder","aria-label","title"]) {
      if (node.hasAttribute(attr)) {
        const current = node.getAttribute(attr);
        const next = translate(current);
        if (next !== current) node.setAttribute(attr,next);
      }
    }
    for (const child of node.childNodes) translateNode(child);
  }
  function applyLanguage(next) {
    language = next === "ja" ? "ja" : "en";
    localStorage.setItem(STORAGE_KEY,language);
    document.documentElement.lang = language;
    translateNode(document.body);
    const select = document.getElementById("language-select");
    if (select) select.value = language;
  }
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === "characterData") translateNode(record.target);
      else record.addedNodes.forEach(translateNode);
    }
  });
  document.addEventListener("DOMContentLoaded", () => {
    document.documentElement.lang = language;
    const select = document.getElementById("language-select");
    if (select) {
      select.value = language;
      select.addEventListener("change",() => applyLanguage(select.value));
    }
    translateNode(document.body);
    observer.observe(document.body,{subtree:true,childList:true,characterData:true});
  },{once:true});
  window.RETRO_TRANSLATE = translate;
  window.RETRO_SET_LANGUAGE = applyLanguage;
})();