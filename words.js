/* 커뮤니티 거친 말 막기
   글·댓글·이름 꾸밈말을 올리기 전에 화면에서 한 번 걸러 준다.
   모든 변형을 잡지는 못한다. 빠져나간 글은 신고와 관리자 삭제가 뒤를 받친다.
   운동·건강 글에 흔한 말(다시 발뒤꿈치, 영희 씨 발목, 꼭꼭 씹어, 새끼손가락, 당뇨병 신경…)을
   막지 않도록, 걸리는 낱말의 앞뒤 글자를 보고 판단한다.
   쓰는 법: cmBadWord("글") → 걸린 부분(문자열) 또는 null */
(function(){
"use strict";
var J="[^가-힣a-z\\s]{0,3}"; /* 글자 사이에 끼워 넣은 숫자·기호·낱자. 띄어쓰기는 낱말 경계로 본다 */
function isH(ch){return ch>="가"&&ch<="힣"}

/* 먼저 가려 두는 말: 욕과 글자가 겹치지만 뜻이 다른 말 */
var SAFE=[/시발(점|역|택시|자동차|지)/g,/시바(견|\s?이누|스)/g,/슈발리에/g,/까지랄까/g,/무지개\s?같/g,/개같이\s?벌/g,
  /새끼\s?(손가락|발가락|손톱|발톱|줄)/g,/(고양이|강아지|송아지|망아지|병아리|토끼|돼지)\s?새끼(?!야)/g,/(^|[^가-힣])(개|소|말|닭)\s새끼(?!야)/g,
  /새끼\s?(고양이|강아지|돼지|토끼|오리|사자|호랑이|곰)/g,/등신대/g,/짱\s?개운/g,/맘\s?(충분|충전|충족|충격|충실|충돌|충만)/g,
  /수박씨|호박씨|해바라기씨|포도씨|참깨씨/g];

/* 그대로 막는 말(앞뒤를 볼 필요가 없는 것) */
var PLAIN=[
  /(씨|시)부(랄|럴)|씨불알|씨방새|씨뱅이?|씨댕|씨뎅|씹할|씹팔/,
  new RegExp("(븅|빙|뱅|벙)"+J+"신"),
  new RegExp("(지|쥐)"+J+"랄"),
  /좆|좃|죶|졷|좇(같|까|나|도)|ㅈ같/,
  /줜나|조낸/,
  new RegExp("개"+J+"새"+J+"끼|개새기|개새키|개색기|개색끼|개색히|개세끼|개쉐이|개쉑|개샛기"),
  /(^|[^가-힣])(이|그|저|요|이런|저런|그런|미친|나쁜|못된)\s?새끼/,
  /새끼(들아|야(?![가-힣]))/,
  /썅|쌍(놈|년)|씹(새|년|놈|창|것|쌔|덕)|미친(놈|년|새끼)|걸레년|화냥년|창녀|창놈/,
  /입\s?닥(쳐|치)|닥쳐라/,
  /뒈(져|지|질)|뒤져라|뒤질래/,
  /엿\s?먹어라|엿이나\s?먹/,
  /섹스|쎅스|섹쓰|딸딸이|원나잇/,
  /틀딱|한남충|김치녀|된장녀|쪽바리|쪽발이|깜둥이|찐따|또라이/,
  /뻐큐|뻑큐|퍽큐|퍼큐|빠큐/,
  /(^|[^0-9])18\s?(놈|새끼|넘)/,
  /\b(fuck\w*|shit(s|ty|ted|ting)?|bitch(es|y)?|asshole\w*|bastard\w*|motherf\w*|cunts?)\b/,
  /\b(tlqkf|ssibal|sibal|shibal|qudtls|wlfkf|whssk|rotorl)\b/,
  /[ㄱ-ㅎ]*(ㅅㅂ|ㅆㅂ|ㅂㅅ|ㅈㄹ|ㅈㄴ|ㄲㅈ)[ㄱ-ㅎ]*/,
  /(^|\s)ㅗ+(?=$|\s)/
];

/* 앞뒤를 보고 막는 말.
   start   낱말 첫머리일 때만 막는다(앞에 한글·숫자가 붙어 있으면 막지 않는다)
   okStart 첫머리라도 뒤가 이렇게 이어지면 막지 않는다
   okMid   앞에 한글·숫자가 붙어 있을 때, 뒤가 이렇게 이어지면 막지 않는다
   needMid 앞에 한글·숫자가 붙어 있을 때, 뒤가 이렇게 이어질 때만 막는다 */
var NEXT_BAD=/^(놈|년|새끼|새기|새키|색기|색히|세끼|것|넘|롬|련)/;
var NEXT_END=/^($|[^가-힣a-z0-9]|놈|년|새끼|새기|것|넘)/;
var AFTER_BAL=/^(목|바닥|가락|톱|등|뒤|끝|표|언|견|전|생|달|송|급|행|음|걸|길|을|이|은|도|에|로|만|과|와|의|까지|부터|라내)/; /* ○○씨 발목, 발표, 발이 … */
var AFTER_PAL=/^(꿈|뚝|목|굽|다리|운동|힘|근육|을|이|은|도|에|로|만|과|와|의|씨름|십|순|월|일|걸이|자|찌)/;            /* ○○씨 팔꿈치, 팔을 … */
var AFTER_PPAL=/^(리|래|강|간|갛|대|아|았|랫)/;                                                                   /* ○○씨 빨리 … */
var AFTER_SIN=/^(호|경|청|약|체|장|부|규|고|속|뢰|진|생|문|발|세|기|중|선|음|념|앙|분|용|제|입|랑)/;               /* 당뇨병 신경, 질병 신고 … */
var CTX=[
  ["씨"+J+"발",{okMid:AFTER_BAL}],
  ["시"+J+"발",{okStart:/^(음)/,needMid:NEXT_BAD}],
  ["씨"+J+"팔",{okMid:AFTER_PAL}],
  ["시"+J+"팔",{needMid:NEXT_BAD}],
  ["(씨|시)"+J+"빨",{okMid:AFTER_PPAL}],
  ["(씨|시|쓰|씌|쒸)"+J+"벌",{needMid:NEXT_BAD}],
  ["(쓰|씌|쒸|슈)"+J+"발",{needMid:NEXT_BAD}],
  ["씨"+J+"바",{needMid:NEXT_END}],
  ["시"+J+"바",{start:true,okStart:/^(신|타)/}],
  ["병"+J+"신",{okStart:/^경/,okMid:AFTER_SIN}],
  ["존"+J+"나",{needMid:/^($|[^가-힣a-z0-9])/}],
  ["개(자식|돼지|쓰레기|년|놈)",{start:true}],
  ["개같(은|네|다|아|애)",{start:true}],
  ["아가리",{start:true}],
  ["야(동|설)",{start:true}],
  ["등신",{start:true}],
  ["짱(깨|개)",{}],
  ["맘충",{}],
  ["쉣",{start:true,okStart:/^[가-힣]/}]
];
CTX.forEach(function(r){r[0]=new RegExp(r[0],"g")});

window.cmBadWord=function(text){
  /* 전각 영문·숫자는 보통 글자로 바꾼다(낱자 ㅅㅂ 같은 것은 그대로 두어야 하므로 NFKC는 쓰지 않는다) */
  var t=String(text||"").normalize("NFC").replace(/[\uff01-\uff5e]/g,function(c){return String.fromCharCode(c.charCodeAt(0)-0xfee0)}).toLowerCase().replace(/[\u200b-\u200d\ufeff]/g,""),i,m,r,o,prev,next,att,bad;
  SAFE.forEach(function(re){t=t.replace(re,function(s){return s.replace(/\S/g," ")})});
  for(i=0;i<PLAIN.length;i++){m=PLAIN[i].exec(t);if(m)return m[0].trim()}
  for(i=0;i<CTX.length;i++){
    r=CTX[i];o=r[1];r[0].lastIndex=0;
    while((m=r[0].exec(t))){
      prev=t.charAt(m.index-1);next=t.slice(m.index+m[0].length);att=isH(prev)||/[0-9]/.test(prev);
      if(!att)bad=!(o.okStart&&o.okStart.test(next));
      else if(o.start)bad=false;
      else if(o.needMid)bad=o.needMid.test(next);
      else bad=!(o.okMid&&o.okMid.test(next));
      if(bad)return m[0];
    }
  }
  return null;
};
})();
