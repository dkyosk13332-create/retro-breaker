const WIDTH = 420;
const HEIGHT = 560;
const BALL_SPEED = 300;
const SAVE_KEY = "retro-breaker-save-v1";

const CHARACTER_CATALOG = window.RETRO_CHARACTER_DATA || [];
// 旧バージョンで入手済みの「龍」は、所持データを失わないためレガシーキャラとして保持。
// 新しい2,217種類のガチャ排出・公式図鑑数には含めない。
const LEGACY_CHARACTERS = [
  {id:"龍",name:"龍",rarity:5,strokes:16,element:"none",category:"legacy",legacy:true,desc:"旧バージョンのキャラクター"}
];
const CHARACTERS = [...CHARACTER_CATALOG, ...LEGACY_CHARACTERS];
const CHARACTER_BY_ID = new Map(CHARACTERS.map(c=>[c.id,c]));
let collectionVisibleCount = 100;

function loadSave() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || "{}");
    const hasExistingSave = Object.keys(saved).length > 0;
    const starterCoins = saved.starterCoinsV3Granted || hasExistingSave ? 0 : 1000;
    return {
      // 新規プレイヤーの初期コインは1,000枚。既存セーブの残高は変更しない。
      coins: (Number.isFinite(saved.coins) ? saved.coins : 0) + starterCoins,
      starterCoinsV3Granted: true,
      rareGachaUnlocked: saved.rareGachaUnlocked === true,
      unownedGachaUnlocked: saved.unownedGachaUnlocked === true,
      cleared: Array.isArray(saved.cleared) ? saved.cleared : [],
      unlockedGimmicks: Array.isArray(saved.unlockedGimmicks) ? saved.unlockedGimmicks : [],
      owned: Array.isArray(saved.owned) ? saved.owned : ["A","あ","い","B","7"],
      favorites: Array.isArray(saved.favorites) ? saved.favorites : [],
      equipped: Array.isArray(saved.equipped) ? Array.from({length:5},(_,i)=>saved.equipped[i]||null) : ["A","あ","い","B","7"]
    };
  } catch (_) {
    return {coins:1000,starterCoinsV3Granted:true,rareGachaUnlocked:false,unownedGachaUnlocked:false,cleared:[],unlockedGimmicks:[],owned:["A","あ","い","B","7"],favorites:[],equipped:["A","あ","い","B","7"]};
  }
}
const saveData = loadSave();
saveData.equipped=Array.from({length:5},(_,i)=>saveData.equipped[i]||null);
let selectedStage = 1;
let selectedStagePage = 1;
let gameScene = null;
let gameMonetizeBannerPending = false;
let gameMonetizePausedScene = null;

window.retroBreakerShowGameMonetizeBanner = function () {
  if (window.sdk && typeof window.sdk.showBanner === "function") {
    window.sdk.showBanner();
    gameMonetizeBannerPending = false;
  } else {
    gameMonetizeBannerPending = true;
  }
};

window.retroBreakerHandleGameMonetizeEvent = function (eventName) {
  if (eventName === "SDK_READY") {
    if (gameMonetizeBannerPending) window.retroBreakerShowGameMonetizeBanner();
    return;
  }
  if (eventName === "SDK_GAME_PAUSE") {
    const scene = gameScene;
    if (scene && document.getElementById("screen-game")?.classList.contains("active")) {
      scene.sound.mute = true;
      if (scene.scene.isActive()) {
        gameMonetizePausedScene = scene;
        scene.scene.pause();
      }
    }
    return;
  }
  if (eventName === "SDK_GAME_START" && gameMonetizePausedScene) {
    const scene = gameMonetizePausedScene;
    gameMonetizePausedScene = null;
    scene.sound.mute = false;
    scene.scene.resume();
  }
};
let activeFormationSlot = 0;
let formationSort = "rarity";
let formationElementFilter = "all";
let gachaMode = "normal";

const ui = {
  score:document.getElementById("score"),
  lives:document.getElementById("lives"),
  status:document.getElementById("status"),
  stagesGrid:document.getElementById("stages-grid"),
  stageProgress:document.getElementById("stage-progress"),
  coins:document.getElementById("coins"),
  roster:document.getElementById("roster"),
  characterInfo:document.getElementById("character-info"),
  formationEffects:document.getElementById("formation-effects"),
  summon:document.getElementById("summon"),
  summonTen:document.getElementById("summon-ten"),
  stageStart:document.getElementById("stage-begin"),
  gachaResult:document.getElementById("gacha-result"),
  collection:document.getElementById("collection-list"),
  collectionSearch:document.getElementById("collection-search"),
  collectionElementFilter:document.getElementById("collection-element-filter"),
  collectionProgress:document.getElementById("collection-progress"),
  collectionMore:document.getElementById("collection-more"),
  formationList:document.getElementById("formation-list"),
  formationSort:document.getElementById("formation-sort"),
  formationElementFilter:document.getElementById("formation-element-filter"),
  summonLabel:document.getElementById("summon-label"),
  summonTenLabel:document.getElementById("summon-ten-label"),
  gameTeam:document.getElementById("game-team")
};

function persist() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
  renderMeta();
}
function character(id) { return CHARACTER_BY_ID.get(id) || CHARACTER_BY_ID.get("A"); }
function equippedCharacters() { return saveData.equipped.filter(Boolean).map(character); }
function hasElement(element) { return equippedCharacters().some(c => c.element === element); }

function renderGameTeam(){
  if(!ui.gameTeam)return;
  ui.gameTeam.innerHTML="";
  saveData.equipped.forEach((id,index)=>{
    if(!id)return;
    const c=character(id);
    const member=document.createElement("span");
    member.className="game-team-member";
    member.textContent=(index+1)+" · "+c.name;
    member.title=c.name+" / "+c.element;
    ui.gameTeam.appendChild(member);
  });
}
function getNextStageNumber(){
  for(let stage=1;stage<=100;stage++)if(!saveData.cleared.includes(stage))return stage;
  return 100;
}
function getUnlockedStageNumbers(){
  // STAGE 1から開始し、クリア済みステージの次の1ステージまで解放する。
  const highestCleared = saveData.cleared.length ? Math.max(...saveData.cleared) : 0;
  const highestUnlocked = Math.min(100, highestCleared + 1);
  return new Set(Array.from({length:highestUnlocked},(_,index)=>index+1));
}
function renderStageGrid(){
  if(!ui.stagesGrid)return;
  const unlockedStages=getUnlockedStageNumbers();
  if(!unlockedStages.has(selectedStage))selectedStage=1;
  if(![1,2].includes(selectedStagePage))selectedStagePage=1;
  ui.stageProgress.textContent="解放済み "+unlockedStages.size+" / 100　・　クリア済み "+saveData.cleared.length+" / 100";
  document.querySelectorAll("[data-stage-page]").forEach(button=>{
    const page=Number(button.dataset.stagePage);
    button.classList.toggle("active",page===selectedStagePage);
    button.setAttribute("aria-pressed",page===selectedStagePage?"true":"false");
  });
  ui.stagesGrid.innerHTML="";
  const firstStage=(selectedStagePage-1)*50+1;
  const lastStage=firstStage+49;
  for(let n=firstStage;n<=lastStage;n++){
    const cleared=saveData.cleared.includes(n);
    const unlocked=unlockedStages.has(n);
    const button=document.createElement("button");
    button.type="button";
    button.className="stage-card"+(n===selectedStage?" selected":"")+(cleared?" cleared":"")+(unlocked?"":" locked");
    button.disabled=!unlocked;
    button.innerHTML='<span class="stage-card-number">'+String(n).padStart(2,"0")+'</span><small>'+(n%10===0?"★ BOSS":cleared?"CLEAR":unlocked?"PLAY":"LOCKED")+'</small>';
    button.addEventListener("click",()=>{
      selectedStage=n;
      renderStageGrid();
    });
    ui.stagesGrid.appendChild(button);
  }
  ui.stageStart.textContent="STAGE "+String(selectedStage).padStart(2,"0")+" を開始 ▶";
}
function renderMeta() {
  ui.coins.textContent = String(saveData.coins);
  renderStageGrid();
  ui.roster.innerHTML="";
  for(let i=0;i<5;i++){
    const button=document.createElement("button");
    const id=saveData.equipped[i];
    const c=id?character(id):null;
    button.type="button";button.className="slot"+(id?" equipped-slot":" empty-slot");
    button.innerHTML='<span>SLOT '+(i+1)+'</span><strong>'+(c?"★".repeat(c.rarity)+" "+c.name:"空き")+'</strong>'+(c?'<small>タップで外す</small>':'');
    button.disabled=!id;
    button.addEventListener("click",()=>{
      if(!saveData.equipped[i])return;
      const removed=character(saveData.equipped[i]).name;
      saveData.equipped[i]=null;
      activeFormationSlot=i;
      persist();
      ui.characterInfo.textContent=removed+" を編成から外したよ！";
      if(gameScene)gameScene.refreshAbilities();
    });
    ui.roster.appendChild(button);
  }
  ui.characterInfo.textContent="編成中のキャラをタップすると外せるよ。下のキャラは空いている枠へ左から順に入るよ！";
  renderFormationEffects();
  renderGameTeam();
  renderCollection();
}
function renderFormationEffects(){
  if(!ui.formationEffects)return;
  const chars=equippedCharacters();
  const fire=chars.filter(c=>c.element==="fire").length;
  const water=chars.filter(c=>c.element==="water").length;
  const wood=chars.filter(c=>c.element==="wood").length;
  const totalStrokes=chars.reduce((n,c)=>n+c.strokes,0);
  const blastLevel=Math.min(5,Math.max(0,Math.floor((totalStrokes-35)/5)));
  const score=chars.filter(c=>c.element==="score").reduce((m,c)=>m*(1+Number(c.id)/10),1);
  const effects=[];
  if(fire)effects.push("🔥 火属性：ブロックへのダメージアップ（"+fire+"体）");
  if(water)effects.push("💧 水属性：貫通ブロック数 +"+water);
  if(wood)effects.push("🌳 木属性：パドル反射 "+Math.max(1,11-wood)+"回ごとに分裂（装備 "+wood+"体）");
  effects.push("合計画数："+totalStrokes+"画　"+(blastLevel>0?"💥 爆破：Lv."+blastLevel:"💥 爆破：未発動"));
  if(score>1)effects.push("⭐ スコア倍率："+score.toFixed(2)+"倍");
  const life=chars.filter(c=>c.element==="life").length;
  const paddle=chars.filter(c=>c.element==="paddle").length;
  if(life)effects.push("❤️ ステージ開始時ライフ ＋"+life);
  if(paddle)effects.push("↔ パドル幅 ＋"+(paddle*10)+"px（ステージ中）");
  ui.formationEffects.innerHTML="<strong>発動中のチーム効果</strong>"+(effects.length?effects.map(e=>"<p>"+e+"</p>").join(""):"<p>現在、特殊効果はありません。</p>");
}
function renderCollection(){
  const sorters={
    rarity:(a,b)=>b.rarity-a.rarity||b.strokes-a.strokes,
    strokes:(a,b)=>b.strokes-a.strokes||b.rarity-a.rarity,
    element:(a,b)=>a.element.localeCompare(b.element)||b.rarity-a.rarity,
    obtained:(a,b)=>saveData.owned.indexOf(a.id)-saveData.owned.indexOf(b.id),
    favorite:(a,b)=>(saveData.favorites.includes(b.id)?1:0)-(saveData.favorites.includes(a.id)?1:0)||b.rarity-a.rarity
  };
  const sort=sorters[formationSort]||sorters.rarity;
  const all=[...CHARACTER_CATALOG,...LEGACY_CHARACTERS.filter(c=>saveData.owned.includes(c.id))].sort(sort);
  const draw=(container,items,selectable)=>{
    if(!container)return;
    container.innerHTML="";
    items.forEach(c=>{
      const owned=saveData.owned.includes(c.id);
      const card=document.createElement("button");card.type="button";
      card.className="character-card pick-card"+(owned&&saveData.equipped.includes(c.id)?" equipped":"")+(!owned?" locked":"");
      const fav=saveData.favorites.includes(c.id);
      card.innerHTML='<span class="card-top">★'.concat("★".repeat(Math.max(0,c.rarity-1)),' <b>',c.strokes,'画</b></span><strong>',owned?c.name:"？",'</strong><span>',c.element.toUpperCase(),'</span><small>',owned?c.desc:"未入手",' </small><i class="fav-toggle">',fav?"♥":"♡",'</i>');
      card.disabled=!owned&&!selectable;
      card.addEventListener("click",()=>{
        if(!owned)return;
        if(saveData.equipped.includes(c.id)){
          const alreadyAt=saveData.equipped.indexOf(c.id);
          ui.characterInfo.textContent=c.name+" はすでに SLOT "+(alreadyAt+1)+" に編成中！同じキャラは重複できないよ。";
          return;
        }
        const emptySlot=saveData.equipped.findIndex(id=>!id);
        if(emptySlot===-1){
          ui.characterInfo.textContent="編成枠がいっぱいだよ！編成中のキャラをタップして外してね。";
          return;
        }
        saveData.equipped[emptySlot]=c.id;
        activeFormationSlot=emptySlot;
        persist();
        ui.characterInfo.textContent=c.name+" を SLOT "+(emptySlot+1)+" に編成したよ！";
        if(gameScene)gameScene.refreshAbilities();
      });
      const favButton=card.querySelector(".fav-toggle");
      favButton.addEventListener("click",e=>{e.stopPropagation();toggleFavorite(c.id);});
      card.addEventListener("contextmenu",e=>{e.preventDefault();toggleFavorite(c.id);});
      container.appendChild(card);
    });
  };
  draw(ui.formationList,all.filter(c=>saveData.owned.includes(c.id)&&(formationElementFilter==="all"||c.element===formationElementFilter)),true);
  const query=(ui.collectionSearch?.value||"").trim().toLocaleLowerCase();
  const elementFilter=ui.collectionElementFilter?.value||"all";
  const matches=all.filter(c=>(elementFilter==="all"||c.element===elementFilter)&&(!query||c.name.toLocaleLowerCase().includes(query)||c.id.toLocaleLowerCase().includes(query)));
  const visible=matches.slice(0,collectionVisibleCount);
  draw(ui.collection,visible,false);
  if(ui.collectionProgress){
    const total=CHARACTER_CATALOG.length;
    const ownedCount=new Set(saveData.owned.filter(id=>CHARACTER_CATALOG.some(c=>c.id===id))).size;
    const percent=total?Math.min(100,ownedCount/total*100):0;
    ui.collectionProgress.innerHTML='<div class="collection-progress-top"><strong>'+ownedCount.toLocaleString("ja-JP")+' / '+total.toLocaleString("ja-JP")+'</strong><span>'+percent.toFixed(2)+'%</span></div><div class="collection-progress-track" role="progressbar" aria-label="キャラクター収集率" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+percent.toFixed(2)+'"><span style="width:'+percent+'%"></span></div><small>キャラクター獲得数'+(query?' ・ 検索 '+matches.length+'件':'')+'</small>';
  }
  if(ui.collectionMore){
    ui.collectionMore.hidden=visible.length>=matches.length;
    ui.collectionMore.textContent="もっと表示（"+visible.length+" / "+matches.length+"）";
  }
}
function toggleFavorite(id){
  if(saveData.favorites.includes(id))saveData.favorites=saveData.favorites.filter(x=>x!==id);
  else saveData.favorites.push(id);
  persist();
}
function renderGachaModes(){
  document.querySelectorAll("[data-gacha]").forEach(button=>{
    const mode=button.dataset.gacha;
    const unlocked=mode==="normal"||(mode==="rare"?saveData.rareGachaUnlocked:saveData.unownedGachaUnlocked);
    button.textContent=mode==="normal"?"通常":mode==="rare"?(unlocked?"★3〜★5限定":"★3〜★5限定 🔒 5,000"):(unlocked?"未所持限定":"未所持限定 🔒 5,000");
    button.classList.toggle("locked-mode",!unlocked);
  });
}
function confirmAction(title,message,confirmLabel,onConfirm){
  const overlay=document.createElement("div");
  overlay.className="confirm-overlay";
  overlay.innerHTML='<section class="confirm-dialog" role="dialog" aria-modal="true"><div class="confirm-kicker">CONFIRM</div><h2></h2><p></p><div class="confirm-actions"><button type="button" class="confirm-cancel">やめる</button><button type="button" class="confirm-ok"></button></div></section>';
  overlay.querySelector("h2").textContent=title;
  overlay.querySelector("p").textContent=message;
  overlay.querySelector(".confirm-ok").textContent=confirmLabel;
  const close=()=>overlay.remove();
  overlay.querySelector(".confirm-cancel").addEventListener("click",close);
  overlay.querySelector(".confirm-ok").addEventListener("click",()=>{close();onConfirm();});
  overlay.addEventListener("click",event=>{if(event.target===overlay)close();});
  document.body.appendChild(overlay);
}
function activateGachaMode(mode){
  gachaMode=mode;
  document.querySelectorAll("[data-gacha]").forEach(b=>b.classList.toggle("active",b.dataset.gacha===mode));
  const cost=mode==="normal"?100:500;
  ui.summonLabel.textContent="1回 · "+cost+" COIN";
  ui.summonTenLabel.textContent="10連 · "+cost*9+" COIN";
  ui.gachaResult.textContent=mode==="normal"?"通常ガチャ":mode==="rare"?"★3〜★5限定ガチャ":"未入手キャラ限定ガチャ";
}
function setGachaMode(mode){
  const unlocked=mode==="normal"||(mode==="rare"?saveData.rareGachaUnlocked:saveData.unownedGachaUnlocked);
  if(!unlocked){
    if(saveData.coins<5000){ui.gachaResult.textContent="解放には5,000コイン必要だよ！";return;}
    const modeName=mode==="rare"?"★3〜★5限定ガチャ":"未入手キャラ限定ガチャ";
    confirmAction("ガチャモードを解放する？",modeName+"を解放するには5,000コイン必要だよ。解放後は何度でも利用できるよ。","5,000コインで解放",()=>{
      if(saveData.coins<5000){ui.gachaResult.textContent="コインが足りないよ！";return;}
      saveData.coins-=5000;
      if(mode==="rare")saveData.rareGachaUnlocked=true;
      else saveData.unownedGachaUnlocked=true;
      persist();
      renderGachaModes();
      activateGachaMode(mode);
    });
    return;
  }
  activateGachaMode(mode);
}
function requestSummon(count){
  const cost=(gachaMode==="normal"?100:500)*(count===10?9:1);
  if(saveData.coins<cost){ui.gachaResult.textContent="コインが足りないよ！";return;}
  confirmAction(count===10?"10連ガチャを引く？":"ガチャを1回引く？",
    (gachaMode==="normal"?"通常":gachaMode==="rare"?"★3〜★5限定":"未入手限定")+"ガチャを引くために "+cost.toLocaleString("ja-JP")+" コインを使うよ。現在の所持コイン："+saveData.coins.toLocaleString("ja-JP")+"枚。",
    "引く",()=>summon(count));
}
function chooseCharacterByRarity(pool,rareOnly=false){
  const weights=rareOnly?{3:30,4:14,5:4}:{1:22,2:30,3:30,4:14,5:4};
  const tiers=Object.entries(weights).map(([rarity,weight])=>({rarity:Number(rarity),weight,items:pool.filter(c=>c.rarity===Number(rarity))})).filter(t=>t.items.length);
  const total=tiers.reduce((sum,t)=>sum+t.weight,0);
  if(!total)return pool[Math.floor(Math.random()*pool.length)];
  let roll=Math.random()*total;
  for(const tier of tiers){
    if(roll<tier.weight)return tier.items[Math.floor(Math.random()*tier.items.length)];
    roll-=tier.weight;
  }
  return pool[Math.floor(Math.random()*pool.length)];
}
function summon(count) {
  const cost=(gachaMode==="normal"?100:500)*(count===10?9:1);
  if(saveData.coins<cost){ui.gachaResult.textContent="コインが足りないよ！";return;}
  let pool=CHARACTER_CATALOG.slice();
  if(gachaMode==="rare")pool=pool.filter(c=>c.rarity>=3);
  if(gachaMode==="unowned")pool=pool.filter(c=>!saveData.owned.includes(c.id));
  if(pool.length===0){ui.gachaResult.textContent="対象キャラクターは全員入手済み！";return;}
  saveData.coins-=cost;
  const results=[];
  const duplicateCoinsByRarity={1:10,2:20,3:50,4:100,5:300};
  for(let i=0;i<count;i++){
    const pick=chooseCharacterByRarity(pool,gachaMode==="rare");
    const isNew=!saveData.owned.includes(pick.id);
    if(!isNew){
      const duplicateCoins=duplicateCoinsByRarity[pick.rarity]||10;
      saveData.coins+=duplicateCoins;
      results.push({id:pick.id,isNew:false,duplicateCoins});
    }else{
      saveData.owned.push(pick.id);
      results.push({id:pick.id,isNew:true,duplicateCoins:0});
    }
    if(gachaMode==="unowned")pool=pool.filter(c=>c.id!==pick.id);
    if(pool.length===0)break;
  }
  persist();
  ui.gachaResult.innerHTML="";
  const heading=document.createElement("div");
  heading.className="gacha-result-heading";
  const duplicateTotal=results.reduce((sum,r)=>sum+r.duplicateCoins,0);
  heading.textContent="GACHA RESULT"+(duplicateTotal?" · 重複コイン +"+duplicateTotal:"");
  ui.gachaResult.appendChild(heading);
  if(results.length){
    const cards=document.createElement("div");
    cards.className="gacha-result-cards";
    results.forEach(result=>{
      const c=character(result.id);
      const card=document.createElement("div");
      card.className="gacha-result-card";
      const badge=result.isNew?document.createElement("span"):null;
      if(badge){badge.className="new-badge";badge.textContent="NEW";}
      const rarity=document.createElement("small");
      rarity.textContent="★".repeat(c.rarity)+"  "+c.rarity+" STAR";
      const name=document.createElement("strong");
      name.textContent=c.name;
      const element=document.createElement("span");
      element.textContent=c.element.toUpperCase()+" · "+c.strokes+"画";
      const desc=document.createElement("p");
      desc.textContent=c.desc+(result.duplicateCoins?" / 重複 +"+result.duplicateCoins+" COIN":"");
      if(badge)card.append(badge);
      card.append(rarity,name,element,desc);
      cards.appendChild(card);
    });
    ui.gachaResult.appendChild(cards);
  } else {
    const empty=document.createElement("p");
    empty.className="gacha-result-empty";
    empty.textContent="獲得結果はありませんでした。";
    ui.gachaResult.appendChild(empty);
  }
}
function showScreen(name){
  const target=document.getElementById("screen-"+name);
  if(!target)return;
  const currentScreen=document.querySelector(".screen.active");
  // ガチャ画面から移動したら、前回の結果表示をリセットする。
  if(currentScreen&&currentScreen.id==="screen-gacha"&&name!=="gacha"){
    ui.gachaResult.textContent="ガチャを引くと結果が表示されるよ！";
  }
  document.querySelectorAll(".screen").forEach(screen=>screen.classList.toggle("active",screen===target));
  document.querySelectorAll(".nav-item").forEach(button=>button.classList.toggle("active",button.dataset.go===name));
  if(name==="home"&&window.retroBreakerShowGameMonetizeBanner)window.retroBreakerShowGameMonetizeBanner();
  if(name==="formation"||name==="collection")renderMeta();
  if(name==="game"&&gameScene&&gameScene.scale)gameScene.scale.refresh();
}
document.querySelectorAll("[data-go]").forEach(button=>{
  button.addEventListener("click",()=>{
    const destination=button.dataset.go;
    if(destination==="game"){showScreen("stages");renderStageGrid();return;}
    showScreen(destination);
  });
});
document.getElementById("home-play").addEventListener("click",()=>{showScreen("stages");renderStageGrid();});
document.querySelectorAll("[data-shop-purchase]").forEach(button=>button.addEventListener("click",()=>{
  const message=document.getElementById("shop-message");
  if(message)message.textContent="コイン購入は決済サービスとの連携後に利用できるようになるよ！";
}));
document.getElementById("watch-reward-ad").addEventListener("click",()=>{
  const message=document.getElementById("shop-message");
  if(message)message.textContent="動画広告は広告配信サービスとの連携後に視聴・コイン獲得できるよ！";
});
ui.summon.addEventListener("click",()=>requestSummon(1));
document.querySelectorAll("[data-gacha]").forEach(button=>button.addEventListener("click",()=>setGachaMode(button.dataset.gacha)));
ui.formationSort.addEventListener("change",()=>{formationSort=ui.formationSort.value;renderCollection();});
ui.formationElementFilter.addEventListener("change",()=>{formationElementFilter=ui.formationElementFilter.value;renderCollection();});
  if(ui.collectionSearch)ui.collectionSearch.addEventListener("input",()=>{collectionVisibleCount=100;renderCollection();});
  if(ui.collectionElementFilter)ui.collectionElementFilter.addEventListener("change",()=>{collectionVisibleCount=100;renderCollection();});
  if(ui.collectionMore)ui.collectionMore.addEventListener("click",()=>{collectionVisibleCount+=100;renderCollection();});
renderGachaModes();
setGachaMode("normal");
ui.summonTen.addEventListener("click",()=>requestSummon(10));
ui.stageStart.addEventListener("click",()=>{
  showScreen("game");
  if(gameScene) gameScene.scene.restart({stage:selectedStage});
});
document.querySelectorAll("[data-stage-page]").forEach(button=>button.addEventListener("click",()=>{
  selectedStagePage=Number(button.dataset.stagePage);
  renderStageGrid();
}));
renderMeta();
showScreen("home");

class BreakerScene extends Phaser.Scene {
  constructor(){super("BreakerScene");this.score=0;this.lives=3;this.ended=false;this.launched=false;}
  init(data){this.stageNumber=data.stage||selectedStage;}
  create(){
    gameScene=this;
    // Scene.restart() reuses this Scene instance, so clear every gimmick reference
    // before building the next stage.
    this.mazeWalls=null;
    this.ironGates=null;
    this.ironGatesOpen=false;
    this.ironGateTimer=null;
    this.movingBricks=null;
    this.warpPortals=null;
    this.scale.refresh();
    this.score=0;this.lives=Math.min(9,3+equippedCharacters().filter(c=>c.element==="life").length);this.ended=false;this.launched=false;this.clearComplete=false;
    if(this.gameOverOverlay){this.gameOverOverlay.remove();this.gameOverOverlay=null;}
    this.paddleY=470;
    this.balls=[];this.powerups=[];this.paddleHits=0;this.pierceHits=0;
    this.launchVelocityWatchUntil=0;this.nextLaunchVelocityCheckAt=0;
    this.paddleBoostUntil=0;this.paddleBaseWidth=78;this.paddlePowerupApplied=false;this.piercePowerUntil=0;
    this.cameras.main.setBackgroundColor("#151a2d");
    this.drawBackground();
    this.physics.world.setBounds(0,0,WIDTH,HEIGHT);
    this.physics.world.setBoundsCollision(true,true,true,false);
    this.paddle=this.add.rectangle(WIDTH/2,this.paddleY,this.paddleBaseWidth,12,0x78e6d0);
    this.physics.add.existing(this.paddle,true);
    this.bricks=this.physics.add.staticGroup();
    this.bossObstacles=this.physics.add.staticGroup();
    this.boss=null;this.bossHp=0;this.bossMaxHp=0;this.bossActive=false;
    this.makeBricks();
    this.addStageGimmicks();
    this.createBall(WIDTH/2,this.paddleY-16,false);
    const handlePointerMove=p=>this.movePaddle(p.x);
    const handlePointerDown=p=>{this.movePaddle(p.x);this.startOrRestart();};
    this.input.on("pointermove",handlePointerMove);
    this.input.on("pointerdown",handlePointerDown);
    // ゲーム画面内のキャンバス外や上下の余白でも、画面のどこを触ってもパドルを操作できる。
    const handleScreenPointerMove=event=>{
      if(gameScene!==this||!document.getElementById("screen-game")?.classList.contains("active"))return;
      if(event.pointerType==="touch"&&event.cancelable)event.preventDefault();
      const rect=this.game.canvas.getBoundingClientRect();
      if(!rect.width)return;
      const gameX=(event.clientX-rect.left)*(WIDTH/rect.width);
      this.movePaddle(gameX);
    };
    document.addEventListener("pointermove",handleScreenPointerMove,{passive:false});
    const handleLeft=()=>this.movePaddle(this.paddle.x-24);
    const handleRight=()=>this.movePaddle(this.paddle.x+24);
    const handleSpace=()=>this.startOrRestart();
    this.input.keyboard.on("keydown-LEFT",handleLeft);
    this.input.keyboard.on("keydown-RIGHT",handleRight);
    this.input.keyboard.on("keydown-SPACE",handleSpace);
    this.events.once("shutdown",()=>{
      document.removeEventListener("pointermove",handleScreenPointerMove);
      this.input.off("pointermove",handlePointerMove);
      this.input.off("pointerdown",handlePointerDown);
      this.input.keyboard.off("keydown-LEFT",handleLeft);
      this.input.keyboard.off("keydown-RIGHT",handleRight);
      this.input.keyboard.off("keydown-SPACE",handleSpace);
      if(this.ironGateTimer){this.ironGateTimer.remove(false);this.ironGateTimer=null;}
    });
    this.updateHud();this.showStatus("STAGE "+this.stageNumber+"  •  TAP TO START");
    this.add.text(WIDTH/2,25,this.stageNumber%10===0?"★ BOSS STAGE "+this.stageNumber:"STAGE "+this.stageNumber,{
      fontFamily:"monospace",fontSize:"12px",fontStyle:"bold",color:"#f7d66a"
    }).setOrigin(.5);
    this.titleTexts=[
      this.add.text(WIDTH/2,280,"RETRO BREAKER",{fontFamily:"monospace",fontSize:"20px",fontStyle:"bold",color:"#f7d66a",stroke:"#a74465",strokeThickness:3}).setOrigin(.5).setDepth(5),
      this.add.text(WIDTH/2,307,"TAP / SPACE",{fontFamily:"monospace",fontSize:"11px",color:"#c3c9df",letterSpacing:2}).setOrigin(.5).setDepth(5)
    ];
    this.refreshAbilities();
  }
  drawBackground(){
    const g=this.add.graphics();g.lineStyle(1,0x29314e,.55);
    for(let x=0;x<=WIDTH;x+=24)g.lineBetween(x,0,x,HEIGHT);
    for(let y=0;y<=HEIGHT;y+=24)g.lineBetween(0,y,WIDTH,y);
    g.lineStyle(2,0x414b70,.8);g.strokeRect(8,8,WIDTH-16,HEIGHT-16);
  }
  refreshAbilities(){
    const chars=equippedCharacters();
    this.firePower=chars.filter(c=>c.element==="fire").length;
    this.waterPower=chars.filter(c=>c.element==="water").length;
    this.woodPower=chars.filter(c=>c.element==="wood").length;
    const totalStrokes=chars.reduce((n,c)=>n+c.strokes,0);
    this.blastLevel=Math.min(5,Math.max(0,Math.floor((totalStrokes-35)/5)));
    this.blastDamage=1+this.firePower;
    this.scoreMultiplier=chars.filter(c=>c.element==="score").reduce((m,c)=>m*(1+Number(c.id)/10),1);
    this.scoreMultiplier=Math.max(1,this.scoreMultiplier);
    this.paddlePower=chars.filter(c=>c.element==="paddle").length;
    this.paddleBaseWidth=Math.min(128,78+this.paddlePower*10);
    const paddleWidth=this.paddlePowerupApplied?Math.max(this.paddleBaseWidth,116):this.paddleBaseWidth;
    if(this.paddle){this.paddle.setSize(paddleWidth,12);this.paddle.body.setSize(paddleWidth,12,true);this.paddle.body.updateFromGameObject();}
    if(this.balls)this.balls.forEach(ball=>ball.pierceRemaining=this.waterPower);
  }
  createBall(x,y,extra){
    const piercingNow=this.time.now<(this.piercePowerUntil||0);
    const ball=this.add.circle(x,y,4,piercingNow?0x78e6f0:0xffe28a);
    this.physics.add.existing(ball);
    ball.body.setCircle(4);ball.body.setCollideWorldBounds(true);ball.body.setBounce(1,1);
    ball.body.onWorldBounds=true;ball.body.setVelocity(0,0);
    this.physics.add.collider(ball,this.paddle,this.hitPaddle,null,this);
    if(this.mazeWalls)this.physics.add.collider(ball,this.mazeWalls);
    if(this.ironGates)this.ironGates.forEach(gate=>this.physics.add.collider(ball,gate));
    if(this.warpPortals)this.warpPortals.forEach(portal=>this.physics.add.overlap(ball,portal,(hitBall,source)=>this.warpBall(hitBall,source),null,this));
    if(this.bossObstacles)this.physics.add.collider(ball,this.bossObstacles,(hitBall,obstacle)=>this.hitBossAidBlock(hitBall,obstacle),null,this);
    if(this.bossActive&&this.boss)this.physics.add.collider(ball,this.boss,()=>this.hitBoss(ball),null,this);
    // 通常の衝突判定は、貫通中のボールと鉄ブロック以外のブロックでは無効化する。
    // その間は overlap でダメージだけを与え、ボールの進行方向を妨げない。
    this.physics.add.collider(
      ball,
      this.bricks,
      this.hitBrick,
      (_ball,brick)=>!((this.time.now<Math.max(ball.pierceUntil||0,this.piercePowerUntil||0)||(this.waterPower>0&&ball.pierceRemaining>0))&&brick.type!=="iron"),
      this
    );
    this.physics.add.overlap(
      ball,
      this.bricks,
      (piercingBall,brick)=>this.hitBrick(piercingBall,brick,true),
      (_ball,brick)=>(this.time.now<Math.max(ball.pierceUntil||0,this.piercePowerUntil||0)||(this.waterPower>0&&ball.pierceRemaining>0))&&brick.type!=="iron",
      this
    );
    ball.pierceRemaining=this.waterPower||0;
    this.balls.push(ball);
    if(!this.ball||!this.ball.active)this.ball=ball;
    return ball;
  }
  makeBricks(){
    const milestones=[[1,42],[10,80],[20,140],[30,210],[40,300],[50,400]];
    let targetCount=400;
    for(let i=1;i<milestones.length;i++){
      const [stageB,countB]=milestones[i];
      if(this.stageNumber<=stageB){
        const [stageA,countA]=milestones[i-1];
        const ratio=(this.stageNumber-stageA)/(stageB-stageA);
        targetCount=Math.round(countA+(countB-countA)*ratio);
        break;
      }
    }
    // ステージ1〜10は従来配置を維持。11以降は最大15段になるよう列数を自動調整する。
    const gapX=3,gapY=3;
    const usableWidth=400;
    const legacyCols=this.stageNumber<=5?8:this.stageNumber<=14?10:this.stageNumber<=24?12:this.stageNumber<=34?14:16;
    const cols=this.stageNumber<=10?legacyCols:Math.max(legacyCols,Math.ceil(targetCount/15));
    const brickW=(usableWidth-gapX*(cols-1))/cols;
    const brickH=this.stageNumber<=10?(cols<=8?15:cols<=10?13:11):9;
    const rows=Math.ceil(targetCount/cols);
    // Keep stage gimmicks five brick-row intervals below the lowest brick row.
    this.gimmickBaseY=58+(rows-1)*(brickH+gapY)+brickH/2+5*(brickH+gapY);
    this.gimmickBrickStep=brickH+gapY;
    this.gimmickBrickStepX=brickW+gapX;
    const startX=(WIDTH-(cols*brickW+(cols-1)*gapX))/2+brickW/2;
    // ステージごとに3種類のブロック配置からランダム抽選。
    this.layoutPattern=Phaser.Math.Between(0,2);
    const candidates=[];
    const center=(cols-1)/2;
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      const wave=center+Math.sin((row+this.stageNumber)*0.72)*Math.max(1,cols*0.14);
      let score=0;
      if(this.layoutPattern===0){score=Math.abs(col-wave)<=Math.max(1.5,cols*0.44-row*0.12)?0:1;}
      else if(this.layoutPattern===1){score=Math.abs(col-(wave+((row%2===0)?-Math.max(1,cols*0.13):Math.max(1,cols*0.13))))<=cols*0.34?0:1;}
      else {score=((col<cols*0.32||col>=cols*0.68)&&row%3!==1)||(col>=cols*0.32&&col<cols*0.68&&row%3===1)?0:1;}
      candidates.push({row,col,score,order:Math.random()});
    }
    candidates.sort((a,b)=>a.score-b.score||a.order-b.order);
    const selectedCells=new Set(candidates.slice(0,targetCount).map(cell=>cell.row*cols+cell.col));
    this.totalBricks=0;
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      const cellIndex=row*cols+col;
      if(!selectedCells.has(cellIndex))continue;
      // 全ステージ共通：ライフ＋1ブロックを必ず配置する。
      const guaranteedPowerups={2:"multiball",8:"double",14:"life",20:"pierce",26:"paddle",32:"none"};
      const guaranteedCell=[5,10,17,2,8,14,20,26,32].includes(cellIndex);
      const x=startX+col*(brickW+gapX),y=58+row*(brickH+gapY);
      const baseHp=this.stageNumber%10===0 ? (row<2?5:3) : (this.stageNumber<3?1:1+Math.floor((this.stageNumber-1)/12)+(row%3===0?1:0));
      let type="normal";
      let powerType=null;
      const seed=(row*11+col*7+this.stageNumber*3)%19;
      if(Object.prototype.hasOwnProperty.call(guaranteedPowerups,cellIndex)){type="powerup";powerType=guaranteedPowerups[cellIndex];}
      else if(this.stageNumber>=4 && (seed===0 || seed===7)){type="powerup";const effects=["multiball","double","life","pierce","paddle","none"];powerType=effects[(row*3+col*5+this.stageNumber)%effects.length];}
      else if(cellIndex===17 || (this.stageNumber>=2 && seed===9)) type="iron";
      const hp=type==="iron"?999999:(cellIndex===5 || (this.stageNumber>=4 && seed===3))?Math.max(2,baseHp):baseHp;
      const effectColors={multiball:0xf7d66a,double:0xf08a3c,life:0xf07878,pierce:0x78e6f0,paddle:0xb69cff,none:0xffffff};
      const color=type==="powerup"?effectColors[powerType]:type==="bomb"?0xf07878:type==="element"?0xb69cff:type==="iron"?0x8c96a8:type==="normal"&&hp>1?0x8c542b:0xffffff;
      const brick=this.add.rectangle(x,y,brickW,brickH,color);
      if(type==="iron"){
        // 鉄ブロック本体の灰色プレートと縁取りを明示し、棘より下のレイヤーに固定する。
        brick.setFillStyle(0x8c96a8,1).setStrokeStyle(1,0x424b5b,1).setDepth(1);
      }
      brick.gridRow=row;brick.gridCol=col;
      brick.hp=hp;brick.maxHp=hp;brick.type=type;brick.powerType=powerType;brick.isBoss=this.stageNumber%10===0&&row<2;
      this.physics.add.existing(brick,true);this.bricks.add(brick);this.totalBricks++;
      if(type==="iron"){
        // ブロック中心を原点にしたローカル描画へ変更。全頂点を内側へ inset し、
        // 線幅も細くして隣接セル・空白セルへ棘が出ないようにする。
        const spikes=this.add.graphics().setPosition(x,y).setDepth(2);
        spikes.fillStyle(0x9aa5b7,1);
        spikes.lineStyle(0.5,0x424b5b,1);
        const halfW=Math.max(1,brickW/2-1.5),halfH=Math.max(1,brickH/2-1);
        const tri=(x1,y1,x2,y2,x3,y3)=>{
          const clampX=v=>Phaser.Math.Clamp(v,-halfW,halfW);
          const clampY=v=>Phaser.Math.Clamp(v,-halfH,halfH);
          spikes.fillTriangle(clampX(x1),clampY(y1),clampX(x2),clampY(y2),clampX(x3),clampY(y3));
          spikes.strokeTriangle(clampX(x1),clampY(y1),clampX(x2),clampY(y2),clampX(x3),clampY(y3));
        };
        for(let i=0;i<5;i++){
          const sx=-halfW*0.72+i*(halfW*1.44/4);
          tri(sx-1.1,-halfH+0.8,sx+1.1,-halfH+0.8,sx,-halfH+3.2);
          tri(sx-1.1,halfH-0.8,sx+1.1,halfH-0.8,sx,halfH-3.2);
        }
        for(let i=0;i<2;i++){
          const sy=-halfH*0.35+i*(halfH*0.7);
          tri(-halfW+0.8,sy-1.1,-halfW+0.8,sy+1.1,-halfW+3.2,sy);
          tri(halfW-0.8,sy-1.1,halfW-0.8,sy+1.1,halfW-3.2,sy);
        }
      }
      const effectMarks={multiball:"+",double:"×2",life:"♥",pierce:"P",paddle:"↔",none:""};
      const label=type==="powerup"?effectMarks[powerType]:type==="iron"?"◆":hp>1?String(hp):"";
      if(label)brick.labelText=this.add.text(x,y,label,{fontFamily:"monospace",fontSize:brickH>=13?"8px":brickH>=10?"7px":"6px",fontStyle:"bold",color:"#171a2b"}).setOrigin(.5).setDepth(type==="iron"?3:2);
    }
  }
  addMazeWalls(offsetY=0){
    // ステージ11〜13は横型で慣れてもらい、14以降は4種類の形状からランダムに選ぶ。
    const wallGroup=this.physics.add.staticGroup();
    const shapeIndex=this.stageNumber<=13?0:Phaser.Math.Between(0,3);
    const gapCount=Phaser.Math.Between(1,3);
    const barHeight=8;
    const walls=[];
    const addHorizontal=(y,x1,x2,gaps=gapCount)=>{
      const gapWidth=gaps===1?58:gaps===2?48:42;
      const segmentWidth=(x2-x1-gaps*gapWidth)/(gaps+1);
      let cursor=x1;
      for(let i=0;i<=gaps;i++){
        if(segmentWidth>8)walls.push([cursor+segmentWidth/2,y,segmentWidth,barHeight]);
        cursor+=segmentWidth+gapWidth;
      }
    };
    const addVertical=(x,y1,y2,gaps=gapCount)=>{
      const gapWidth=gaps===1?34:gaps===2?28:24;
      const segmentHeight=(y2-y1-gaps*gapWidth)/(gaps+1);
      let cursor=y1;
      for(let i=0;i<=gaps;i++){
        if(segmentHeight>8)walls.push([x,cursor+segmentHeight/2,barHeight,segmentHeight]);
        cursor+=segmentHeight+gapWidth;
      }
    };
    const baseY=Phaser.Math.Clamp(this.gimmickBaseY+Phaser.Math.Between(-8,8)+offsetY,276,390);
    if(shapeIndex===0){
      // 横型：従来どおり、1〜3か所の通り道を用意。
      addHorizontal(baseY,18,342,gapCount);
    }else if(shapeIndex===1){
      // L字型：横棒と右側の縦棒を組み合わせ、端に抜け道を残す。
      addHorizontal(baseY-22,48,312,Math.max(1,gapCount-1));
      addVertical(300,baseY-22,Math.min(430,baseY+58),1);
    }else if(shapeIndex===2){
      // 縦型：左右に分かれた縦バー。各バーに通り道を設ける。
      addVertical(126,baseY-38,Math.min(430,baseY+58),gapCount);
      addVertical(234,baseY-38,Math.min(430,baseY+58),Math.max(1,4-gapCount));
    }else{
      // ジグザグ型：高さと左右位置をずらした横バーで進路を変える。
      addHorizontal(baseY-34,18,218,1);
      addHorizontal(baseY,142,342,1);
      addHorizontal(baseY+34,18,218,1);
    }
    walls.forEach(([x,y,w,h])=>{
      const wall=this.add.rectangle(x,y,w,h,0x66738d).setStrokeStyle(1,0xb5c3d8).setDepth(2);
      wall.gimmickType="maze-wall";
      this.physics.add.existing(wall,true);
      wallGroup.add(wall);
    });
    this.mazeShape=["horizontal","L","vertical","zigzag"][shapeIndex];
    this.mazeGapCount=gapCount;
    this.mazeWalls=wallGroup;
  }
  addIronGates(offsetY=0){
    // 形状を3種類からランダム選択。全体を従来どおりパドルから離した高さに保つ。
    const gateCenterY=this.gimmickBaseY-10+offsetY;
    const shapes=[
      [[104,-31,112,7,0],[256,0,7,76,1],[180,33,58,7,0]],
      [[180,-35,150,7,0],[180,0,7,76,1],[180,35,150,7,0]],
      [[112,-25,7,64,1],[112,-55,112,7,0],[224,-25,7,64,1],[224,15,112,7,0]]
    ];
    const shapeIndex=Phaser.Math.Between(0,shapes.length-1);
    const specs=shapes[shapeIndex].map(([x,dy,w,h,o])=>[x,gateCenterY+dy,w,h,o]);
    this.ironGateShape=shapeIndex;
    this.ironGates=[]; 
    specs.forEach(([x,y,w,h,orientation])=>{
      const glow=this.add.rectangle(x,y,w+8,h+8,0x55cfff,0.12).setStrokeStyle(1,0x55cfff,0.75).setDepth(2);
      const gate=this.add.rectangle(x,y,w,h,0x9aa5b7).setStrokeStyle(2,0xe3edf8).setDepth(3);
      gate.gimmickType="iron-gate";
      gate.orientation=orientation;
      gate.gateGlow=glow;
      this.physics.add.existing(gate,true);
      this.ironGates.push(gate);
      gate.gateLabel=this.add.text(x,y,orientation?"║":"━",{fontFamily:"monospace",fontSize:"9px",fontStyle:"bold",color:"#182033"}).setOrigin(.5).setDepth(4);
      gate.warning=this.add.circle(orientation?x:x-w/2-5,orientation?y-h/2-5:y,2.5,0xffd166,1).setDepth(4);
      this.tweens.add({targets:gate.warning,alpha:0.25,scale:0.65,duration:420,yoyo:true,repeat:-1});
    });
    this.ironGatesOpen=false;
    const setGateState=isOpen=>{
      if(this.ended||!this.ironGates)return;
      this.ironGatesOpen=isOpen;
      this.ironGates.forEach(gate=>{
        if(!gate.active)return;
        // Gates use StaticBody: disable/enable are World operations, not Body methods.
        if(isOpen)this.physics.world.disableBody(gate.body);
        else this.physics.world.enableBody(gate);
        gate.setAlpha(isOpen?0.22:1);
        if(gate.gateGlow)gate.gateGlow.setAlpha(isOpen?0.05:0.75);
        if(gate.gateLabel)gate.gateLabel.setAlpha(isOpen?0.18:1);
        if(gate.warning)gate.warning.setFillStyle(isOpen?0x62e6ed:0xffd166).setAlpha(isOpen?0.45:1);
      });
      this.showStatus(isOpen?"IRON GATE OPEN!":"IRON GATE CLOSED!");
      this.ironGateTimer=this.time.delayedCall(isOpen?4000:2000,()=>setGateState(!isOpen));
    };
    this.ironGateTimer=this.time.delayedCall(2000,()=>setGateState(true));
  }
  addMovingBlocks(){
    // 通常ブロックの一部を左右に往復移動させる。発光する矢印で移動対象を識別。
    const candidates=this.bricks.getChildren().filter(brick=>brick.active&&brick.type!=="iron"&&brick.y>=110&&brick.y<=285);
    Phaser.Utils.Array.Shuffle(candidates);
    this.movingBricks=candidates.slice(0,Math.min(4,candidates.length));
    this.movingBricks.forEach((brick,index)=>{
      brick.isMovingGimmick=true;
      brick.setStrokeStyle(2,0x78e6d0,1);
      brick.movementMark=this.add.text(brick.x,brick.y,"↔",{fontFamily:"monospace",fontSize:"9px",fontStyle:"bold",color:"#10202a",stroke:"#78e6d0",strokeThickness:2}).setOrigin(.5).setDepth(3);
      brick.movementTween=this.tweens.add({
        targets:brick,x:{from:Math.max(brick.width/2+10,brick.x-24),to:Math.min(WIDTH-brick.width/2-10,brick.x+24)},
        duration:1900+index*180,ease:"Sine.inOut",yoyo:true,repeat:-1,
        onUpdate:()=>{if(brick.active&&brick.body)brick.body.updateFromGameObject();}
      });
      brick.markTween=this.tweens.add({targets:brick.movementMark,alpha:0.55,scale:1.2,duration:520,yoyo:true,repeat:-1,ease:"Sine.inOut"});
    });
    const updateMovingMarks=()=>{
      if(this.movingBricks)this.movingBricks.forEach(brick=>{
        if(brick.active&&brick.movementMark)brick.movementMark.setPosition(brick.x,brick.y);
        else if(brick.movementMark&&brick.movementMark.active)brick.movementMark.destroy();
      });
    };
    this.events.on("update",updateMovingMarks);
    this.events.once("shutdown",()=>this.events.off("update",updateMovingMarks));
  }
  addWarpGates(offsetY=0){
    // ステージ進行に合わせて組数を増やす。41〜44は1組、45〜49は2組、50以降は最大3組。
    const pairCount=this.stageNumber>=50?3:this.stageNumber>=45?2:1;
    const palette=[0x8b7bff,0x62e6ed,0xffa45c];
    const candidates=[];
    const yBase=Phaser.Math.Clamp(this.gimmickBaseY-95+offsetY,145,350);
    const xPositions=[52,116,180,244,308];
    [-52,0,52].forEach((yOffset,row)=>{
      xPositions.forEach((x,col)=>{
        // 隣り合うポータルの発光範囲が重ならないチェッカーパターンを候補にする。
        if((row+col)%2===0)candidates.push({x,y:Phaser.Math.Clamp(yBase+yOffset,145,350)});
      });
    });
    Phaser.Utils.Array.Shuffle(candidates);
    const chosen=candidates.slice(0,pairCount*2);
    // ワープゲートの周囲はブロックを1マス分空け、ゲートとブロックが重ならないようにする。
    const clearX=this.gimmickBrickStepX||40;
    const clearY=this.gimmickBrickStep||24;
    const portalClearance=chosen.map(({x,y})=>({x,y}));
    this.bricks.getChildren().slice().forEach(brick=>{
      if(!brick.active)return;
      const overlapsPortalClearance=portalClearance.some(portal=>
        Math.abs(brick.x-portal.x)<=clearX*1.05 &&
        Math.abs(brick.y-portal.y)<=clearY*1.05
      );
      if(overlapsPortalClearance){
        if(brick.labelText&&brick.labelText.active)brick.labelText.destroy();
        if(brick.movementTween)brick.movementTween.stop();
        if(brick.movementMark&&brick.movementMark.active)brick.movementMark.destroy();
        brick.destroy();
        this.totalBricks=Math.max(0,(this.totalBricks||1)-1);
      }
    });
    this.warpPortals=[];
    for(let pair=0;pair<pairCount;pair++){
      const pairColor=palette[pair];
      for(let side=0;side<2;side++){
        const {x,y}=chosen[pair*2+side];
        const color=side===0?pairColor:Phaser.Display.Color.ValueToColor(pairColor).color;
        const aura=this.add.circle(x,y,25,color,0.08).setStrokeStyle(1,color,0.8).setDepth(2);
        const halo=this.add.circle(x,y,19,color,.2).setStrokeStyle(3,color,1).setDepth(3);
        const core=this.add.circle(x,y,10,0x151a2d,1).setStrokeStyle(2,0xffffff,1).setDepth(5);
        const energy=this.add.container(x,y).setDepth(4);
        const ringA=this.add.circle(0,0,14,0x000000,0).setStrokeStyle(2,color,0.95);
        const ringB=this.add.circle(0,0,8,0x000000,0).setStrokeStyle(1,0xffffff,0.9);
        const orbit1=this.add.circle(14,0,2.5,0xffffff,1);
        const orbit2=this.add.circle(-14,0,2,color,1);
        const spark=this.add.star(0,-12,4,1.5,3,color,1);
        energy.add([ringA,ringB,orbit1,orbit2,spark]);
        this.physics.add.existing(core,true);
        core.gimmickType="warp-portal";
        core.portalIndex=this.warpPortals.length;
        core.portalPair=pair;
        core.halo=halo;
        core.aura=aura;
        core.energy=energy;
        this.warpPortals.push(core);
        this.tweens.add({targets:halo,scale:1.18,alpha:.4,duration:700,yoyo:true,repeat:-1,ease:"Sine.inOut"});
        this.tweens.add({targets:aura,scale:1.25,alpha:0.18,duration:950,yoyo:true,repeat:-1,ease:"Sine.inOut"});
        this.tweens.add({targets:energy,angle:side===0?360:-360,duration:2600,ease:"Linear",repeat:-1});
        this.tweens.add({targets:core,scale:1.12,duration:600,yoyo:true,repeat:-1,ease:"Sine.inOut"});
      }
    }
    this.warpPairCount=pairCount;
  }
  warpBall(ball,source){
    if(!ball.active||!source.active||this.ended||this.time.now<(ball.warpCooldownUntil||0))return;
    const destination=this.warpPortals.find(portal=>portal!==source&&portal.active&&portal.portalPair===source.portalPair);
    if(!destination)return;
    const velocity=ball.body.velocity.clone();
    const direction=velocity.length()>0?velocity.clone().normalize():new Phaser.Math.Vector2(0,-1);
    const offset=direction.scale(25);
    ball.setPosition(destination.x+offset.x,destination.y+offset.y);
    ball.body.reset(ball.x,ball.y);
    ball.body.setVelocity(velocity.x,velocity.y);
    ball.warpCooldownUntil=this.time.now+650;
    this.showStatus("WARP!");
  }
  addStageGimmicks(){
    const stage=this.stageNumber;
    const gimmicks=["maze","ironGate","movingBlocks","warpGates"];
    let count=0;
    if(stage>=11&&stage<=20)count=1;
    else if(stage===21)count=1;
    else if(stage>=22&&stage<=30)count=1;
    else if(stage===31)count=1;
    else if(stage>=32&&stage<=40)count=1;
    else if(stage===41)count=1;
    else if(stage>=42&&stage<=50)count=1;
    else if(stage>=51&&stage<=70)count=2;
    else if(stage>=71&&stage<=90)count=3;
    else if(stage>=91&&stage<=100)count=4;
    if(!count)return;
    // 初登場ステージでは必ず新ギミックを体験。以降は解放済みの中から抽選。
    let selected=[];
    if(stage>=11&&stage<=20)selected=["maze"];
    else if(stage===21)selected=["ironGate"];
    else if(stage>=22&&stage<=30){
      selected=["maze","ironGate"];
      Phaser.Utils.Array.Shuffle(selected);
      selected=selected.slice(0,1);
    }
    else if(stage===31)selected=["movingBlocks"];
    else if(stage>=32&&stage<=40){
      selected=["maze","ironGate","movingBlocks"];
      Phaser.Utils.Array.Shuffle(selected);
      selected=selected.slice(0,1);
    }
    else if(stage===41)selected=["warpGates"];
    else if(stage>=42&&stage<=50){
      selected=gimmicks.slice();
      Phaser.Utils.Array.Shuffle(selected);
      selected=selected.slice(0,1);
    }
    else if(stage>=51){
      selected=gimmicks.slice();
      Phaser.Utils.Array.Shuffle(selected);
      selected=selected.slice(0,count);
    }
    // 複数配置時は上下の高さをずらし、ギミック同士の重なりを抑える。
    selected.forEach(type=>{
      if(type==="maze")this.addMazeWalls(stage>=51?-24:0);
      else if(type==="ironGate")this.addIronGates(stage>=51?30:0);
      else if(type==="movingBlocks")this.addMovingBlocks();
      else if(type==="warpGates")this.addWarpGates(stage>=51?-28:0);
    });
    this.activeStageGimmicks=selected.slice();
  }
  movePaddle(x){
    if(!this.paddle||this.ended)return;
    const halfWidth=this.paddle.width/2;
    this.paddle.x=Phaser.Math.Clamp(x,halfWidth+8,WIDTH-halfWidth-8);this.paddle.body.updateFromGameObject();
    if(!this.launched&&this.ball){this.ball.setPosition(this.paddle.x,this.paddle.y-16);this.ball.body.reset(this.ball.x,this.ball.y);}
  }
  startOrRestart(){
    if(this.ended){if(this.gameOverOverlay)return;this.scene.restart({stage:this.clearComplete?selectedStage:this.stageNumber});return;}
    if(this.launched)return;
    // モバイル環境で物理ワールドが停止状態のまま入力だけ受け取るケースを防ぐ。
    this.launched=true;
    this.physics.world.resume();
    if(this.ball&&this.ball.active&&this.ball.body){
      this.ball.body.enable=true;
      this.ball.body.moves=true;
      this.ball.body.setVelocity(BALL_SPEED*.58,-BALL_SPEED*.81);
    }
    // 発射直後に物理速度がゼロのままなら、短時間だけ発射速度を再適用する。
    this.launchVelocityWatchUntil=this.time.now+1400;
    this.nextLaunchVelocityCheckAt=this.time.now+250;
    this.showStatus("GOOD LUCK!");this.titleTexts.forEach(t=>t.destroy());
  }
  hitPaddle(ball,paddle){
    if(!ball.active||this.ended)return;
    const offset=(ball.x-paddle.x)/39,angle=Phaser.Math.Clamp(offset,-.88,.88);
    const velocity=new Phaser.Math.Vector2(Math.sin(angle),-Math.cos(angle)).scale(BALL_SPEED);
    ball.body.setVelocity(velocity.x,velocity.y);
    ball.pierceRemaining=this.waterPower||0;
    if(ball===this.ball){
      this.paddleHits++;
      if(this.woodPower>0){const splitInterval=Math.max(1,11-this.woodPower);if(this.paddleHits%splitInterval===0&&this.balls.length<4)this.splitBall();}
    }
  }
  splitBall(){
    const source=this.ball,clone=this.createBall(source.x,source.y,true);
    clone.body.setVelocity(-source.body.velocity.x,source.body.velocity.y);
    this.showStatus("WOOD SPLIT!");
  }
  hitBrick(ball,brick,piercingPass=false){
    if(!brick.active||this.ended)return;
    const now=this.time.now;
    if(ball.lastBrick===brick&&now-(ball.lastBrickAt||0)<180)return;
    ball.lastBrick=brick;ball.lastBrickAt=now;
    if(brick.type==="iron")return;
    const timedPierce=this.time.now<Math.max(ball.pierceUntil||0,this.piercePowerUntil||0);
    const piercing=piercingPass||timedPierce||(this.waterPower>0&&ball.pierceRemaining>0);
    if(piercing&&!timedPierce&&this.waterPower>0&&ball.pierceRemaining>0)ball.pierceRemaining--;
    // 貫通中でも鉄ブロック以外には必ず通常のダメージ処理を適用する。
    // 爆破はブロックを壊し切れたかどうかに関係なく、ボールが当たった時点で発生する。
    const hitRow=brick.gridRow,hitCol=brick.gridCol;
    this.damageBrick(brick,1);
    this.triggerBlastFromGrid(hitRow,hitCol);
    if(this.firePower>0&&brick.active){
      for(let tick=1;tick<=this.firePower;tick++){
        this.time.delayedCall(tick*350,()=>{if(brick.active&&!this.ended)this.damageBrick(brick,1);});
      }
    }
  }
  damageBrick(brick,amount,fromExplosion=false){
    if(!brick.active||this.ended||brick.type==="iron")return;
    brick.hp-=amount;
    if(brick.hp<=0){this.breakBrick(brick,fromExplosion);return;}
    if(brick.hpLabel)brick.hpLabel.setText(String(brick.hp));
    if(brick.labelText&&brick.maxHp>1)brick.labelText.setText(String(brick.hp));
    brick.setAlpha(1);
    if(brick.type==="normal"&&brick.maxHp>1){
      const progress=1-(brick.hp/brick.maxHp);
      const start={r:140,g:84,b:43},end={r:224,g:183,b:122};
      const r=Math.round(start.r+(end.r-start.r)*progress);
      const g=Math.round(start.g+(end.g-start.g)*progress);
      const b=Math.round(start.b+(end.b-start.b)*progress);
      brick.setFillStyle((r<<16)|(g<<8)|b);
    }else{
      brick.setFillStyle(brick.type==="iron"?0x8c96a8:brick.type==="element"?0xb69cff:0xf7d66a);
    }
  }
  triggerBlastFromGrid(sourceRow,sourceCol){
    if(this.blastLevel<=0||sourceRow==null||sourceCol==null||sourceRow<0||sourceCol<0)return;
    const offsets=[];
    if(this.blastLevel===1) offsets.push([0,-1]);
    else if(this.blastLevel===2) offsets.push([0,-1],[0,1]);
    else if(this.blastLevel===3) offsets.push([0,-1],[0,1],[-1,0],[1,0]);
    else {
      const radius=this.blastLevel===4?1:2;
      for(let dy=-radius;dy<=radius;dy++){
        for(let dx=-radius;dx<=radius;dx++){
          if(dx!==0||dy!==0)offsets.push([dx,dy]);
        }
      }
    }
    // 耐久ブロックが残っていても、爆破範囲内の周囲ブロックには必ずダメージを与える。
    // 爆破で受けたダメージからは再爆破しない。
    const targets=this.bricks.getChildren().slice();
    for(const [dx,dy] of offsets){
      const target=targets.find(other=>other.active&&other.type!=="iron"&&other.gridRow===sourceRow+dy&&other.gridCol===sourceCol+dx);
      if(target)this.damageBrick(target,this.blastDamage,true);
    }
  }
  explodeAt(x,y,radius,damage){
    this.add.circle(x,y,radius,0xff8b70,.16).setStrokeStyle(2,0xffb09b,.8);
    this.bricks.getChildren().slice().forEach(other=>{
      if(other.active&&Phaser.Math.Distance.Between(x,y,other.x,other.y)<=radius)this.damageBrick(other,damage,true);
    });
  }
  breakBrick(brick,fromExplosion=false){
    if(!brick.active||this.ended)return;
    const bx=brick.x,by=brick.y,type=brick.type,powerType=brick.powerType;
    if(brick.labelText)brick.labelText.destroy();
    if(brick.movementTween)brick.movementTween.stop();
    if(brick.movementMark&&brick.movementMark.active)brick.movementMark.destroy();
    brick.destroy();
    if(type==="powerup"&&powerType!=="none")this.dropPowerup(bx,by,powerType);
    this.score+=Math.round(100*this.scoreMultiplier);
    this.updateHud();
    if(this.bricks.getChildren().filter(brick=>brick.active&&brick.type!=="iron").length===0){
      if(this.stageNumber%10===0&&!this.bossActive)this.startBossBattle();
      else if(!this.bossActive)this.stageClear();
    }
  }
  startBossBattle(){
    if(this.bossActive||this.ended)return;
    this.bossActive=true;this.launched=false;
    this.balls.forEach(ball=>{if(ball.active)ball.body.setVelocity(0,0);});
    this.powerups.forEach(item=>{if(item.active){if(item.label)item.label.destroy();item.destroy();}});
    this.powerups=[];
    this.bossMaxHp=30;this.bossHp=this.bossMaxHp;
    this.boss=this.add.rectangle(WIDTH/2,112,104,48,0xa74465).setStrokeStyle(3,0xf7d66a);
    this.physics.add.existing(this.boss);
    this.boss.body.setAllowGravity(false);this.boss.body.setImmovable(true);
    this.boss.setDepth(4);
    this.bossEyes=this.add.text(WIDTH/2,111,"◈  ◈",{fontFamily:"monospace",fontSize:"17px",fontStyle:"bold",color:"#fff1a8"}).setOrigin(.5).setDepth(5);
    this.bossLabel=this.add.text(WIDTH/2,73,"BOSS",{fontFamily:"monospace",fontSize:"13px",fontStyle:"bold",color:"#f7d66a"}).setOrigin(.5).setDepth(5);
    this.bossHpBack=this.add.rectangle(WIDTH/2,145,150,9,0x343c5e).setDepth(5);
    this.bossHpBar=this.add.rectangle(WIDTH/2-75,145,150,7,0xf07878).setOrigin(0,.5).setDepth(6);
    this.tweens.add({targets:this.boss,x:{from:WIDTH/2-92,to:WIDTH/2+92},duration:2400,ease:"Sine.inOut",yoyo:true,repeat:-1,onUpdate:()=>{if(this.boss&&this.boss.body)this.boss.body.updateFromGameObject();if(this.bossEyes&&this.boss)this.bossEyes.setPosition(this.boss.x,this.boss.y-1);if(this.bossHpBack)this.bossHpBack.setPosition(this.boss.x,145);if(this.bossHpBar)this.bossHpBar.setPosition(this.boss.x-75,145);if(this.bossLabel)this.bossLabel.setPosition(this.boss.x,73);}});
    this.balls.forEach(ball=>{if(ball.active)this.physics.add.collider(ball,this.boss,()=>this.hitBoss(ball),null,this);});
    this.bossAttackTimer=this.time.addEvent({delay:2800,callback:()=>this.spawnBossObstacles(),callbackScope:this,loop:true});
    this.launched=true;
    this.balls.forEach(ball=>{if(ball.active)ball.body.setVelocity(BALL_SPEED*.58,-BALL_SPEED*.81);});
    this.showStatus("BOSS APPEARED! BREAK THE BOSS!");
    const flash=this.add.rectangle(WIDTH/2,HEIGHT/2,300,58,0x101323,.92).setStrokeStyle(2,0xf07878).setDepth(10);
    const flashText=this.add.text(WIDTH/2,HEIGHT/2,"BOSS BATTLE!",{fontFamily:"monospace",fontSize:"20px",fontStyle:"bold",color:"#f7d66a"}).setOrigin(.5).setDepth(11);
    this.time.delayedCall(1100,()=>{flash.destroy();flashText.destroy();});
  }
  spawnBossObstacles(){
    if(!this.bossActive||this.ended)return;
    // 通常障害物に加え、低確率で壊すと有利な効果が発動するお助けブロックを出す。
    const maxObstacles=3;
    const activeCount=this.bossObstacles.getChildren().filter(obstacle=>obstacle.active).length;
    const count=Math.min(Phaser.Math.Between(1,2),maxObstacles-activeCount);
    const aidTypes=["life","multiball","addBlocks","pierce","paddle"];
    for(let i=0;i<count;i++){
      const x=Phaser.Math.Between(48,WIDTH-48),y=Phaser.Math.Between(215,315);
      const isAid=Math.random()<0.32;
      const type=isAid?aidTypes[Phaser.Math.Between(0,aidTypes.length-1)]:"barrier";
      const styles={
        barrier:{color:0x78a9f5,label:""},
        life:{color:0xf07878,label:"♥"},
        multiball:{color:0xf7d66a,label:"＋"},
        addBlocks:{color:0xc58b55,label:"▦"},
        pierce:{color:0x78e6f0,label:"P"},
        paddle:{color:0xb69cff,label:"↔"}
      };
      const style=styles[type];
      const obstacle=this.add.rectangle(x,y,36,18,style.color).setStrokeStyle(2,0xffffff,.95).setDepth(3);
      obstacle.type="boss-obstacle";obstacle.aidType=type;
      this.physics.add.existing(obstacle,true);
      this.bossObstacles.add(obstacle);
      if(style.label)obstacle.aidLabel=this.add.text(x,y,style.label,{fontFamily:"monospace",fontSize:"12px",fontStyle:"bold",color:"#151a2d"}).setOrigin(.5).setDepth(4);
      this.time.delayedCall(5000,()=>{if(obstacle.active){if(obstacle.aidLabel)obstacle.aidLabel.destroy();this.bossObstacles.remove(obstacle);obstacle.destroy();}});
    }
    if(count>0)this.showStatus("BOSS SUMMONED BLOCKS!");
  }
  hitBossAidBlock(ball,obstacle){
    if(!obstacle||!obstacle.active||this.ended)return;
    const type=obstacle.aidType;
    if(obstacle.aidLabel)obstacle.aidLabel.destroy();
    this.bossObstacles.remove(obstacle);obstacle.destroy();
    if(type==="life"){
      this.lives=Math.min(9,this.lives+1);this.updateHud();this.showStatus("♥ LIFE +1!");
    }else if(type==="multiball"){
      const source=ball&&ball.active?ball:this.balls.find(b=>b.active);
      if(source&&this.balls.length<8){
        const clone=this.createBall(source.x+5,source.y,true);
        clone.body.setVelocity(-source.body.velocity.x,source.body.velocity.y);
        clone.pierceUntil=source.pierceUntil||0;clone.pierceRemaining=source.pierceRemaining||0;
      }
      this.showStatus("BALL +1!");
    }else if(type==="addBlocks"){
      // 追加ブロックは通常ブロックとして扱い、破壊時に通常スコアを獲得できる。
      for(let i=0;i<4;i++){
        const x=54+i*84,y=190;
        const brick=this.add.rectangle(x,y,28,12,0xc58b55).setStrokeStyle(1,0xf4d4a8).setDepth(2);
        this.physics.add.existing(brick,true);this.bricks.add(brick);
        brick.type="normal";brick.hp=1;brick.maxHp=1;brick.gridRow=-1;brick.gridCol=-1;
      }
      this.showStatus("4 EXTRA BLOCKS!");
    }else if(type==="pierce"){
      this.piercePowerUntil=this.time.now+5000;
      this.balls.forEach(b=>{b.pierceUntil=this.piercePowerUntil;b.setFillStyle(0x78e6f0);});
      this.showStatus("PIERCE! 5 SECONDS");
    }else if(type==="paddle"){
      this.paddleBoostUntil=0;this.paddlePowerupApplied=true;
      this.paddleBaseWidth=Math.max(this.paddleBaseWidth,116);
      this.paddle.setSize(this.paddleBaseWidth,12);this.paddle.body.setSize(this.paddleBaseWidth,12,true);this.paddle.body.updateFromGameObject();
      this.showStatus("WIDE PADDLE! PERMANENT");
    }else{
      this.showStatus("BOSS BLOCK BROKEN!");
    }
  }
  hitBoss(ball){
    if(!this.bossActive||this.ended||!this.boss||!this.boss.active)return;
    const now=this.time.now;
    if(ball.lastBossHitAt&&now-ball.lastBossHitAt<220)return;
    ball.lastBossHitAt=now;
    this.bossHp-=1+this.firePower;
    this.boss.setFillStyle(0xf7d66a);
    this.time.delayedCall(100,()=>{if(this.boss&&this.boss.active)this.boss.setFillStyle(0xa74465);});
    const ratio=Math.max(0,this.bossHp/this.bossMaxHp);
    this.bossHpBar.setDisplaySize(150*ratio,7);
    this.showStatus("BOSS HP "+Math.max(0,this.bossHp)+" / "+this.bossMaxHp);
    if(this.bossHp<=0)this.defeatBoss();
  }
  defeatBoss(){
    if(this.ended)return;
    this.bossActive=false;
    if(this.bossAttackTimer)this.bossAttackTimer.remove(false);
    [this.boss,this.bossEyes,this.bossLabel,this.bossHpBack,this.bossHpBar].forEach(o=>{if(o&&o.active)o.destroy();});
    this.bossObstacles.getChildren().slice().forEach(o=>{if(o.aidLabel)o.aidLabel.destroy();o.destroy();});
    this.add.circle(WIDTH/2,112,68,0xf7d66a,.3).setDepth(4);
    this.time.delayedCall(350,()=>this.stageClear());
    this.showStatus("BOSS DEFEATED!");
  }
  dropPowerup(x,y,type){
    const colors={pierce:0x78e6f0,double:0xf08a3c,multiball:0xf7d66a,life:0xf07878,paddle:0xb69cff};
    const labels={pierce:"P",double:"×2",multiball:"+",life:"+1",paddle:"↔"};
    const item=this.add.rectangle(x,y,22,18,colors[type]).setStrokeStyle(2,0xffffff,.9);
    this.physics.add.existing(item);
    item.body.setAllowGravity(false);item.body.setVelocity(0,105);item.body.setCollideWorldBounds(false);
    item.powerType=type;item.label=this.add.text(x,y,labels[type],{fontFamily:"monospace",fontSize:"10px",fontStyle:"bold",color:"#151a2d"}).setOrigin(.5).setDepth(3);
    this.physics.add.overlap(item,this.paddle,()=>this.collectPowerup(item),null,this);
    this.powerups.push(item);
  }
  collectPowerup(item){
    if(!item.active||this.ended)return;
    const type=item.powerType;item.label.destroy();item.destroy();this.powerups=this.powerups.filter(p=>p.active);
    if(type==="pierce"){
      this.piercePowerUntil=this.time.now+5000;this.balls.forEach(ball=>{ball.pierceUntil=this.piercePowerUntil;ball.setFillStyle(0x78e6f0);});
      this.showStatus("PIERCE! 5 SECONDS");
    }else if(type==="double"){
      const originals=this.balls.filter(ball=>ball.active).slice();
      originals.forEach(source=>{
        if(this.balls.length>=8)return;
        const clone=this.createBall(source.x+5,source.y,true);
        clone.body.setVelocity(-source.body.velocity.x,source.body.velocity.y);
        clone.pierceUntil=source.pierceUntil||0;
        clone.pierceRemaining=source.pierceRemaining||0;
      });
      this.showStatus("BALL x2!");
    }else if(type==="multiball"){
      const source=this.ball&&this.ball.active?this.ball:this.balls[0];
      if(source){for(let i=0;i<2&&this.balls.length<6;i++){const clone=this.createBall(source.x,source.y,true);const v=source.body.velocity;clone.body.setVelocity(v.x*(i===0?-.85:.85),v.y);clone.pierceUntil=source.pierceUntil||0;}}
      this.showStatus("MULTI BALL!");
    }else if(type==="life"){
      this.lives=Math.min(9,this.lives+1);this.updateHud();this.showStatus("1 UP!");
    }else if(type==="paddle"){
      this.paddleBoostUntil=0;this.paddlePowerupApplied=true;this.paddleBaseWidth=Math.max(this.paddleBaseWidth,116);this.paddle.setSize(this.paddleBaseWidth,12);this.paddle.body.setSize(this.paddleBaseWidth,12,true);this.paddle.body.updateFromGameObject();this.showStatus("WIDE PADDLE! PERMANENT");
    }
  }
  stageClear(){
    if(this.ended)return;
    this.ended=true;
    this.clearComplete=true;
    this.balls.forEach(ball=>ball.body.setVelocity(0,0));
    const firstClear=!saveData.cleared.includes(this.stageNumber);
    const scoreCoins=Math.floor(this.score/50);
    const firstClearBonus=firstClear?(this.stageNumber%10===0?900:300):0;
    const totalReward=scoreCoins+firstClearBonus;
    saveData.coins+=totalReward;
    if(firstClear)saveData.cleared.push(this.stageNumber);
    if(firstClear&&this.stageNumber===10&&!saveData.unlockedGimmicks.includes("maze"))saveData.unlockedGimmicks.push("maze");
    if(firstClear&&this.stageNumber===20&&!saveData.unlockedGimmicks.includes("ironGate"))saveData.unlockedGimmicks.push("ironGate");
    if(firstClear&&this.stageNumber===30&&!saveData.unlockedGimmicks.includes("movingBlocks"))saveData.unlockedGimmicks.push("movingBlocks");
    if(firstClear&&this.stageNumber===40&&!saveData.unlockedGimmicks.includes("warpGates"))saveData.unlockedGimmicks.push("warpGates");
    selectedStage=getNextStageNumber();
    selectedStagePage=selectedStage>50?2:1;
    persist();
    renderMeta();
    this.showClearScreen({score:this.score,scoreCoins,firstClearBonus,totalReward,firstClear});
    if(window.retroBreakerShowGameMonetizeBanner)window.retroBreakerShowGameMonetizeBanner();
    this.showStatus("STAGE CLEAR!");
  }
  showClearScreen(result){
    const panel=this.add.rectangle(WIDTH/2,HEIGHT/2,316,270,0x101323,.97).setStrokeStyle(3,0x78e6d0).setDepth(20);
    const topLine=this.add.rectangle(WIDTH/2,HEIGHT/2-119,280,3,0xf7d66a).setDepth(21);
    const title=this.add.text(WIDTH/2,HEIGHT/2-96,"STAGE CLEAR!",{
      fontFamily:"monospace",fontSize:"25px",fontStyle:"bold",color:"#f7d66a",
      stroke:"#a74465",strokeThickness:3
    }).setOrigin(.5).setDepth(21);
    const stage=this.add.text(WIDTH/2,HEIGHT/2-64,"STAGE "+String(this.stageNumber).padStart(2,"0")+(this.stageNumber%10===0?"  ★ BOSS":""),{
      fontFamily:"monospace",fontSize:"11px",fontStyle:"bold",color:"#78e6d0"
    }).setOrigin(.5).setDepth(21);
    const scoreLabel=this.add.text(WIDTH/2-125,HEIGHT/2-25,"FINAL SCORE",{
      fontFamily:"monospace",fontSize:"10px",color:"#aab2d1"
    }).setOrigin(0,.5).setDepth(21);
    const scoreValue=this.add.text(WIDTH/2+125,HEIGHT/2-25,String(result.score).padStart(6,"0"),{
      fontFamily:"monospace",fontSize:"13px",fontStyle:"bold",color:"#ffffff"
    }).setOrigin(1,.5).setDepth(21);
    const scoreReward=this.add.text(WIDTH/2-125,HEIGHT/2+8,"SCORE REWARD",{
      fontFamily:"monospace",fontSize:"10px",color:"#aab2d1"
    }).setOrigin(0,.5).setDepth(21);
    const scoreCoins=this.add.text(WIDTH/2+125,HEIGHT/2+8,"+"+result.scoreCoins+" COIN",{
      fontFamily:"monospace",fontSize:"12px",fontStyle:"bold",color:"#f7d66a"
    }).setOrigin(1,.5).setDepth(21);
    const bonusLabel=this.add.text(WIDTH/2-125,HEIGHT/2+39,result.firstClear?"FIRST CLEAR BONUS":"FIRST CLEAR BONUS",{
      fontFamily:"monospace",fontSize:"9px",color:"#aab2d1"
    }).setOrigin(0,.5).setDepth(21);
    const bonusValue=this.add.text(WIDTH/2+125,HEIGHT/2+39,result.firstClearBonus>0?"+"+result.firstClearBonus+" COIN":"0 COIN",{
      fontFamily:"monospace",fontSize:"12px",fontStyle:"bold",color:result.firstClearBonus>0?"#78e6d0":"#8992b3"
    }).setOrigin(1,.5).setDepth(21);
    const divider=this.add.rectangle(WIDTH/2,HEIGHT/2+62,260,1,0x596184).setDepth(21);
    const totalLabel=this.add.text(WIDTH/2-125,HEIGHT/2+85,"TOTAL REWARD",{
      fontFamily:"monospace",fontSize:"11px",fontStyle:"bold",color:"#ffffff"
    }).setOrigin(0,.5).setDepth(21);
    const totalValue=this.add.text(WIDTH/2+125,HEIGHT/2+85,"+"+result.totalReward+" COIN",{
      fontFamily:"monospace",fontSize:"17px",fontStyle:"bold",color:"#f7d66a"
    }).setOrigin(1,.5).setDepth(21);
    const note=this.add.text(WIDTH/2,HEIGHT/2+119,result.firstClear?(this.stageNumber%10===0?"BOSS FIRST CLEAR +900!":"FIRST CLEAR +300!"):"REPEAT CLEAR  •  SCORE REWARD ONLY",{
      fontFamily:"monospace",fontSize:"8px",color:"#78e6d0"
    }).setOrigin(.5).setDepth(21);
    const continueText=this.add.text(WIDTH/2,HEIGHT/2+148,"TAP TO CONTINUE ▶",{
      fontFamily:"monospace",fontSize:"10px",fontStyle:"bold",color:"#ffffff"
    }).setOrigin(.5).setDepth(21);
    this.tweens.add({targets:continueText,alpha:.35,duration:650,yoyo:true,repeat:-1});
    this.clearScreenObjects=[panel,topLine,title,stage,scoreLabel,scoreValue,scoreReward,scoreCoins,bonusLabel,bonusValue,divider,totalLabel,totalValue,note,continueText];
  }
  loseLife(){
    if(this.ended||!this.launched)return;
    this.lives--;this.updateHud();
    if(this.lives<=0){
      this.ended=true;
      this.balls.forEach(b=>b.body.setVelocity(0,0));
      this.showGameOverOptions();
      this.showStatus("GAME OVER");
      return;
    }
    this.launched=false;this.balls.forEach(b=>{if(b!==this.ball)b.destroy();});
    this.balls=[this.ball];this.ball.body.setVelocity(0,0);this.paddle.x=WIDTH/2;this.paddle.body.updateFromGameObject();
    this.ball.setPosition(this.paddle.x,this.paddle.y-16);this.ball.body.reset(this.ball.x,this.ball.y);this.showStatus("TAP TO CONTINUE");
  }
  showGameOverOptions(){
    if(this.gameOverOverlay)this.gameOverOverlay.remove();
    const overlay=document.createElement("div");
    overlay.className="gameover-overlay";
    const panel=document.createElement("section");
    panel.className="gameover-dialog";
    panel.innerHTML='<div class="gameover-kicker">GAME OVER</div><h2>コンティニューする？</h2><p>100コインを使うか、動画広告を見て復帰できるよ。復帰後のライフは3になるよ。</p><button type="button" class="revive-coin">100コインで復帰</button><button type="button" class="revive-ad" disabled>動画広告で復帰（準備中）</button><button type="button" class="give-up">あきらめる</button><small class="gameover-balance"></small>';
    overlay.appendChild(panel);
    const coinButton=panel.querySelector(".revive-coin");
    const adButton=panel.querySelector(".revive-ad");
    const balance=panel.querySelector(".gameover-balance");
    const updateOptions=()=>{
      balance.textContent="所持コイン："+saveData.coins.toLocaleString("ja-JP")+"枚";
      coinButton.disabled=saveData.coins<100;
      coinButton.textContent=saveData.coins<100?"コイン不足（100枚必要）":"100コインで復帰";
      adButton.textContent="動画広告で復帰（広告連携後）";
    };
    updateOptions();
    coinButton.addEventListener("click",()=>{
      if(saveData.coins<100)return;
      saveData.coins-=100;
      persist();
      this.resumeAfterRevive();
    });
    adButton.addEventListener("click",()=>{
      // 広告SDK未連携のため、視聴完了を偽装せず利用可能時期を案内する。
      adButton.textContent="広告サービス連携後に利用できるよ";
    });
    panel.querySelector(".give-up").addEventListener("click",()=>{
      overlay.remove();this.gameOverOverlay=null;
      this.scene.restart({stage:this.stageNumber});
    });
    document.body.appendChild(overlay);
    this.gameOverOverlay=overlay;
    if(window.retroBreakerShowGameMonetizeBanner)window.retroBreakerShowGameMonetizeBanner();
  }
  resumeAfterRevive(){
    if(this.gameOverOverlay){this.gameOverOverlay.remove();this.gameOverOverlay=null;}
    this.ended=false;
    this.lives=3;
    this.launched=false;
    this.powerups.forEach(item=>{if(item.label&&item.label.active)item.label.destroy();if(item.active)item.destroy();});
    this.powerups=[];
    this.balls.forEach(ball=>{if(ball.active)ball.destroy();});
    this.balls=[];
    this.paddle.x=WIDTH/2;
    this.paddle.body.updateFromGameObject();
    this.ball=this.createBall(this.paddle.x,this.paddle.y-16,false);
    this.updateHud();
    this.showStatus("REVIVED!  •  TAP TO START");
  }
  showCenterMessage(title,subtitle){
    this.add.rectangle(WIDTH/2,HEIGHT/2,300,96,0x101323,.94).setStrokeStyle(2,0x78e6d0).setDepth(10);
    this.add.text(WIDTH/2,HEIGHT/2-14,title,{fontFamily:"monospace",fontSize:"22px",fontStyle:"bold",color:"#f7d66a"}).setOrigin(.5).setDepth(11);
    this.add.text(WIDTH/2,HEIGHT/2+18,subtitle,{fontFamily:"monospace",fontSize:"9px",color:"#c3c9df"}).setOrigin(.5).setDepth(11);
  }
  updateHud(){ui.score.textContent=String(this.score).padStart(6,"0");ui.lives.textContent="♥".repeat(Math.max(0,this.lives));ui.lives.setAttribute("aria-label",this.lives+" lives");}
  showStatus(message){ui.status.textContent=message;}
  stabilizeBallTrajectory(ball){
    if(!ball.active||!ball.body||ball.body.speed<5)return;
    const velocity=ball.body.velocity;
    const speed=velocity.length();
    // 水平方向に近すぎる軌道を避け、必ず一定量は上下に進ませる。
    const minVerticalSpeed=BALL_SPEED*0.24;
    if(Math.abs(velocity.y)<minVerticalSpeed){
      const verticalSign=velocity.y===0?(ball.antiLoopVerticalSign||-1):Math.sign(velocity.y);
      const vy=verticalSign*minVerticalSpeed;
      const vx=Math.sign(velocity.x||1)*Math.sqrt(Math.max(0,speed*speed-vy*vy));
      velocity.set(vx,vy);
      ball.body.setVelocity(vx,vy);
    }
    // 一定時間後にほぼ同じ場所へ戻っている場合は、反射ループと判断して軌道を少し変える。
    if(ball.antiLoopSampleAt===undefined){
      ball.antiLoopSampleAt=this.time.now;
      ball.antiLoopSampleX=ball.x;
      ball.antiLoopSampleY=ball.y;
      return;
    }
    if(this.time.now-ball.antiLoopSampleAt<2200)return;
    const dx=ball.x-ball.antiLoopSampleX;
    const dy=ball.y-ball.antiLoopSampleY;
    if(dx*dx+dy*dy<42*42){
      const current=ball.body.velocity;
      const currentSpeed=Math.max(BALL_SPEED,current.length());
      const verticalSign=Math.sign(current.y)||ball.antiLoopVerticalSign||-1;
      const horizontalSign=-(Math.sign(current.x)||1);
      const vy=verticalSign*currentSpeed*0.42;
      const vx=horizontalSign*currentSpeed*Math.sqrt(1-0.42*0.42);
      ball.body.setVelocity(vx,vy);
      ball.antiLoopVerticalSign=-verticalSign;
      ball.antiLoopSampleAt=this.time.now;
      ball.antiLoopSampleX=ball.x;
      ball.antiLoopSampleY=ball.y;
      return;
    }
    ball.antiLoopSampleAt=this.time.now;
    ball.antiLoopSampleX=ball.x;
    ball.antiLoopSampleY=ball.y;
  }
  update(){
    const piercingColorActive=this.time.now<(this.piercePowerUntil||0);
    this.balls.forEach(ball=>{if(ball.active)ball.setFillStyle(piercingColorActive?0x78e6f0:0xffe28a);});
    if(this.paddleBoostUntil&&this.time.now>=this.paddleBoostUntil){
      this.paddleBoostUntil=0;this.paddle.setSize(this.paddleBaseWidth,12);this.paddle.body.setSize(this.paddleBaseWidth,12,true);this.paddle.body.updateFromGameObject();
    }
    this.powerups.slice().forEach(item=>{
      if(item.active){
        // 落下アイテムの効果記号を本体に追従させる。
        if(item.label&&item.label.active)item.label.setPosition(item.x,item.y);
        if(item.y>HEIGHT+20){if(item.label&&item.label.active)item.label.destroy();item.destroy();}
      }
    });
    this.powerups=this.powerups.filter(item=>item.active);
    if(!this.launched||this.ended)return;
    // 発射直後に物理エンジン側の速度が反映されない場合の保険。
    // 通常移動が始まった後は介入せず、ボス演出中も対象外にする。
    if(!this.bossActive&&this.launchVelocityWatchUntil&&this.time.now<=this.launchVelocityWatchUntil&&this.time.now>=this.nextLaunchVelocityCheckAt){
      const primary=this.ball;
      if(primary&&primary.active&&primary.body&&primary.body.speed<5){
        this.physics.world.resume();
        primary.body.enable=true;
        primary.body.moves=true;
        primary.body.setVelocity(BALL_SPEED*.58,-BALL_SPEED*.81);
        this.nextLaunchVelocityCheckAt=this.time.now+250;
      }else{
        this.launchVelocityWatchUntil=0;
      }
    }else if(this.time.now>this.launchVelocityWatchUntil){
      this.launchVelocityWatchUntil=0;
    }
    this.balls.slice().forEach(ball=>{
      if(!ball.active)return;
      this.stabilizeBallTrajectory(ball);
      if(ball.y>HEIGHT+12){ball.destroy();this.balls=this.balls.filter(b=>b!==ball);}
    });
    if(this.balls.length===0){this.ball=this.createBall(this.paddle.x,this.paddle.y-16,false);this.loseLife();}
  }
}

new Phaser.Game({
  type:Phaser.AUTO,parent:"game",width:WIDTH,height:HEIGHT,backgroundColor:"#151a2d",
  scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},
  physics:{default:"arcade",arcade:{debug:false}},
  input:{activePointers:2},scene:[BreakerScene]
});