/* 운동 자료실 커뮤니티
   - 참여 코드(한 사람에 하나)로 들어온다. 이름은 센터가 코드에 등록한 실명, 뒤 꾸밈말만 본인이 정한다.
   - 게시판 방식: 목록에는 제목만 보이고, 누르면 글 화면에서 내용·사진·응원·댓글이 보인다.
   - 저장: Firebase(Firestore + 익명 로그인). 화면에 들어가는 설정값은 비밀번호가 아니다.
   - 사진은 운동 인증에서만, 올리기 전에 작게 줄여 저장한다.
   - 거친 말은 올리기 전에 words.js(cmBadWord)로 한 번 거른다.
   - 누가 무엇을 할 수 있는지는 Firebase 보안 규칙(firestore.rules)이 정한다. 이 파일의 검사는 화면 편의용이다. */
(function(){
"use strict";
var CFG={apiKey:"AIzaSyD1G9rrx-bpBptXWTNbumcy9AJwK9zPqdw",authDomain:"exercise-portal.firebaseapp.com",projectId:"exercise-portal",storageBucket:"exercise-portal.firebasestorage.app",messagingSenderId:"518311633045",appId:"1:518311633045:web:4155cc8585d3669b453b9c"};
var SDK="https://www.gstatic.com/firebasejs/10.12.2/";
var CM_ON=true;  /* 모든 방문자에게 커뮤니티 입구를 보인다(2026-12-30 공개). false로 바꾸면 주소 끝에 ?community=1 을 붙였을 때만 보인다 */
var PAGE=40;     /* 운동 인증 목록을 한 번에 불러오는 글 수 */
var root=document.getElementById("cm"),sideBtn=document.getElementById("tab-cm"),headBtn=document.getElementById("cm-open");
if(!root||!sideBtn)return;
var C=window.CENTER||{tel:"031-931-4112",hours:"평일 오전 8시~오후 5시",addr:"경기 고양시 일산동구 일산로 135번길 4, 후앙프라자 3층"};
var badWord=window.cmBadWord||function(){return null};

/* 입구(머리줄 버튼, 오른쪽 세로 탭) 보이기 */
if(CM_ON||/[?&]community=1/.test(location.search)){
  sideBtn.hidden=false;
  if(headBtn){headBtn.hidden=false;if(headBtn.parentNode)headBtn.parentNode.classList.add("has-cm")}
}
/* 머리줄 버튼 글자: 들어와 있으면 '커뮤니티', 아니면 '로그인 및 커뮤니티'. 이름은 기기에 적어 두지 않고 들어왔다는 표시만 남긴다 */
function headState(inn,save){
  if(headBtn){var s=headBtn.querySelector(".cm-open-t");if(s)s.textContent=inn?"커뮤니티":"로그인 및 커뮤니티";headBtn.classList.toggle("in",!!inn)}
  if(save){try{if(inn)localStorage.setItem("cm-in","1");else localStorage.removeItem("cm-in")}catch(e){}}
}
try{headState(!!localStorage.getItem("cm-in"),false)}catch(e){}
/* 새로 고침 뒤에 예전 '글 화면' 기록이 남아 있으면 지운다(뒤로 갈 때 엉뚱한 글이 열리지 않게) */
try{if(history.state&&history.state.cmv)history.replaceState(null,"")}catch(e){}

/* ---------- 작은 도구 ---------- */
function el(tag,props,kids){var e=document.createElement(tag),k;if(props)for(k in props){if(k==="text")e.textContent=props[k];else if(k==="on")for(var ev in props.on)e.addEventListener(ev,props.on[ev]);else e.setAttribute(k,props[k])}(kids||[]).forEach(function(c){if(c)e.appendChild(typeof c==="string"?document.createTextNode(c):c)});return e}
var NS="http://www.w3.org/2000/svg";
var IC={megaphone:["M3 10v4h3l7 4V6l-7 4H3z","M17 9.5a3.5 3.5 0 010 5"],chat:["M4 5h16v11H10l-5 4v-4H4z"],stamp:["M12 21a9 9 0 100-18 9 9 0 000 18z","M8 12.5l3 3 5-6"],
  tools:["M4 7h9","M17 7h3","M4 17h3","M11 17h9","M15 4.5v5","M9 14.5v5"],
  pen:["M4 20h4L19 9l-4-4L4 16v4z","M13 7l4 4"],camera:["M4 8h3.5L9 6h6l1.5 2H20v11H4z","M12 16.5a3 3 0 100-6 3 3 0 000 6z"],back:["M15 5l-7 7 7 7"],
  refresh:["M19 12a7 7 0 11-2.05-4.95","M19 4v4h-4"],info:["M12 21a9 9 0 100-18 9 9 0 000 18z","M12 11v6","M12 7.5v.5"],
  phone:["M6 3h4l1.5 5-2.5 1.5a11 11 0 005.5 5.5L16 12.5l5 1.5v4a2 2 0 01-2 2C10.7 20 4 13.3 4 5a2 2 0 012-2z"],
  pin:["M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z","M12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z"]};
function icon(name,cls){var s=document.createElementNS(NS,"svg");s.setAttribute("viewBox","0 0 24 24");s.setAttribute("class","cm-ic"+(cls?" "+cls:""));s.setAttribute("aria-hidden","true");(IC[name]||[]).forEach(function(d){var p=document.createElementNS(NS,"path");p.setAttribute("d",d);s.appendChild(p)});return s}
/* 운동 도장: 가장자리가 올록볼록한 도장 모양 */
var ROSE=(function(){var n=12,d="",i,a0,a1,am,p=function(r,a){return(50+r*Math.cos(a)).toFixed(1)+" "+(50+r*Math.sin(a)).toFixed(1)};for(i=0;i<n;i++){a0=2*Math.PI*i/n;a1=2*Math.PI*(i+1)/n;am=(a0+a1)/2;d+=(i?"":"M"+p(41,a0))+"Q"+p(57,am)+" "+p(41,a1)}return d+"Z"})();
function stampMark(){
  var s=document.createElementNS(NS,"svg"),a=document.createElementNS(NS,"path"),c=document.createElementNS(NS,"circle"),k=document.createElementNS(NS,"path");
  s.setAttribute("viewBox","0 0 100 100");s.setAttribute("class","cm-stamp");s.setAttribute("aria-hidden","true");
  a.setAttribute("d",ROSE);a.setAttribute("class","cm-stamp-a");c.setAttribute("cx","50");c.setAttribute("cy","50");c.setAttribute("r","31");c.setAttribute("class","cm-stamp-c");
  k.setAttribute("d","M35 51l11 11 20-24");k.setAttribute("class","cm-stamp-k");s.appendChild(a);s.appendChild(c);s.appendChild(k);return s;
}
function pad(n){return("0"+n).slice(-2)}
function fmt(ms){if(!ms)return"방금";var d=new Date(ms);return(d.getMonth()+1)+"월 "+d.getDate()+"일 "+pad(d.getHours())+":"+pad(d.getMinutes())}
function fmtRow(ms){if(!ms)return"방금";var d=new Date(ms);return d.toDateString()===new Date().toDateString()?"오늘 "+pad(d.getHours())+":"+pad(d.getMinutes()):(d.getMonth()+1)+"월 "+d.getDate()+"일"}
function dayKey(d){return d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate()}
function shown(p){return p.name+(p.deco?" "+p.deco:"")}
function clip(s,n){var a=Array.from(String(s||""));return a.length>n?a.slice(0,n).join("")+"…":a.join("")}
function titleOf(p){if(p.title)return p.title;var t=String(p.text||"").trim().split("\n")[0];return t?clip(t,40):p.type==="cert"?"오늘 운동했어요!":"(제목 없음)"}
var ALPHA="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function rnd(n){var a=new Uint32Array(n),s="";crypto.getRandomValues(a);for(var i=0;i<n;i++)s+=ALPHA[a[i]%ALPHA.length];return s}
function normCode(s){return String(s||"").toUpperCase().replace(/[^A-Z0-9]/g,"")}
/* 이름 동그라미: 이름 끝 두 글자, 사람마다 정해진 색 */
function avatar(p,cls){var a=Array.from(String(p.name||"").replace(/\s/g,"")),h=0,i,s=String(p.mid||p.name||"");for(i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;
  return el("span",{"class":"cm-av c"+(h%8)+(cls?" "+cls:""),"aria-hidden":"true",text:(a.length>=3?a.slice(-2):a).join("")})}

/* ---------- 저장소: Firebase ---------- */
function fireDB(){
  var F=null,db,auth,me=null;
  function load(){
    if(F)return Promise.resolve();
    return Promise.all([import(SDK+"firebase-app.js"),import(SDK+"firebase-auth.js"),import(SDK+"firebase-firestore.js")]).then(function(m){
      F=Object.assign({},m[1],m[2]);var app=m[0].initializeApp(CFG);auth=F.getAuth(app);db=F.getFirestore(app);return auth.authStateReady();
    });
  }
  function ms(t){return t&&t.toMillis?t.toMillis():0}
  function post(d){var x=d.data();return{id:d.id,mid:x.mid,name:x.name,deco:x.deco||"",type:x.type,title:x.title||"",text:x.text||"",hasPhoto:!!x.hasPhoto,likes:x.likes||[],nc:x.nc||0,reported:!!x.reported,at:ms(x.at),edited:ms(x.editedAt)}}
  function where(field,value){return F.getDocs(F.query(F.collection(db,"posts"),F.where(field,"==",value))).then(function(s){return s.docs.map(post)})}
  function readMe(){
    var u=auth.currentUser;if(!u)return Promise.resolve(null);
    return F.getDoc(F.doc(db,"users",u.uid)).then(function(s){
      if(!s.exists())return null;var code=s.data().code;
      return F.getDoc(F.doc(db,"codes",code)).then(function(c){
        if(!c.exists())return null;var x=c.data();if(x.uid!==u.uid||x.disabled===true)return null;
        return{code:code,mid:x.mid,name:x.name,deco:x.deco||"",role:x.role==="admin"?"admin":"member"};
      });
    });
  }
  return{
    init:function(){return load().then(readMe).then(function(m){me=m;return m})},
    join:function(code){
      return load().then(function(){return auth.currentUser?null:F.signInAnonymously(auth)}).then(function(){
        return F.getDoc(F.doc(db,"codes",code));
      }).then(function(c){
        if(!c.exists())throw new Error("nocode");if(c.data().disabled===true)throw new Error("disabled");
        var uid=auth.currentUser.uid;
        return F.updateDoc(F.doc(db,"codes",code),{uid:uid}).then(function(){return F.setDoc(F.doc(db,"users",uid),{code:code})});
      }).then(readMe).then(function(m){if(!m)throw new Error("nocode");me=m;return m});
    },
    setDeco:function(deco){return F.updateDoc(F.doc(db,"codes",me.code),{uid:auth.currentUser.uid,deco:deco}).then(function(){me.deco=deco})},
    leave:function(){var u=auth.currentUser;me=null;return (u?F.deleteDoc(F.doc(db,"users",u.uid)).catch(function(){}):Promise.resolve()).then(function(){return F.signOut(auth)})},
    /* 최근 글부터 PAGE개씩(모든 종류가 섞여 있다). after에 앞 장의 마지막 글을 넘기면 그다음 장을 준다 */
    posts:function(after){
      var q=[F.collection(db,"posts"),F.orderBy("at","desc")];if(after)q.push(F.startAfter(after));q.push(F.limit(PAGE));
      return F.getDocs(F.query.apply(null,q)).then(function(s){return{items:s.docs.map(post),cursor:s.docs.length?s.docs[s.docs.length-1]:(after||null),end:s.docs.length<PAGE}});
    },
    byType:function(type){return where("type",type)},   /* 그 종류의 글 전부(공지·이야기처럼 많지 않은 것에 쓴다) */
    mine:function(){return where("mid",me.mid)},        /* 내가 쓴 글 전부(도장판과 인증 횟수에 쓴다) */
    reported:function(){return where("reported",true)}, /* 신고된 글 전부(관리자) */
    addPost:function(p){
      var ref=F.doc(F.collection(db,"posts"));
      var first=p.photo?F.setDoc(F.doc(db,"photos",ref.id),{mid:me.mid,data:p.photo}):Promise.resolve();
      return first.then(function(){return F.setDoc(ref,{mid:me.mid,name:me.name,deco:me.deco,type:p.type,title:p.title||"",text:p.text,hasPhoto:!!p.photo,likes:[],nc:0,reported:false,at:F.serverTimestamp()})}).then(function(){return ref.id});
    },
    /* 내가 쓴 글 수정: 제목과 내용만 바꾼다(사진, 응원, 댓글은 그대로) */
    editPost:function(id,p){return F.updateDoc(F.doc(db,"posts",id),{title:p.title||"",text:p.text,editedAt:F.serverTimestamp()})},
    photo:function(id){return F.getDoc(F.doc(db,"photos",id)).then(function(s){return s.exists()?s.data().data:null})},
    delPost:function(id){return F.deleteDoc(F.doc(db,"posts",id)).then(function(){return F.deleteDoc(F.doc(db,"photos",id)).catch(function(){})})},
    like:function(id,on){return F.updateDoc(F.doc(db,"posts",id),{likes:on?F.arrayUnion(me.mid):F.arrayRemove(me.mid)})},
    report:function(id,on){return F.updateDoc(F.doc(db,"posts",id),{reported:!!on})},
    comments:function(id){return F.getDocs(F.query(F.collection(db,"posts",id,"comments"),F.orderBy("at","asc"))).then(function(s){return s.docs.map(function(d){var x=d.data();return{id:d.id,mid:x.mid,name:x.name,deco:x.deco||"",text:x.text,at:ms(x.at)}})})},
    addComment:function(id,text){return F.addDoc(F.collection(db,"posts",id,"comments"),{mid:me.mid,name:me.name,deco:me.deco,text:text,at:F.serverTimestamp()}).then(function(){return F.updateDoc(F.doc(db,"posts",id),{nc:F.increment(1)})})},
    delComment:function(id,cid){return F.deleteDoc(F.doc(db,"posts",id,"comments",cid)).then(function(){return F.updateDoc(F.doc(db,"posts",id),{nc:F.increment(-1)})})},
    codes:function(){return F.getDocs(F.collection(db,"codes")).then(function(s){return s.docs.map(function(d){var x=d.data();return{code:d.id,mid:x.mid,name:x.name,role:x.role||"member",used:!!x.uid,disabled:x.disabled===true}})})},
    addCode:function(name,role){var code=rnd(8);return F.setDoc(F.doc(db,"codes",code),{name:name,role:role==="admin"?"admin":"member",mid:rnd(12),disabled:false}).then(function(){return code})},
    setDisabled:function(code,on){return F.updateDoc(F.doc(db,"codes",code),{disabled:!!on})},
    /* 코드 삭제: 그 코드로는 다시 들어올 수 없다. 그 사람이 쓴 글과 댓글은 건드리지 않는다 */
    delCode:function(code){return F.deleteDoc(F.doc(db,"codes",code))}
  };
}
var DB=window.CM_MOCK||fireDB(); /* 시험할 때는 CM_MOCK(같은 모양의 가짜 저장소)을 끼운다 */

/* ---------- 상태 ----------
   공지·이야기는 그 종류 글을 한 번에 다 불러온다(운동 인증 글이 많아도 묻히지 않게).
   운동 인증은 최근 글부터 PAGE개씩 불러오고 '이전 글 더 보기'로 이어 간다. */
function fresh(){return{notice:{items:[],ok:false,at:0},talk:{items:[],ok:false,at:0},cert:{items:[],ok:false,at:0,cur:null,end:true}}}
var ME=null,SUB="notice",VIEW={mode:"list"},L=fresh(),MINE=null,REP=[],MSG=null,LIST_Y=0,FOCUS_ID=null,GO_TOP=false,THUMP=false,busy=false,started=false;
var STALE=60000; /* 목록을 불러온 지 이만큼(1분) 지났으면, 그 메뉴로 올 때 새로 불러온다 */
var SUBS=[["notice","센터 공지","megaphone"],["talk","이야기","chat"],["cert","운동 인증","stamp"]];
function subName(k){for(var i=0;i<SUBS.length;i++)if(SUBS[i][0]===k)return SUBS[i][1];return"관리"}
/* 안내 글. where를 주면 누른 단추 바로 곁의 자리에, 안 주면 메뉴 아래 자리(#cm-msg)에 적는다 */
function say(msg,bad,where){
  MSG=where?null:(msg?{text:msg,bad:!!bad}:null);var p=where||document.getElementById("cm-msg");
  [].forEach.call(root.querySelectorAll(".cm-msg"),function(x){if(x!==p){x.textContent="";x.classList.remove("bad")}});
  if(p){p.textContent=msg||"";p.classList.toggle("bad",!!bad)}
}
function slot(){return el("p",{"class":"cm-msg local",role:"status"})}
/* 저장소가 거절한 경우(코드가 막혔거나, 같은 코드로 다른 기기에서 들어간 경우)와 연결이 안 된 경우를 나눠 알린다 */
function fail(e,where){
  console.error(e);
  say(e&&e.code==="permission-denied"?"이 기기에서는 지금 쓸 수 없습니다. ‘나가기’를 누른 뒤 참여 코드로 다시 들어와 주세요. 그래도 안 되면 센터("+C.tel+")로 문의해 주세요.":"저장소에 연결하지 못했습니다. 잠시 뒤 다시 해 보세요.",true,where);
}
function rough(where,texts){for(var i=0;i<texts.length;i++){var w=badWord(texts[i]);if(w){say("‘"+w+"’ 같은 거친 말은 올릴 수 없습니다. 고운 말로 고쳐 주세요.",true,where);return true}}return false}
function findPost(id){
  var all=[L.notice.items,L.talk.items,L.cert.items,REP,MINE||[]],i,j;
  for(i=0;i<all.length;i++)for(j=0;j<all[i].length;j++)if(all[i][j].id===id)return all[i][j];
  return null;
}
function forget(id){var other=function(x){return x.id!==id};L.notice.items=L.notice.items.filter(other);L.talk.items=L.talk.items.filter(other);L.cert.items=L.cert.items.filter(other);REP=REP.filter(other);if(MINE)MINE=MINE.filter(other)}
function myCerts(){return(MINE||L.cert.items.filter(function(p){return p.mid===ME.mid})).filter(function(p){return p.type==="cert"})}
function rowsOf(sub){var admin=ME.role==="admin";return L[sub].items.filter(function(p){return !p.reported||admin}).sort(function(a,b){return(b.at||Infinity)-(a.at||Infinity)})}

/* ---------- 불러오기 ---------- */
function byId(items){var m={};items.forEach(function(p){m[p.id]=p});return m}
/* 다시 불러온 글이 이미 가진 글이면 그 글에 덮어쓴다(열어 둔 글 화면이 같은 글을 계속 가리키게) */
function keep(old,p){var o=old&&old[p.id],k;if(!o)return p;for(k in p)o[k]=p[k];return o}
/* 운동 인증 글이 want개가 될 때까지, 최근 글을 pages장까지 읽어 t에 잇는다 */
function certFill(t,want,pages,old){
  return DB.posts(t.cur).then(function(r){
    var have=byId(t.items);
    r.items.forEach(function(p){if(p.type==="cert"&&!have[p.id])t.items.push(keep(old,p))});t.cur=r.cursor;t.end=!!r.end;
    if(!t.end&&pages>1&&t.items.length<want)return certFill(t,want,pages-1,old);
  });
}
function loadTab(sub,force){
  if(sub==="admin")return DB.reported().then(function(r){REP=r.sort(function(a,b){return b.at-a.at})});
  var t=L[sub],old,n;if(t.ok&&!force)return Promise.resolve();
  old=byId(t.items);
  if(sub==="cert"){ /* 다 읽은 뒤에 한 번에 바꿔 끼운다(읽는 동안에도 보던 목록이 그대로 있게) */
    n={items:[],cur:null,end:false};
    return certFill(n,8,3,old).then(function(){t.items=n.items;t.cur=n.cur;t.end=n.end;t.ok=true;t.at=Date.now()});
  }
  return DB.byType(sub).then(function(r){t.items=r.map(function(p){return keep(old,p)});t.ok=true;t.at=Date.now()});
}
function loadMine(){return DB.mine().then(function(m){MINE=m}).catch(function(e){console.error(e);MINE=null})}
function reload(){return Promise.all([loadTab(SUB,true),loadMine()])}
/* 방금 올린 글은 다시 불러오지 않고 목록 맨 위에 끼워 넣는다 */
function addLocal(id,p){
  var x={id:id,mid:ME.mid,name:ME.name,deco:ME.deco,type:p.type,title:p.title||"",text:p.text||"",hasPhoto:!!p.photo,likes:[],nc:0,reported:false,at:Date.now(),edited:0};
  if(L[p.type].ok)L[p.type].items.unshift(x);if(MINE)MINE.push(x);
}

function start(){
  if(started){if(ME&&VIEW.mode==="list"&&SUB!=="admin"&&Date.now()-L[SUB].at>STALE)loadTab(SUB,true).then(function(){fillRows()}).catch(fail);return}
  started=true;root.textContent="";root.appendChild(el("p",{"class":"cm-wait",text:"커뮤니티를 여는 중입니다…"}));
  var y=null;setTimeout(function(){y=window.scrollY},80); /* 입구를 누른 직후의 화면 자리 */
  DB.init().then(function(m){ME=m;headState(!!m,true);if(ME)return reload().then(draw);draw()}).then(function(){
    /* 처음 열 때는 내용이 아직 없어서 화면이 커뮤니티 자리까지 다 내려가지 못한다.
       내용이 그려진 뒤, 그 사이에 다른 데로 움직이지 않았으면 한 번 더 맞춘다 */
    if(y===null||Math.abs(window.scrollY-y)<60)toPanel();
  }).catch(function(e){
    started=false;root.textContent="";root.appendChild(el("p",{"class":"cm-msg bad",text:e&&e.code==="permission-denied"?"지금은 커뮤니티를 열 수 없습니다. 센터("+C.tel+")로 문의해 주세요.":"커뮤니티에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요."}));console.error(e)});
}
function draw(){root.textContent="";if(!ME)drawJoin();else drawHome()}
function toPanel(){var p=document.getElementById("panel-cm");if(p&&!p.hidden)p.scrollIntoView({block:"start"})}

/* ---------- 화면 옮겨 다니기(휴대폰 뒤로 가기 단추도 목록으로 돌아오게) ---------- */
function topOfMain(){var m=document.getElementById("cm-main");if(m)m.scrollIntoView({block:"start"})}
function rowOf(id){var rs=root.querySelectorAll(".cm-row"),i;for(i=0;i<rs.length;i++)if(rs[i].getAttribute("data-id")===id)return rs[i];return null}
function afterList(){if(GO_TOP){GO_TOP=false;topOfMain();return}window.scrollTo(0,LIST_Y);var r=FOCUS_ID&&rowOf(FOCUS_ID);if(r)r.focus({preventScroll:true})}
function pushView(v){VIEW=v;try{history.pushState({cmv:v.mode,id:v.id||null},"")}catch(e){}}
function openPost(id){MSG=null;LIST_Y=window.scrollY;FOCUS_ID=id;pushView({mode:"read",id:id});draw();topOfMain();var t=document.getElementById("cm-vt");if(t)t.focus({preventScroll:true})}
function openWrite(){MSG=null;LIST_Y=window.scrollY;FOCUS_ID=null;pushView({mode:"write"});draw();topOfMain();var t=document.getElementById("cm-title");if(t)t.focus({preventScroll:true})}
function openEdit(id){MSG=null;pushView({mode:"edit",id:id});draw();topOfMain();var t=document.getElementById("cm-title")||document.getElementById("cm-text");if(t)t.focus({preventScroll:true})}
function goList(){VIEW={mode:"list"};if(history.state&&history.state.cmv){try{history.back();return}catch(e){}}draw();afterList()}
function setSub(k){
  MSG=null;SUB=k;VIEW={mode:"list"};FOCUS_ID=null;if(history.state&&history.state.cmv){try{history.replaceState(null,"")}catch(e){}}
  draw();
  /* 불러온 뒤에는 목록 칸만 다시 채운다(화면을 통째로 다시 그리면 적고 있던 글이 지워진다) */
  if(k==="admin")loadTab(k).then(function(){fillRep()}).catch(fail);
  else if(!L[k].ok||Date.now()-L[k].at>STALE)loadTab(k,true).then(function(){fillRows()}).catch(fail);
}
window.addEventListener("popstate",function(e){
  if(!ME)return;var s=e.state;
  VIEW=s&&(s.cmv==="read"||s.cmv==="edit")&&findPost(s.id)?{mode:s.cmv,id:s.id}:s&&s.cmv==="write"?{mode:"write"}:{mode:"list"};
  draw();if(VIEW.mode==="list")afterList();else topOfMain();
});

/* ---------- 주의사항 ---------- */
function telLink(){return el("a",{href:"tel:"+C.tel.replace(/[^0-9+]/g,""),"class":"cm-tel",text:C.tel})}
function rulesCard(){
  return el("aside",{"class":"cm-rules","aria-labelledby":"cm-rules-h"},[
    el("h3",{id:"cm-rules-h"},[icon("info"),"주의사항"]),
    el("ul",null,[
      el("li",null,[el("b",{text:"커뮤니티에서는 진단이나 처방을 해 드릴 수 없습니다."})]),
      el("li",null,[el("span",{text:"상담이 필요하시면 전화로 요청해 주세요."}),el("span",{"class":"cm-rline"},[icon("phone"),telLink(),el("span",{"class":"cm-rsub",text:C.hours})])]),
      el("li",null,[el("span",{text:"방문하실 때는 오시기 전에 미리 연락해 주세요."}),el("span",{"class":"cm-rline"},[icon("pin"),el("span",{text:C.addr})])])
    ])
  ]);
}
function shortRule(){return el("p",{"class":"cm-cau1"},[icon("info"),el("span",null,["진단이나 처방은 해 드릴 수 없습니다. 상담은 전화 ",telLink(),"로 요청해 주세요."])])}

/* ---------- 들어가기 ---------- */
function drawJoin(){
  var code=el("input",{type:"text",id:"cm-code","class":"cm-in cm-codein",autocomplete:"off",autocapitalize:"characters",spellcheck:"false",maxlength:"16",placeholder:"ABCD2345","aria-describedby":"cm-msg"});
  var agree=el("input",{type:"checkbox",id:"cm-agree"});
  var go=el("button",{type:"button","class":"btn cm-wide",id:"cm-join",text:"들어가기"});
  go.addEventListener("click",function(){
    var c=normCode(code.value);
    if(c.length<6){say("참여 코드를 적어 주세요.",true);code.focus();return}
    if(!agree.checked){say("아래 안내를 읽고 동의에 표시해 주세요.",true);agree.focus();return}
    go.disabled=true;say("확인하는 중입니다…");
    DB.join(c).then(function(m){ME=m;MSG=null;headState(true,true);SUB="notice";VIEW={mode:"list"};L=fresh();REP=[];return reload().then(function(){draw();toPanel()})}).catch(function(e){
      go.disabled=false;var k=e&&e.message;
      say(k==="nocode"?"없는 참여 코드입니다. 글자를 다시 확인해 주세요.":k==="disabled"?"지금은 쓸 수 없는 코드입니다. 센터에 문의해 주세요.":"연결하지 못했습니다. 잠시 뒤 다시 해 보세요.",true);
      if(k!=="nocode"&&k!=="disabled")console.error(e);
    });
  });
  code.addEventListener("keydown",function(e){if(e.key==="Enter")go.click()});
  var card=el("div",{"class":"cm-join"},[
    el("h2",{id:"cm-h",tabindex:"-1","class":"cm-title",text:"커뮤니티"}),
    el("p",{"class":"cm-lead",text:"센터 건강프로그램에 참여하시는 분들이 함께 운동하고 이야기를 나누는 곳입니다."}),
    el("ul",{"class":"cm-feats"},[
      el("li",null,[el("span",{"class":"cm-fi"},[icon("stamp")]),"운동하고 도장 받기"]),
      el("li",null,[el("span",{"class":"cm-fi"},[icon("chat")]),"운동 이야기 나누기"]),
      el("li",null,[el("span",{"class":"cm-fi"},[icon("megaphone")]),"센터 소식 받기"])]),
    el("label",{"for":"cm-code","class":"cm-lab",text:"센터에서 받은 참여 코드"}),code,
    el("div",{"class":"cm-agree"},[agree,el("label",{"for":"cm-agree"},[
      el("b",{text:"개인정보 수집·이용 안내 "}),
      el("span",{text:"커뮤니티에서는 센터에 등록된 이름, 직접 쓴 글과 댓글, 운동 인증 사진을 저장합니다. "}),
      el("span",{text:"참여자끼리 소통하고 센터가 운동 참여를 확인하는 데만 쓰며, 프로그램이 끝나거나 삭제를 요청하시면 지웁니다. "}),
      el("span",{text:"저장에는 Google Firebase를 사용합니다. "}),
      el("span",{text:"동의하지 않으셔도 운동 자료는 그대로 보실 수 있습니다. "}),
      el("b",{text:"위 내용에 동의합니다."})])]),
    go,el("p",{id:"cm-msg","class":"cm-msg",role:"status"}),
    el("p",{"class":"cm-note",text:"코드를 잊으셨으면 센터("+C.tel+")로 문의해 주세요."})
  ]);
  root.appendChild(el("div",{"class":"cm-grid join"},[card,rulesCard()]));
}

/* ---------- 들어온 뒤 ---------- */
function drawHome(){
  var admin=ME.role==="admin",main=el("div",{"class":"cm-main",id:"cm-main"}),p=(VIEW.mode==="read"||VIEW.mode==="edit")?findPost(VIEW.id):null;
  if(SUB==="admin"&&!admin)SUB="notice";
  main.appendChild(el("div",{"class":"cm-subs",role:"tablist","aria-label":"커뮤니티 메뉴"},SUBS.concat(admin?[["admin","관리","tools"]]:[]).map(function(s){
    return el("button",{type:"button",role:"tab","aria-selected":SUB===s[0]?"true":"false","data-sub":s[0],on:{click:function(){setSub(s[0])}}},[icon(s[2]),s[1]])})));
  main.appendChild(el("p",{id:"cm-msg","class":"cm-msg"+(MSG&&MSG.bad?" bad":""),role:"status",text:MSG?MSG.text:""}));
  if(p&&VIEW.mode==="edit"&&p.mid===ME.mid)editView(main,p);
  else if(p){VIEW={mode:"read",id:p.id};readView(main,p)}
  else if(VIEW.mode==="write"&&(SUB==="talk"||(SUB==="notice"&&admin)))writeView(main);
  else{VIEW={mode:"list"};if(SUB==="admin")adminView(main);else listView(main)}
  root.appendChild(el("div",{"class":"cm-grid"},[hello(),stampCard(),main,rulesCard()]));
}
function hello(){
  var EMO=["🌷","💪","😊","🍀","⭐","🏃","❤️","🌞","👍","🙌"];
  var inp=el("input",{type:"text","class":"cm-in",id:"cm-deco-in",maxlength:"30","aria-label":"이름 뒤에 붙일 말",placeholder:"예) 🌷 화이팅"}),box=el("div",{"class":"cm-deco",id:"cm-deco",hidden:""}),note=slot();
  inp.value=ME.deco||"";
  var open=el("button",{type:"button","class":"cm-chipbtn","aria-expanded":"false","aria-controls":"cm-deco",text:"이름 꾸미기"});
  open.addEventListener("click",function(){var o=box.hidden;box.hidden=!o;open.setAttribute("aria-expanded",o?"true":"false");if(o)inp.focus()});
  function save(){
    var v=Array.from(inp.value.trim()).slice(0,10).join("");if(rough(note,[v]))return;
    DB.setDeco(v).then(function(){ME.deco=v;MSG=null;draw()}).catch(function(e){fail(e,note)});
  }
  inp.addEventListener("keydown",function(e){if(e.key==="Enter")save()});
  box.appendChild(el("p",{"class":"cm-note",text:"이름 뒤에 붙일 이모티콘이나 한마디를 정해 보세요. 10자까지 됩니다."}));
  box.appendChild(el("div",{"class":"cm-emo"},EMO.map(function(m){return el("button",{type:"button","aria-label":m+" 붙이기",text:m,on:{click:function(){if(Array.from(inp.value).length<10)inp.value+=m;inp.focus()}}})})));
  box.appendChild(el("div",{"class":"cm-crow"},[inp,el("button",{type:"button","class":"btn sm",id:"cm-deco-save",text:"저장",on:{click:save}}),el("button",{type:"button","class":"cm-ghost",text:"취소",on:{click:function(){box.hidden=true;open.setAttribute("aria-expanded","false")}}})]));
  box.appendChild(note);
  return el("div",{"class":"cm-hello"},[
    el("h2",{id:"cm-h",tabindex:"-1","class":"cm-title",text:"커뮤니티"}),
    el("p",{"class":"cm-greet"},[avatar(ME,"lg"),el("span",null,[el("b",{id:"cm-name",text:shown(ME)})," 님, 반가워요"])]),
    el("div",{"class":"cm-meacts"},[open,el("button",{type:"button","class":"cm-chipbtn",text:"나가기",on:{click:function(){
      if(confirm("이 기기에서 나갑니다. 다시 들어오려면 참여 코드가 필요합니다."))DB.leave().then(function(){ME=null;MINE=null;L=fresh();REP=[];MSG=null;VIEW={mode:"list"};headState(false,true);draw()}).catch(fail)}}})]),
    box]);
}
/* 이번 주 운동 도장(월~일). 운동 인증을 남긴 날에 도장이 찍힌다 */
function stampCard(){
  var certs=myCerts(),has={},now=new Date(),dow=(now.getDay()+6)%7,days=[],n=0,i,d,k,todayOn=false,W="월화수목금토일";
  certs.forEach(function(p){has[dayKey(new Date(p.at||Date.now()))]=1});
  for(i=0;i<7;i++){d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-dow+i);k=!!has[dayKey(d)];if(k)n++;if(i===dow)todayOn=k;
    days.push(el("li",{"class":"cm-day"+(k?" on":"")+(i===dow?" today":"")+(i>dow?" later":"")+(i===dow&&k&&THUMP?" thump":""),"aria-label":W.charAt(i)+"요일"+(i===dow?"(오늘)":"")+(k?" 도장 받음":" 도장 없음")},
      [el("span",{"class":"cm-slot"},[k?stampMark():null]),el("span",{"class":"cm-dl",text:i===dow?"오늘":W.charAt(i)})]))}
  THUMP=false; /* 도장이 쿵 찍히는 움직임은 인증을 막 남겼을 때 한 번만 */
  return el("section",{"class":"cm-stampcard","aria-labelledby":"cm-sc-h"},[
    el("div",{"class":"cm-sc-head"},[el("h3",{id:"cm-sc-h",text:"이번 주 운동 도장"}),el("span",{id:"cm-week",text:n+"개"})]),
    el("ol",{"class":"cm-week"},days),
    el("div",{"class":"cm-sc-foot"},[el("span",{id:"cm-count",text:"지금까지 운동 인증 "+certs.length+"회"}),
      todayOn?el("span",{"class":"cm-done",text:"오늘 도장을 받았어요"}):SUB==="cert"&&VIEW.mode==="list"?el("span",{"class":"cm-todo",text:"오늘 운동하고 도장을 받아 보세요"}):
      el("button",{type:"button","class":"cm-golink",id:"cm-gocert",text:"오늘 도장 받으러 가기",on:{click:function(){setSub("cert");topOfMain()}}})])
  ]);
}

/* 목록: 제목만 보인다 */
function listView(main){
  var admin=ME.role==="admin",box=el("div",{id:"cm-list","data-sub":SUB}),bar=el("div",{"class":"cm-bar"},[el("h3",{id:"cm-list-h",text:subName(SUB)})]);
  bar.appendChild(el("button",{type:"button","class":"cm-ghost",id:"cm-refresh",on:{click:function(){
    var b=this;b.disabled=true;say("");
    reload().then(function(){fillRows();drawStamp();say("새 글을 확인했습니다.")}).catch(fail).then(function(){b.disabled=false})}}},[icon("refresh"),"새 글 확인"]));
  if(SUB==="talk"||(SUB==="notice"&&admin))bar.appendChild(el("button",{type:"button","class":"btn sm",id:"cm-write",on:{click:openWrite}},[icon("pen"),SUB==="notice"?"공지 쓰기":"글쓰기"]));
  main.appendChild(bar);
  if(SUB==="cert")main.appendChild(certBox());
  if(SUB==="talk")main.appendChild(shortRule());
  main.appendChild(box);fillRows(box);
}
/* 목록 칸만 채운다. 글을 더 불러왔을 때는 이것만 다시 불러서, 위에서 적고 있던 글이 지워지지 않게 한다.
   focusAt을 주면 그 차례의 글(새로 불러온 첫 글)에 초점을 둔다 */
function fillRows(box,focusAt){
  box=box||document.getElementById("cm-list");if(!box||!ME||box.getAttribute("data-sub")!==SUB)return;
  var t=L[SUB],list=rowsOf(SUB),ul,rows;box.textContent="";
  if(!t.ok){box.appendChild(el("p",{"class":"cm-wait",text:"글을 불러오는 중입니다…"}));return}
  if(!list.length){
    box.appendChild(el("div",{"class":"cm-empty"},[el("span",{"class":"cm-empty-i"},[icon(SUB==="notice"?"megaphone":SUB==="cert"?"stamp":"chat")]),
      el("p",{text:SUB==="notice"?"아직 공지가 없습니다.":SUB==="cert"?"아직 운동 인증이 없습니다. 첫 도장의 주인공이 되어 보세요.":"아직 글이 없습니다. 첫 글을 남겨 보세요."})]));
  }else{
    ul=el("ul",{"class":"cm-rows","aria-labelledby":"cm-list-h"});list.forEach(function(p){ul.appendChild(rowItem(p))});box.appendChild(ul);
  }
  if(SUB==="cert"&&!t.end)box.appendChild(el("button",{type:"button","class":"cm-more",id:"cm-more",text:"이전 글 더 보기",on:{click:function(){
    var b=this,had=list.length;b.disabled=true;
    certFill(t,t.items.length+1,3).then(function(){fillRows(null,had)}).catch(function(e){b.disabled=false;fail(e)})}}}));
  if(focusAt!=null){rows=box.querySelectorAll(".cm-row");if(rows[focusAt])rows[focusAt].focus({preventScroll:true})}
}
function drawStamp(){var c=root.querySelector(".cm-stampcard");if(c&&ME)c.parentNode.replaceChild(stampCard(),c)}
function rowItem(p){
  var isNew=p.at&&Date.now()-p.at<864e5,cnt=el("span",{"class":"cm-rc"});
  if(p.likes.length)cnt.appendChild(el("span",{text:"👏 "+p.likes.length}));
  if(p.nc>0)cnt.appendChild(el("span",{text:"댓글 "+p.nc}));
  var b=el("button",{type:"button","class":"cm-row"+(p.reported?" rep":""),"data-id":p.id,on:{click:function(){openPost(p.id)}}},[
    p.type==="notice"?el("span",{"class":"cm-av note","aria-hidden":"true"},[icon("megaphone")]):avatar(p),
    el("span",{"class":"cm-rmain"},[
      el("span",{"class":"cm-rt"},[el("span",{"class":"cm-rtt",text:titleOf(p)}),
        p.hasPhoto?el("span",{"class":"cm-chip ph",text:"사진"}):null,isNew?el("span",{"class":"cm-chip new",text:"새 글"}):null,p.reported?el("span",{"class":"cm-chip flag",text:"신고됨"}):null]),
      el("span",{"class":"cm-rm"},[el("span",{text:shown(p)}),el("span",{text:fmtRow(p.at)})])]),
    cnt]);
  return el("li",null,[b]);
}

/* 글 내용: 줄마다 문단으로 나눠 사이를 띄운다. 빈 줄을 넣은 곳은 더 띄우고, ■로 시작하는 줄은 작은 제목으로 굵게 보인다 */
/* 줄이 어색한 자리에서 나뉘지 않게, 보이지 않는 이음 글자(U+2060)를 끼운다. 화면에만 쓰고 저장된 글은 그대로 둔다.
   닫는 따옴표·괄호 바로 뒤의 조사(‘글쓰기’를), 전화번호의 줄표(031-931-4112), 물결표 앞뒤(8시~오후 5시) */
function tidy(line){
  return String(line).replace(/([’”」』)\]])(?=[가-힣])/g,"$1\u2060").replace(/(\d-)(?=\d)/g,"$1\u2060").replace(/([~∼〜])(?=\S)/g,"$1\u2060").replace(/(\S)(?=[~∼〜]\u2060)/g,"$1\u2060");
}
function bodyOf(text){
  var box=el("div",{"class":"cm-text"}),gap=false;
  String(text).split("\n").forEach(function(line){
    if(!line.trim()){gap=true;return}
    var head=/^\s*■/.test(line),q=el("p",{text:tidy(line)}),c=[];
    if(head)c.push("h");if((gap||head)&&box.firstChild)c.push("gap");if(c.length)q.className=c.join(" ");
    box.appendChild(q);gap=false;
  });
  return box;
}
/* 글 화면: 눌러 들어와야 내용이 보인다 */
function readView(main,p){
  var admin=ME.role==="admin",mine=p.mid===ME.mid,art=el("article",{"class":"cm-view"+(p.reported?" rep":""),"data-id":p.id});
  main.appendChild(el("button",{type:"button","class":"cm-back",on:{click:goList}},[icon("back"),"목록으로"]));
  art.appendChild(el("div",{"class":"cm-vhead"},[el("span",{"class":"cm-chip type "+p.type,text:subName(p.type)}),p.reported?el("span",{"class":"cm-chip flag cm-flag",text:"신고됨 · 참여자에게 가려짐"}):null]));
  art.appendChild(el("h3",{"class":"cm-vtitle",id:"cm-vt",tabindex:"-1",text:titleOf(p)}));
  art.appendChild(el("div",{"class":"cm-by"},[p.type==="notice"?el("span",{"class":"cm-av note","aria-hidden":"true"},[icon("megaphone")]):avatar(p),el("b",{text:shown(p)}),el("span",{text:fmt(p.at)}),p.edited?el("span",{"class":"cm-ed",text:"수정됨"}):null]));
  if(p.text&&p.text.trim()!==titleOf(p))art.appendChild(bodyOf(p.text));
  if(p.hasPhoto){var ph=el("div",{"class":"cm-img"});art.appendChild(ph);DB.photo(p.id).then(function(d){if(d&&/^data:image\/jpeg;base64,/.test(d))ph.appendChild(el("img",{src:d,alt:shown(p)+" 님의 운동 인증 사진"}))}).catch(function(){})}
  var acts=el("div",{"class":"cm-acts"}),like=el("button",{type:"button","class":"cm-act cm-like"});
  function setLike(on){var i=p.likes.indexOf(ME.mid);if(on&&i<0)p.likes.push(ME.mid);if(!on&&i>=0)p.likes.splice(i,1);like.setAttribute("aria-pressed",p.likes.indexOf(ME.mid)>=0?"true":"false");like.textContent="👏 응원 "+p.likes.length}
  like.addEventListener("click",function(){var on=p.likes.indexOf(ME.mid)<0;setLike(on);if(on){like.classList.remove("pop");void like.offsetWidth;like.classList.add("pop")}DB.like(p.id,on).catch(function(e){setLike(!on);fail(e)})});
  setLike(p.likes.indexOf(ME.mid)>=0);acts.appendChild(like);acts.appendChild(el("span",{"class":"cm-sp"}));
  if(!mine&&!p.reported&&p.type!=="notice")acts.appendChild(el("button",{type:"button","class":"cm-act quiet",text:"신고",on:{click:function(){
    if(confirm("이 글을 신고합니다. 바로 가려지고 센터가 확인합니다."))DB.report(p.id,true).then(function(){
      p.reported=true;if(!REP.some(function(x){return x.id===p.id}))REP.push(p);MSG={text:"신고했습니다. 센터가 확인합니다.",bad:false};if(admin)draw();else{GO_TOP=true;goList()}}).catch(fail)}}}));
  if(admin&&p.reported)acts.appendChild(el("button",{type:"button","class":"cm-act quiet",text:"다시 보이기",on:{click:function(){DB.report(p.id,false).then(function(){p.reported=false;REP=REP.filter(function(x){return x.id!==p.id});say("다시 보이게 했습니다.");draw()}).catch(fail)}}}));
  if(mine)acts.appendChild(el("button",{type:"button","class":"cm-act quiet",id:"cm-edit",text:"수정",on:{click:function(){openEdit(p.id)}}}));
  if(mine||admin)acts.appendChild(el("button",{type:"button","class":"cm-act quiet",text:"삭제",on:{click:function(){
    if(confirm("이 글을 지웁니다. 되돌릴 수 없습니다."))DB.delPost(p.id).then(function(){forget(p.id);MSG={text:"글을 지웠습니다.",bad:false};FOCUS_ID=null;GO_TOP=true;goList()}).catch(fail)}}}));
  art.appendChild(acts);
  if(p.type!=="notice"){var box=el("section",{"class":"cm-cmts","aria-label":"댓글"});art.appendChild(box);loadComments(p,box)}
  main.appendChild(art);
}
function loadComments(p,box){
  box.textContent="";box.appendChild(el("p",{"class":"cm-note",text:"댓글을 불러오는 중입니다…"}));
  DB.comments(p.id).then(function(cs){
    box.textContent="";var admin=ME.role==="admin",note=slot();p.nc=cs.length;
    box.appendChild(el("h4",{"class":"cm-ch",text:"댓글 "+cs.length}));
    cs.forEach(function(c){box.appendChild(el("div",{"class":"cm-cmt"},[avatar(c,"sm"),el("div",{"class":"cm-cb"},[
      el("div",{"class":"cm-cmeta"},[el("b",{text:shown(c)}),el("span",{text:fmt(c.at)}),
        (c.mid===ME.mid||admin)?el("button",{type:"button","class":"cm-link",text:"삭제",on:{click:function(){if(confirm("이 댓글을 지웁니다."))DB.delComment(p.id,c.id).then(function(){loadComments(p,box)}).catch(function(e){fail(e,note)})}}}):null]),
      el("p",{"class":"cm-ctext",text:c.text})])]))});
    var inp=el("input",{type:"text","class":"cm-in","aria-label":"댓글 쓰기",placeholder:"댓글을 적어 주세요."}),b=el("button",{type:"button","class":"btn sm",text:"댓글 달기"});
    function send(){var t=inp.value.trim();if(!t||rough(note,[t]))return;b.disabled=true;say("",false,note);DB.addComment(p.id,t).then(function(){loadComments(p,box)}).catch(function(e){b.disabled=false;fail(e,note)})}
    b.addEventListener("click",send);inp.addEventListener("keydown",function(e){if(e.key==="Enter")send()});
    box.appendChild(el("div",{"class":"cm-crow"},[inp,b]));box.appendChild(counter(inp,LIM.cmt,true));box.appendChild(note);
  }).catch(fail);
}

/* 글자 수 제한. 공지만 길게 쓸 수 있다(저장소 규칙 firestore.rules도 같은 수를 쓴다). RULE0은 예전 규칙이 공지에 허용하던 길이 */
var LIM={title:50,talk:1000,notice:5000,cert:300,cmt:500,RULE0:2000},CNT=0;
function num(n){return String(n).replace(/\B(?=(\d{3})+(?!\d))/g,",")}
/* 글자 수 안내: 칸 아래에 "N자까지 쓸 수 있습니다. 지금 n자입니다."를 적고 칠 때마다 고친다.
   다 채우면 더 쓸 수 없다고 알리고, 붙여 넣은 글이 길어서 뒷부분이 잘렸을 때도 알린다.
   quiet를 주면(한마디, 댓글) 제한의 80%를 넘기 전에는 보이지 않는다 */
function counter(inp,max,quiet){
  var box=el("p",{"class":"cm-cnt",id:"cm-cnt-"+(++CNT)}),cut=false;
  function show(){
    var n=inp.value.length,full=n>=max;
    if(!full)cut=false;
    box.hidden=!!quiet&&n<max*0.8;
    box.className="cm-cnt"+(full?" full":"");
    box.textContent=cut?"붙여 넣은 글이 길어서 뒷부분이 잘렸습니다. "+num(max)+"자까지만 들어갑니다.":
      full?num(max)+"자를 모두 채웠습니다. 더 쓸 수 없습니다.":num(max)+"자까지 쓸 수 있습니다. 지금 "+num(n)+"자입니다.";
  }
  inp.setAttribute("maxlength",String(max));inp.setAttribute("aria-describedby",box.id);
  inp.addEventListener("input",show);
  inp.addEventListener("paste",function(e){
    var t="";try{t=(e.clipboardData||window.clipboardData).getData("text")||""}catch(x){}
    t=t.replace(/\r\n?/g,"\n");if(inp.tagName==="INPUT")t=t.replace(/\n/g,"");
    var sel=Math.abs((inp.selectionEnd||0)-(inp.selectionStart||0));
    if(inp.value.length-sel+t.length>max){cut=true;setTimeout(show,0)}
  });
  show();
  return box;
}

/* 글쓰기(이야기, 공지): 제목과 내용 */
function writeView(main){
  var notice=SUB==="notice",note=slot();
  var title=el("input",{type:"text","class":"cm-in",id:"cm-title",placeholder:notice?"공지 제목":"예) 무릎이 아플 때 어떤 운동을 하세요?"});
  var ta=el("textarea",{"class":"cm-in",id:"cm-text",rows:notice?"12":"8",placeholder:notice?"참여자에게 알릴 내용을 적어 주세요.":"운동하면서 궁금한 점이나 경험을 나눠 보세요."});
  var go=el("button",{type:"button","class":"btn",id:"cm-post",text:notice?"공지 올리기":"글 올리기"});
  go.addEventListener("click",function(){
    var t=title.value.trim(),x=ta.value.trim(),p;
    if(t.length<2){say("제목을 적어 주세요.",true,note);title.focus();return}
    if(!x){say("내용을 적어 주세요.",true,note);ta.focus();return}
    if(rough(note,[t,x])||busy)return;busy=true;go.disabled=true;say("올리는 중입니다…",false,note);p={type:SUB,title:t,text:x,photo:null};
    DB.addPost(p).then(function(id){
      addLocal(id,p);MSG={text:"올렸습니다.",bad:false};VIEW={mode:"list"};FOCUS_ID=null;GO_TOP=true;
      if(history.state&&history.state.cmv){try{history.back();return}catch(e){}}
      draw();afterList();
    }).catch(function(e){
      go.disabled=false;
      /* 긴 공지를 받아 주는 새 규칙이 아직 저장소에 게시되지 않았을 때 */
      if(notice&&e&&e.code==="permission-denied"&&x.length>LIM.RULE0){console.error(e);say(num(LIM.RULE0)+"자를 넘는 공지는 Firebase에 새 규칙을 게시한 뒤에 올릴 수 있습니다. 규칙을 게시하고 ‘공지 올리기’를 다시 눌러 주세요.",true,note)}
      else fail(e,note);
    }).then(function(){busy=false});
  });
  main.appendChild(el("button",{type:"button","class":"cm-back",on:{click:goList}},[icon("back"),"목록으로"]));
  main.appendChild(el("div",{"class":"cm-write"},[
    el("h3",{text:notice?"공지 쓰기":"이야기 쓰기"}),
    el("label",{"for":"cm-title","class":"cm-lab",text:"제목"}),title,counter(title,LIM.title),
    el("label",{"for":"cm-text","class":"cm-lab",text:"내용"}),ta,counter(ta,notice?LIM.notice:LIM.talk),
    notice?null:shortRule(),note,
    el("div",{"class":"cm-wbtns"},[el("button",{type:"button","class":"cm-ghost",text:"취소",on:{click:goList}}),go])]));
}

/* 글 수정: 내가 쓴 글만. 이야기·공지는 제목과 내용, 운동 인증은 한마디(사진은 그대로) */
function editView(main,p){
  var cert=p.type==="cert",note=slot(),title=null;
  var ta=el("textarea",{"class":"cm-in",id:"cm-text",rows:cert?"3":p.type==="notice"?"12":"8"});
  ta.value=p.text||"";
  if(!cert){title=el("input",{type:"text","class":"cm-in",id:"cm-title"});title.value=p.title||String(p.text||"").trim().split("\n")[0].slice(0,LIM.title)}
  var go=el("button",{type:"button","class":"btn",id:"cm-save",text:"수정한 글 저장"});
  function back(){if(history.state&&history.state.cmv==="edit"){try{history.back();return}catch(e){}}VIEW={mode:"read",id:p.id};draw();topOfMain()}
  go.addEventListener("click",function(){
    var x=ta.value.trim(),t=cert?(x?clip(x.split("\n")[0],40):"오늘 운동했어요!"):title.value.trim();
    if(!cert&&t.length<2){say("제목을 적어 주세요.",true,note);title.focus();return}
    if(!cert&&!x){say("내용을 적어 주세요.",true,note);ta.focus();return}
    if(rough(note,cert?[x]:[t,x])||busy)return;busy=true;go.disabled=true;say("저장하는 중입니다…",false,note);
    DB.editPost(p.id,{title:t,text:x}).then(function(){p.title=t;p.text=x;p.edited=Date.now();MSG={text:"글을 수정했습니다.",bad:false};back()}).catch(function(e){
      go.disabled=false;
      if(e&&e.code==="permission-denied"){console.error(e);say("지금은 글을 수정할 수 없습니다. ‘나가기’를 누른 뒤 참여 코드로 다시 들어와 보시고, 그래도 안 되면 센터("+C.tel+")로 문의해 주세요.",true,note)}else fail(e,note);
    }).then(function(){busy=false});
  });
  main.appendChild(el("button",{type:"button","class":"cm-back",on:{click:back}},[icon("back"),"글로 돌아가기"]));
  main.appendChild(el("div",{"class":"cm-write"},[
    el("h3",{text:cert?"운동 인증 수정":p.type==="notice"?"공지 수정":"글 수정"}),
    cert?null:el("label",{"for":"cm-title","class":"cm-lab",text:"제목"}),title,cert?null:counter(title,LIM.title),
    el("label",{"for":"cm-text","class":"cm-lab",text:cert?"한마디":"내용"}),ta,counter(ta,cert?LIM.cert:p.type==="notice"?LIM.notice:LIM.talk),
    cert?el("p",{"class":"cm-note",text:p.hasPhoto?"사진은 그대로 남습니다. 사진을 바꾸려면 글을 지우고 다시 올려 주세요.":"한마디를 비워 두면 ‘오늘 운동했어요!’로 올라갑니다."}):null,
    note,el("div",{"class":"cm-wbtns"},[el("button",{type:"button","class":"cm-ghost",text:"취소",on:{click:back}}),go])]));
}

/* 사진을 올리기 전에 작게 줄인다(긴 쪽 900px에서 시작, 글자 수 20만 자 안쪽이 될 때까지) */
function shrink(file){
  return new Promise(function(ok,no){
    var img=new Image(),url=URL.createObjectURL(file);
    img.onload=function(){
      URL.revokeObjectURL(url);var side=900,q=.7,out="";
      for(var i=0;i<8;i++){
        var r=Math.min(1,side/Math.max(img.width,img.height)),c=document.createElement("canvas");
        c.width=Math.max(1,Math.round(img.width*r));c.height=Math.max(1,Math.round(img.height*r));
        c.getContext("2d").drawImage(img,0,0,c.width,c.height);out=c.toDataURL("image/jpeg",q);
        if(out.length<=200000)break;if(q>.5)q-=.1;else side=Math.round(side*.8);
      }
      out.length<=300000?ok(out):no(new Error("big"));
    };
    img.onerror=function(){URL.revokeObjectURL(url);no(new Error("img"))};img.src=url;
  });
}
/* 운동 인증: 한 번에 남긴다. 한마디가 제목이 된다 */
function certBox(){
  var ta=el("textarea",{"class":"cm-in",id:"cm-text",rows:"2","aria-label":"운동 인증 한마디",placeholder:"오늘 한 운동을 한마디로 남겨 보세요. 안 적어도 됩니다."});
  var file=el("input",{type:"file",id:"cm-file",accept:"image/*","class":"cm-file"}),photo=null,prev=el("div",{"class":"cm-prev"}),note=slot();
  var go=el("button",{type:"button","class":"btn",id:"cm-post"},[icon("stamp"),"오늘 운동했어요"]);
  file.addEventListener("change",function(){
    photo=null;prev.textContent="";var f=file.files&&file.files[0];if(!f)return;
    if(!/^image\//.test(f.type)){say("사진 파일만 올릴 수 있습니다.",true,note);file.value="";return}
    say("사진을 줄이는 중입니다…",false,note);
    shrink(f).then(function(d){photo=d;say("",false,note);prev.appendChild(el("img",{src:d,alt:"올릴 사진 미리 보기"}));prev.appendChild(el("button",{type:"button","class":"cm-link",text:"사진 빼기",on:{click:function(){photo=null;file.value="";prev.textContent=""}}}))})
      .catch(function(){say("이 사진은 올릴 수 없습니다. 다른 사진으로 해 보세요.",true,note);file.value=""});
  });
  go.addEventListener("click",function(){
    var x=ta.value.trim(),p;if(rough(note,[x])||busy)return;busy=true;go.disabled=true;say("올리는 중입니다…",false,note);
    p={type:"cert",title:x?clip(x.split("\n")[0],40):"오늘 운동했어요!",text:x,photo:photo};
    DB.addPost(p).then(function(id){
      addLocal(id,p);MSG={text:"운동 인증을 남겼습니다. 오늘 도장이 찍혔어요!",bad:false};THUMP=true;draw();
      var c=root.querySelector(".cm-stampcard");if(c)c.scrollIntoView({block:"start"});
    }).catch(function(e){go.disabled=false;fail(e,note)}).then(function(){busy=false});
  });
  return el("div",{"class":"cm-cert"},[
    el("h4",{text:"오늘 운동을 인증해 보세요"}),ta,counter(ta,LIM.cert,true),
    el("div",{"class":"cm-certrow"},[el("div",{"class":"cm-pick"},[file,el("label",{"for":"cm-file"},[icon("camera"),"사진 붙이기"])]),go]),
    note,prev,el("p",{"class":"cm-note",text:"사진은 붙이지 않아도 됩니다. 붙일 때는 다른 사람 얼굴이나 개인정보(약 봉투, 진료 기록 등)가 보이지 않게 찍어 주세요."})]);
}

/* 관리(관리자만) */
function adminView(main){
  var name=el("input",{type:"text","class":"cm-in",id:"cm-newname",maxlength:"20","aria-label":"참여자 이름",placeholder:"참여자 실명"});
  var asAdmin=el("input",{type:"checkbox",id:"cm-newadmin"}),add=el("button",{type:"button","class":"btn sm",id:"cm-addcode",text:"참여 코드 만들기"}),table=el("div",{"class":"cm-codes",id:"cm-codes"});
  add.addEventListener("click",function(){
    var n=name.value.trim();if(n.length<2){say("이름을 적어 주세요.",true);name.focus();return}
    add.disabled=true;DB.addCode(n,asAdmin.checked?"admin":"member").then(function(code){name.value="";asAdmin.checked=false;say(n+" 님 코드: "+code);return fill()}).catch(fail).then(function(){add.disabled=false});
  });
  function fill(){
    return Promise.all([DB.codes(),DB.byType("cert")]).then(function(r){
      var cnt={};r[1].forEach(function(p){cnt[p.mid]=(cnt[p.mid]||0)+1});table.textContent="";
      r[0].sort(function(a,b){return a.name.localeCompare(b.name,"ko")}).forEach(function(c){
        table.appendChild(el("div",{"class":"cm-code"+(c.disabled?" off":"")},[avatar(c,"sm"),el("b",{text:c.name+(c.role==="admin"?" (관리자)":"")}),el("code",{text:c.code}),
          el("span",{"class":"cm-chip "+(c.disabled?"flag":c.used?"ok":"idle"),text:c.disabled?"막힘":c.used?"사용 중":"아직 안 들어옴"}),el("span",{"class":"cm-ccnt",text:"운동 인증 "+(cnt[c.mid]||0)+"회"}),
          /* 내 코드는 막거나 삭제할 수 없다(스스로 못 들어오게 되는 일을 막는다) */
          c.code===ME.code?null:el("span",{"class":"cm-cacts"},[
            el("button",{type:"button","class":"cm-link",text:c.disabled?"다시 열기":"막기",on:{click:function(){DB.setDisabled(c.code,!c.disabled).then(fill).catch(fail)}}}),
            el("button",{type:"button","class":"cm-link del",text:"삭제",on:{click:function(){
              if(!confirm(c.name+" 님의 코드를 삭제합니다. 되돌릴 수 없습니다.\n이 코드로는 다시 들어올 수 없고, 그동안 쓴 글은 그대로 남습니다."))return;
              DB.delCode(c.code).then(function(){say(c.name+" 님 코드를 삭제했습니다.");return fill()}).catch(fail);
            }}})])]));
      });
      if(!r[0].length)table.appendChild(el("p",{"class":"cm-note",text:"아직 만든 코드가 없습니다."}));
    });
  }
  main.appendChild(el("div",{"class":"cm-box"},[el("h3",{text:"참여 코드 만들기"}),el("p",{"class":"cm-note",text:"이름을 넣으면 그분만 쓰는 코드가 나옵니다. 코드는 본인에게만 전해 주세요. 코드가 다른 사람에게 알려졌으면 ‘막기’를 누르고 새로 만들어 드리면 됩니다. 잘못 만들었거나 더는 쓰지 않는 코드는 ‘삭제’로 지울 수 있습니다."}),
    el("div",{"class":"cm-crow"},[name,add]),el("div",{"class":"cm-agree"},[asAdmin,el("label",{"for":"cm-newadmin",text:"관리자 코드로 만들기 (센터 직원용)"})])]));
  main.appendChild(el("div",{"class":"cm-box"},[el("h3",{text:"참여자와 코드"}),table]));
  var rep=el("div",{id:"cm-rep"});main.appendChild(rep);fillRep(rep);
  fill().catch(fail);
}
function fillRep(box){
  box=box||document.getElementById("cm-rep");if(!box)return;box.textContent="";
  box.appendChild(el("h3",{"class":"cm-h3",text:"신고된 글 "+REP.length+"건"}));
  if(REP.length){var ul=el("ul",{"class":"cm-rows"});REP.forEach(function(p){ul.appendChild(rowItem(p))});box.appendChild(ul)}
}
window.cmStart=start; /* 커뮤니티 입구를 누를 때 불린다 */
})();
