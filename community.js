/* 운동 자료실 커뮤니티 탭
   - 참여 코드(한 사람에 하나)로 들어온다. 이름은 센터가 코드에 등록한 실명, 뒤 꾸밈말만 본인이 정한다.
   - 저장: Firebase(Firestore + 익명 로그인). 화면에 들어가는 설정값은 비밀번호가 아니다.
   - 사진은 운동 인증에서만, 올리기 전에 작게 줄여 저장한다.
   - 누가 무엇을 할 수 있는지는 Firebase 보안 규칙(firestore.rules)이 정한다. 이 파일의 검사는 화면 편의용이다. */
(function(){
"use strict";
var CFG={apiKey:"AIzaSyD1G9rrx-bpBptXWTNbumcy9AJwK9zPqdw",authDomain:"exercise-portal.firebaseapp.com",projectId:"exercise-portal",storageBucket:"exercise-portal.firebasestorage.app",messagingSenderId:"518311633045",appId:"1:518311633045:web:4155cc8585d3669b453b9c"};
var SDK="https://www.gstatic.com/firebasejs/10.12.2/";
var CM_ON=false; /* true로 바꾸면 모든 방문자에게 커뮤니티 탭이 보인다. 그 전에는 주소 끝에 ?community=1 을 붙여야 보인다 */
var root=document.getElementById("cm"),tabBtn=document.getElementById("tab-cm");
if(!root||!tabBtn)return;
if(CM_ON||/[?&]community=1/.test(location.search))tabBtn.hidden=false;

function el(tag,props,kids){var e=document.createElement(tag),k;if(props)for(k in props){if(k==="text")e.textContent=props[k];else if(k==="on")for(var ev in props.on)e.addEventListener(ev,props.on[ev]);else e.setAttribute(k,props[k])}(kids||[]).forEach(function(c){if(c)e.appendChild(typeof c==="string"?document.createTextNode(c):c)});return e}
function fmt(ms){if(!ms)return"방금";var d=new Date(ms);return (d.getMonth()+1)+"월 "+d.getDate()+"일 "+("0"+d.getHours()).slice(-2)+":"+("0"+d.getMinutes()).slice(-2)}
function shown(p){return p.name+(p.deco?" "+p.deco:"")}
var ALPHA="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function rnd(n){var a=new Uint32Array(n),s="";crypto.getRandomValues(a);for(var i=0;i<n;i++)s+=ALPHA[a[i]%ALPHA.length];return s}
function normCode(s){return String(s||"").toUpperCase().replace(/[^A-Z0-9]/g,"")}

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
  function post(d){var x=d.data();return{id:d.id,mid:x.mid,name:x.name,deco:x.deco||"",type:x.type,text:x.text||"",hasPhoto:!!x.hasPhoto,likes:x.likes||[],nc:x.nc||0,reported:!!x.reported,at:ms(x.at)}}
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
    posts:function(){return F.getDocs(F.query(F.collection(db,"posts"),F.orderBy("at","desc"),F.limit(120))).then(function(s){return s.docs.map(post)})},
    certs:function(){return F.getDocs(F.query(F.collection(db,"posts"),F.where("type","==","cert"))).then(function(s){return s.docs.map(post)})},
    addPost:function(p){
      var ref=F.doc(F.collection(db,"posts"));
      var first=p.photo?F.setDoc(F.doc(db,"photos",ref.id),{mid:me.mid,data:p.photo}):Promise.resolve();
      return first.then(function(){return F.setDoc(ref,{mid:me.mid,name:me.name,deco:me.deco,type:p.type,text:p.text,hasPhoto:!!p.photo,likes:[],nc:0,reported:false,at:F.serverTimestamp()})});
    },
    photo:function(id){return F.getDoc(F.doc(db,"photos",id)).then(function(s){return s.exists()?s.data().data:null})},
    delPost:function(id){return F.deleteDoc(F.doc(db,"posts",id)).then(function(){return F.deleteDoc(F.doc(db,"photos",id)).catch(function(){})})},
    like:function(id,on){return F.updateDoc(F.doc(db,"posts",id),{likes:on?F.arrayUnion(me.mid):F.arrayRemove(me.mid)})},
    report:function(id,on){return F.updateDoc(F.doc(db,"posts",id),{reported:!!on})},
    comments:function(id){return F.getDocs(F.query(F.collection(db,"posts",id,"comments"),F.orderBy("at","asc"))).then(function(s){return s.docs.map(function(d){var x=d.data();return{id:d.id,mid:x.mid,name:x.name,deco:x.deco||"",text:x.text,at:ms(x.at)}})})},
    addComment:function(id,text){return F.addDoc(F.collection(db,"posts",id,"comments"),{mid:me.mid,name:me.name,deco:me.deco,text:text,at:F.serverTimestamp()}).then(function(){return F.updateDoc(F.doc(db,"posts",id),{nc:F.increment(1)})})},
    delComment:function(id,cid){return F.deleteDoc(F.doc(db,"posts",id,"comments",cid)).then(function(){return F.updateDoc(F.doc(db,"posts",id),{nc:F.increment(-1)})})},
    codes:function(){return F.getDocs(F.collection(db,"codes")).then(function(s){return s.docs.map(function(d){var x=d.data();return{code:d.id,mid:x.mid,name:x.name,role:x.role||"member",used:!!x.uid,disabled:x.disabled===true}})})},
    addCode:function(name,role){var code=rnd(8);return F.setDoc(F.doc(db,"codes",code),{name:name,role:role==="admin"?"admin":"member",mid:rnd(12),disabled:false}).then(function(){return code})},
    setDisabled:function(code,on){return F.updateDoc(F.doc(db,"codes",code),{disabled:!!on})}
  };
}
var DB=window.CM_MOCK||fireDB(); /* 시험할 때는 CM_MOCK(같은 모양의 가짜 저장소)을 끼운다 */

/* ---------- 화면 ---------- */
var ME=null,SUB="notice",POSTS=[],busy=false,started=false;
var SUBS=[["notice","센터 공지"],["talk","이야기"],["cert","운동 인증"]];
function say(msg,bad){var p=document.getElementById("cm-msg");if(p){p.textContent=msg||"";p.className="cm-msg"+(bad?" bad":"")}}
function fail(e){console.error(e);say("저장소에 연결하지 못했습니다. 잠시 뒤 다시 해 보세요.",true)}
function start(){
  if(started)return;started=true;root.textContent="";root.appendChild(el("p",{"class":"cm-note",text:"커뮤니티를 여는 중입니다…"}));
  DB.init().then(function(m){ME=m;if(ME)return refresh();draw()}).catch(function(e){started=false;root.textContent="";root.appendChild(el("p",{"class":"cm-msg bad",text:"커뮤니티에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요."}));console.error(e)});
}
function refresh(){return DB.posts().then(function(p){POSTS=p;draw()})}
function draw(){root.textContent="";if(!ME)drawJoin();else drawHome()}

function drawJoin(){
  var code=el("input",{type:"text",id:"cm-code","class":"cm-in",autocomplete:"off",autocapitalize:"characters",maxlength:"16",placeholder:"예) ABCD2345","aria-describedby":"cm-msg"});
  var agree=el("input",{type:"checkbox",id:"cm-agree"});
  var go=el("button",{type:"button","class":"btn",id:"cm-join",text:"들어가기"});
  go.addEventListener("click",function(){
    var c=normCode(code.value);
    if(c.length<6){say("참여 코드를 적어 주세요.",true);code.focus();return}
    if(!agree.checked){say("아래 안내를 읽고 동의에 표시해 주세요.",true);agree.focus();return}
    go.disabled=true;say("확인하는 중입니다…");
    DB.join(c).then(function(m){ME=m;return refresh()}).catch(function(e){
      go.disabled=false;var k=e&&e.message;
      say(k==="nocode"?"없는 참여 코드입니다. 글자를 다시 확인해 주세요.":k==="disabled"?"지금은 쓸 수 없는 코드입니다. 센터에 문의해 주세요.":"연결하지 못했습니다. 잠시 뒤 다시 해 보세요.",true);
      if(k!=="nocode"&&k!=="disabled")console.error(e);
    });
  });
  code.addEventListener("keydown",function(e){if(e.key==="Enter")go.click()});
  root.appendChild(el("div",{"class":"cm-card cm-join"},[
    el("h2",{id:"cm-h",tabindex:"-1",text:"커뮤니티"}),
    el("p",{text:"센터 건강프로그램에 참여하시는 분들이 운동 이야기를 나누는 곳입니다. 센터에서 받은 참여 코드로 들어옵니다."}),
    el("label",{"for":"cm-code","class":"cm-lab",text:"참여 코드"}),code,
    el("div",{"class":"cm-agree"},[agree,el("label",{"for":"cm-agree"},[
      el("b",{text:"개인정보 수집·이용 안내 "}),
      "커뮤니티에서는 센터에 등록된 이름, 직접 쓴 글과 댓글, 운동 인증 사진을 저장합니다. 참여자끼리 소통하고 센터가 운동 참여를 확인하는 데만 쓰며, 프로그램이 끝나거나 삭제를 요청하시면 지웁니다. 저장에는 Google Firebase를 사용합니다. 동의하지 않으셔도 운동 자료는 그대로 보실 수 있습니다. 위 내용에 동의합니다."])]),
    go,el("p",{id:"cm-msg","class":"cm-msg",role:"status"})
  ]));
}

function drawHome(){
  var admin=ME.role==="admin",subs=SUBS.concat(admin?[["admin","관리"]]:[]);
  var who=el("div",{"class":"cm-who"},[el("b",{id:"cm-name",text:shown(ME)+" 님"}),
    el("button",{type:"button","class":"cm-link",text:"이름 꾸미기",on:{click:editDeco}}),
    el("button",{type:"button","class":"cm-link",text:"나가기",on:{click:function(){if(confirm("이 기기에서 나갑니다. 다시 들어오려면 참여 코드가 필요합니다."))DB.leave().then(function(){ME=null;draw()}).catch(fail)}}})]);
  var nav=el("div",{"class":"cm-subs",role:"tablist","aria-label":"커뮤니티 메뉴"},subs.map(function(s){
    return el("button",{type:"button",role:"tab","aria-selected":SUB===s[0]?"true":"false","data-sub":s[0],text:s[1],on:{click:function(){SUB=s[0];draw()}}})}));
  root.appendChild(el("h2",{id:"cm-h",tabindex:"-1","class":"cm-title",text:"커뮤니티"}));
  root.appendChild(who);root.appendChild(nav);root.appendChild(el("p",{id:"cm-msg","class":"cm-msg",role:"status"}));
  if(SUB==="admin"&&admin){drawAdmin();return}
  if(SUB==="admin")SUB="notice";
  if(SUB!=="notice"||admin)root.appendChild(composer(SUB));
  if(SUB==="cert"){var mine=POSTS.filter(function(p){return p.type==="cert"&&p.mid===ME.mid}).length;root.appendChild(el("p",{"class":"cm-note",id:"cm-count",text:"내 운동 인증 "+mine+"회"}))}
  var list=POSTS.filter(function(p){return p.type===SUB&&(!p.reported||admin)});
  if(!list.length)root.appendChild(el("p",{"class":"cm-empty",text:SUB==="notice"?"아직 공지가 없습니다.":SUB==="cert"?"아직 운동 인증이 없습니다. 첫 인증을 남겨 보세요.":"아직 글이 없습니다. 첫 글을 남겨 보세요."}));
  var ul=el("ul",{"class":"cm-list"});list.forEach(function(p){ul.appendChild(postItem(p))});root.appendChild(ul);
}
function editDeco(){
  var v=prompt("이름 뒤에 붙일 이모티콘이나 한마디를 적어 주세요. (10자까지, 비워 두면 이름만 보입니다)",ME.deco||"");
  if(v===null)return;v=Array.from(v.trim()).slice(0,10).join("");
  DB.setDeco(v).then(function(){ME.deco=v;draw()}).catch(fail);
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
function composer(type){
  var cert=type==="cert",ta=el("textarea",{"class":"cm-in",id:"cm-text",rows:cert?"2":"3",maxlength:"1000","aria-label":cert?"운동 인증 한마디":type==="notice"?"공지 내용":"글 내용",placeholder:cert?"오늘 한 운동을 한마디로 남겨 보세요. (안 적어도 됩니다)":type==="notice"?"참여자에게 알릴 내용을 적어 주세요.":"운동하면서 궁금한 점이나 경험을 나눠 보세요."});
  var file=cert?el("input",{type:"file",id:"cm-file",accept:"image/*","class":"cm-file"}):null,photo=null,prev=el("div",{"class":"cm-prev"});
  var go=el("button",{type:"button","class":"btn",id:"cm-post",text:cert?"오늘 운동했어요":type==="notice"?"공지 올리기":"글 올리기"});
  if(file)file.addEventListener("change",function(){
    photo=null;prev.textContent="";var f=file.files&&file.files[0];if(!f)return;
    if(!/^image\//.test(f.type)){say("사진 파일만 올릴 수 있습니다.",true);file.value="";return}
    say("사진을 줄이는 중입니다…");
    shrink(f).then(function(d){photo=d;say("");prev.appendChild(el("img",{src:d,alt:"올릴 사진 미리 보기"}));prev.appendChild(el("button",{type:"button","class":"cm-link",text:"사진 빼기",on:{click:function(){photo=null;file.value="";prev.textContent=""}}}))})
      .catch(function(){say("이 사진은 올릴 수 없습니다. 다른 사진으로 해 보세요.",true);file.value=""});
  });
  go.addEventListener("click",function(){
    var t=ta.value.trim();if(!cert&&!t){say("내용을 적어 주세요.",true);ta.focus();return}
    if(busy)return;busy=true;go.disabled=true;say("올리는 중입니다…");
    DB.addPost({type:type,text:t,photo:photo}).then(refresh).then(function(){say(cert?"운동 인증을 남겼습니다. 잘하셨어요!":"올렸습니다.")}).catch(fail).then(function(){busy=false;go.disabled=false});
  });
  return el("div",{"class":"cm-card cm-compose"},[ta,
    file?el("div",{"class":"cm-photo"},[el("label",{"for":"cm-file","class":"cm-lab",text:"사진 붙이기 (선택)"}),file,el("p",{"class":"cm-note",text:"다른 사람 얼굴이나 개인정보(약 봉투, 진료 기록 등)가 보이지 않게 찍어 주세요."}),prev]):null,go]);
}
function postItem(p){
  var admin=ME.role==="admin",mine=p.mid===ME.mid,liked=p.likes.indexOf(ME.mid)>=0;
  var li=el("li",{"class":"cm-post"+(p.reported?" rep":""),"data-id":p.id});
  li.appendChild(el("div",{"class":"cm-meta"},[el("b",{text:shown(p)}),el("span",{text:fmt(p.at)}),p.reported?el("span",{"class":"cm-flag",text:"신고됨 · 참여자에게 가려짐"}):null]));
  if(p.text)li.appendChild(el("p",{"class":"cm-text",text:p.text}));
  else if(p.type==="cert")li.appendChild(el("p",{"class":"cm-text",text:"오늘 운동했어요!"}));
  if(p.hasPhoto){var ph=el("div",{"class":"cm-img"});li.appendChild(ph);DB.photo(p.id).then(function(d){if(d&&/^data:image\/jpeg;base64,/.test(d))ph.appendChild(el("img",{src:d,alt:shown(p)+" 님의 운동 인증 사진",loading:"lazy"}))}).catch(function(){})}
  var acts=el("div",{"class":"cm-acts"});
  var like=el("button",{type:"button","class":"cm-act","aria-pressed":liked?"true":"false",text:"👏 응원 "+p.likes.length});
  like.addEventListener("click",function(){like.disabled=true;DB.like(p.id,!liked).then(refresh).catch(fail)});acts.appendChild(like);
  var box=el("div",{"class":"cm-cmts",hidden:""}),cb=el("button",{type:"button","class":"cm-act","aria-expanded":"false",text:"댓글 "+p.nc});
  cb.addEventListener("click",function(){var open=box.hidden;box.hidden=!open;cb.setAttribute("aria-expanded",open?"true":"false");if(open)loadComments(p,box)});
  if(p.type!=="notice")acts.appendChild(cb);
  if(!mine&&!p.reported&&p.type!=="notice")acts.appendChild(el("button",{type:"button","class":"cm-act quiet",text:"신고",on:{click:function(){if(confirm("이 글을 신고합니다. 바로 가려지고 센터가 확인합니다."))DB.report(p.id,true).then(refresh).then(function(){say("신고했습니다. 센터가 확인합니다.")}).catch(fail)}}}));
  if(admin&&p.reported)acts.appendChild(el("button",{type:"button","class":"cm-act quiet",text:"다시 보이기",on:{click:function(){DB.report(p.id,false).then(refresh).catch(fail)}}}));
  if(mine||admin)acts.appendChild(el("button",{type:"button","class":"cm-act quiet",text:"삭제",on:{click:function(){if(confirm("이 글을 지웁니다. 되돌릴 수 없습니다."))DB.delPost(p.id).then(refresh).catch(fail)}}}));
  li.appendChild(acts);li.appendChild(box);return li;
}
function loadComments(p,box){
  box.textContent="";box.appendChild(el("p",{"class":"cm-note",text:"댓글을 불러오는 중입니다…"}));
  DB.comments(p.id).then(function(cs){
    box.textContent="";var admin=ME.role==="admin";
    cs.forEach(function(c){box.appendChild(el("div",{"class":"cm-cmt"},[el("b",{text:shown(c)}),el("span",{"class":"cm-ctext",text:c.text}),
      (c.mid===ME.mid||admin)?el("button",{type:"button","class":"cm-link",text:"삭제",on:{click:function(){DB.delComment(p.id,c.id).then(function(){p.nc=Math.max(0,p.nc-1);loadComments(p,box)}).catch(fail)}}}):null]))});
    var inp=el("input",{type:"text","class":"cm-in",maxlength:"500","aria-label":"댓글 쓰기",placeholder:"댓글을 적어 주세요."}),b=el("button",{type:"button","class":"btn sm",text:"댓글 달기"});
    function send(){var t=inp.value.trim();if(!t)return;b.disabled=true;DB.addComment(p.id,t).then(function(){p.nc++;loadComments(p,box)}).catch(function(e){b.disabled=false;fail(e)})}
    b.addEventListener("click",send);inp.addEventListener("keydown",function(e){if(e.key==="Enter")send()});
    box.appendChild(el("div",{"class":"cm-crow"},[inp,b]));
  }).catch(fail);
}
function drawAdmin(){
  var name=el("input",{type:"text","class":"cm-in",id:"cm-newname",maxlength:"20","aria-label":"참여자 이름",placeholder:"참여자 실명"});
  var asAdmin=el("input",{type:"checkbox",id:"cm-newadmin"}),add=el("button",{type:"button","class":"btn",id:"cm-addcode",text:"참여 코드 만들기"}),table=el("div",{"class":"cm-codes",id:"cm-codes"});
  add.addEventListener("click",function(){
    var n=name.value.trim();if(n.length<2){say("이름을 적어 주세요.",true);name.focus();return}
    add.disabled=true;DB.addCode(n,asAdmin.checked?"admin":"member").then(function(code){name.value="";asAdmin.checked=false;say(n+" 님 코드: "+code);return fill()}).catch(fail).then(function(){add.disabled=false});
  });
  function fill(){
    return Promise.all([DB.codes(),DB.certs()]).then(function(r){
      var cnt={};r[1].forEach(function(p){cnt[p.mid]=(cnt[p.mid]||0)+1});table.textContent="";
      r[0].sort(function(a,b){return a.name.localeCompare(b.name,"ko")}).forEach(function(c){
        table.appendChild(el("div",{"class":"cm-code"+(c.disabled?" off":"")},[el("b",{text:c.name+(c.role==="admin"?" (관리자)":"")}),el("code",{text:c.code}),
          el("span",{text:c.disabled?"막힘":c.used?"사용 중":"아직 안 들어옴"}),el("span",{text:"운동 인증 "+(cnt[c.mid]||0)+"회"}),
          c.code===ME.code?null:el("button",{type:"button","class":"cm-link",text:c.disabled?"다시 열기":"막기",on:{click:function(){DB.setDisabled(c.code,!c.disabled).then(fill).catch(fail)}}})]));
      });
      if(!r[0].length)table.appendChild(el("p",{"class":"cm-empty",text:"아직 만든 코드가 없습니다."}));
    });
  }
  root.appendChild(el("div",{"class":"cm-card"},[el("h3",{text:"참여 코드 만들기"}),el("p",{"class":"cm-note",text:"이름을 넣으면 그분만 쓰는 코드가 나옵니다. 코드는 본인에게만 전해 주세요. 코드가 다른 사람에게 알려졌으면 ‘막기’를 누르고 새로 만들어 드리면 됩니다."}),
    el("div",{"class":"cm-crow"},[name,add]),el("div",{"class":"cm-agree"},[asAdmin,el("label",{"for":"cm-newadmin",text:"관리자 코드로 만들기 (센터 직원용)"})])]));
  root.appendChild(el("div",{"class":"cm-card"},[el("h3",{text:"참여자와 코드"}),table]));
  var rep=POSTS.filter(function(p){return p.reported});
  root.appendChild(el("h3",{"class":"cm-h3",text:"신고된 글 "+rep.length+"건"}));
  var ul=el("ul",{"class":"cm-list"});rep.forEach(function(p){ul.appendChild(postItem(p))});root.appendChild(ul);
  fill().catch(fail);
}
window.cmStart=start; /* 커뮤니티 탭을 처음 열 때 불린다 */
})();
