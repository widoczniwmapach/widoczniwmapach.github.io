/* Widoczni w Mapach – silnik stron pokazowych rezerwacji.
   Każda strona ustawia window.DEMO (ustawienia branży) i ładuje ten plik.
   Nic nie jest wysyłane ani zapisywane: wszystko dzieje się w przeglądarce. */
(function(){
  "use strict";
  var C=window.DEMO;
  var CAL=C.mode!=="zgloszenie";
  var STEP=C.step||60;
  var COLORS=["#2563eb","#d97706","#7c3aed","#0d9488"];
  var DOW=["niedz.","pon.","wt.","śr.","czw.","pt.","sob."];
  var DOWL=["niedziela","poniedziałek","wtorek","środa","czwartek","piątek","sobota"];
  var MON=["stycznia","lutego","marca","kwietnia","maja","czerwca","lipca","sierpnia","września","października","listopada","grudnia"];
  var MONN=["styczeń","luty","marzec","kwiecień","maj","czerwiec","lipiec","sierpień","wrzesień","październik","listopad","grudzień"];
  var DSH=["nd","pn","wt","śr","cz","pt","sb"];

  function $(s,r){return (r||document).querySelector(s)}
  function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
  function esc(t){return String(t==null?"":t).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
  function tm(m){return Math.floor(m/60)+":"+String(m%60).padStart(2,"0")}
  function dur(m){return m<60?m+" min":(m%60?Math.floor(m/60)+" h "+m%60+" min":(m/60)+" h")}
  function key(d){return d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate()}
  function fmtDay(d){return DOWL[d.getDay()]+", "+d.getDate()+" "+MON[d.getMonth()]}
  function openOf(d){var h=C.hours[d.getDay()];return h?[h[0]*60,h[1]*60]:null}

  var STAFF=(C.staff||[]).map(function(s,i){return {id:"s"+i,n:s.n,s:s.s,c:COLORS[i%COLORS.length]}});
  var SERV=C.services.map(function(s,i){return {id:"u"+i,n:s.n,s:s.s,p:s.p||"",min:s.min||STEP,i:s.i||s.n.charAt(0)}});
  var ONE=STAFF.length<=1,AUTO=!ONE&&!!C.autoStaff,HIDE=ONE||AUTO;
  var NSTEPS=CAL?(HIDE?3:4):4;

  /* ---------- godziny otwarcia (tekst) ---------- */
  function hoursText(){
    var order=[1,2,3,4,5,6,0],parts=[],i=0;
    while(i<7){var d=order[i],h=C.hours[d];if(!h){i++;continue}var j=i;while(j+1<7&&C.hours[order[j+1]]&&String(C.hours[order[j+1]])===String(h))j++;
      var nm=["Nd","Pn","Wt","Śr","Cz","Pt","Sob"];parts.push((i===j?nm[d]:nm[d]+"–"+nm[order[j]])+" "+h[0]+":00–"+h[1]+":00");i=j+1}
    return parts.join(", ");
  }

  /* ---------- zmyślone, ale stałe zajęte terminy ---------- */
  function rng(seed){var x=seed%2147483647;if(x<=0)x+=2147483646;return function(){x=x*16807%2147483647;return (x-1)/2147483646}}
  var dayCache={};
  function plan(d){ // {staffId:[{a,b,svc}]}
    var k=key(d);if(dayCache[k])return dayCache[k];
    var o=openOf(d),res={};
    STAFF.concat(ONE&&!STAFF.length?[{id:"s0"}]:[]).forEach(function(s,si){
      var r=rng(d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate()+si*7919+(C.seed||0)),list=[];
      if(o){var t=o[0];while(t<o[1]){
        if(r()<(C.load||0.55)){var sv=SERV[Math.floor(r()*SERV.length)],len=Math.ceil(sv.min/STEP)*STEP;if(t+len>o[1])break;list.push({a:t,b:t+len,svc:sv.n});t+=len}
        else t+=STEP*(1+Math.floor(r()*2));
      }}
      res[s.id]=list;
    });
    return dayCache[k]=res;
  }
  var booked=null;
  function busyAt(d,sid,t){var p=plan(d)[sid]||[];for(var i=0;i<p.length;i++)if(t>=p[i].a&&t<p[i].b)return true;
    if(booked&&booked.k===key(d)&&booked.sid===sid&&t>=booked.a&&t<booked.b)return true;return false}
  function staffIds(){if(ONE)return ["s0"];return st.staff&&st.staff!=="any"?[st.staff]:STAFF.map(function(s){return s.id})}
  function canStart(d,sid,t,len){var o=openOf(d);if(!o||t+len>o[1])return false;for(var x=t;x<t+len;x+=STEP)if(busyAt(d,sid,x))return false;return true}
  function svcLen(){var s=SERV.filter(function(x){return x.id===st.svc})[0];return s?Math.ceil(s.min/STEP)*STEP:STEP}
  function freeStaff(d,t){var len=svcLen();return staffIds().filter(function(sid){return canStart(d,sid,t,len)})}
  function slotState(d,t){ // busy | free | short
    var ids=staffIds();if(ids.every(function(sid){return busyAt(d,sid,t)}))return "busy";
    return freeStaff(d,t).length?"free":"short";
  }

  /* ---------- dni ---------- */
  var days=[];(function(){var d=new Date();d.setHours(0,0,0,0);for(var i=1;i<=62;i++){var x=new Date(d);x.setDate(d.getDate()+i);days.push(x)}})();
  var first=days[0],last=days[days.length-1];
  function inRange(d){return d>=first&&d<=last&&!!openOf(d)}
  function dayOk(d){if(!inRange(d))return false;if(!CAL)return true;var o=openOf(d);for(var t=o[0];t<o[1];t+=STEP)if(slotState(d,t)==="free")return true;return false}

  var st={step:1,svc:null,staff:ONE?"s0":(AUTO?"any":null),day:null,t:null,pora:null,mon:new Date(first.getFullYear(),first.getMonth(),1)};

  /* ---------- budowa strony ---------- */
  function fieldHtml(f){
    var req=f.req?" required":"",opt=f.req?"":' <span class="opt-l">(nieobowiązkowo)</span>';
    var sub=f.sub?'<p class="sub">'+esc(f.sub)+'</p>':"";
    if(f.type==="cars")return '<fieldset class="car"><legend>'+esc(f.label||"Twoje auto")+'</legend><p class="sub">Zacznij pisać, a podpowiemy. Jeśli czegoś nie ma na liście, po prostu wpisz.</p><div class="grid3">'+
      '<div class="field"><label for="f-make">Marka</label><input id="f-make" list="dl-make" autocomplete="off" placeholder="np. Opel" required><div class="err">Wpisz markę auta.</div></div>'+
      '<div class="field"><label for="f-model">Model</label><input id="f-model" list="dl-model" autocomplete="off" placeholder="np. Astra" required><div class="err">Wpisz model auta.</div></div>'+
      '<div class="field"><label for="f-year">Rocznik</label><input id="f-year" list="dl-year" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="np. 2012" required><div class="err">Wpisz rok, np. 2012.</div></div>'+
      '</div><datalist id="dl-make"></datalist><datalist id="dl-model"></datalist><datalist id="dl-year"></datalist></fieldset>';
    if(f.type==="select")return '<div class="field"><label for="f-'+f.id+'">'+esc(f.label)+opt+'</label>'+sub+'<select id="f-'+f.id+'"'+req+'><option value="">wybierz…</option>'+f.opts.map(function(o){return '<option>'+esc(o)+'</option>'}).join("")+'</select><div class="err">'+esc(f.err||"Wybierz jedną z opcji.")+'</div></div>';
    if(f.type==="textarea")return '<div class="field"><label for="f-'+f.id+'">'+esc(f.label)+opt+'</label>'+sub+'<textarea id="f-'+f.id+'" rows="'+(f.rows||4)+'" placeholder="'+esc(f.ph||"")+'"'+req+'></textarea><div class="err">'+esc(f.err||"Napisz kilka słów.")+'</div></div>';
    if(f.type==="file")return '<div class="field"><label for="f-'+f.id+'">'+esc(f.label)+' <span class="opt-l">(nieobowiązkowo)</span></label>'+sub+'<input id="f-'+f.id+'" type="file" accept="image/*" multiple><p class="sub" style="margin-top:4px">W przykładzie zdjęcia nigdzie się nie wysyłają.</p></div>';
    return '<div class="field"><label for="f-'+f.id+'">'+esc(f.label)+opt+'</label>'+sub+'<input id="f-'+f.id+'" placeholder="'+esc(f.ph||"")+'" autocomplete="off"'+req+'><div class="err">'+esc(f.err||"Uzupełnij to pole.")+'</div></div>';
  }
  function priceNote(){
    var ps=SERV.map(function(x){return x.p}).filter(Boolean);if(!ps.length)return "";
    var t=C.priceNote||(CAL?(ps.some(function(x){return /^od |wycena/.test(x)})?"Cena „od” zależy od zakresu usługi. Dokładną kwotę poznasz na miejscu.":"Ceny za całą usługę, bez ukrytych dopłat."):"Ceny orientacyjne. Dokładną kwotę podamy po zapoznaniu się ze zgłoszeniem.");
    return '<p class="sub" style="margin-top:10px">'+esc(t)+'</p>';
  }
  function stepNo(n){return "Krok "+n+" z "+NSTEPS+". "}
  function build(){
    document.title=C.title;
    var b=document.body;
    var staffStep=(CAL&&!HIDE)?'<div data-step="2" hidden><h2 class="step-title">'+esc(C.staffTitle||"Do kogo?")+'</h2><p class="hint">'+stepNo(2)+esc(C.staffHint||"Wybierz osobę albo zostaw „Obojętnie”.")+'</p><div class="opts two" id="staff"></div></div>':"";
    var sDay=CAL?(HIDE?2:3):3, sForm=NSTEPS;
    var detailsStep=!CAL?'<form data-step="2" hidden id="details" novalidate><h2 class="step-title">'+esc(C.detailsTitle||"Szczegóły")+'</h2><p class="hint">'+stepNo(2)+esc(C.detailsHint||"Im więcej napiszesz, tym szybciej oddzwonimy z konkretną odpowiedzią.")+'</p>'+(C.details||[]).map(fieldHtml).join("")+'</form>':"";
    var dayStep='<div data-step="'+sDay+'" hidden><h2 class="step-title">'+(CAL?"Kiedy?":esc(C.dayTitle||"Kiedy Ci pasuje?"))+'</h2><p class="hint">'+stepNo(sDay)+(CAL?"Wybierz dzień w kalendarzu. Potem zobaczysz plan dnia: szare godziny są zajęte, zielone są wolne.":esc(C.dayHint||"Wybierz dzień, który Ci pasuje. Ostateczny termin ustalimy, gdy oddzwonimy."))+'</p><div class="month" id="month"></div><div class="dayplan" id="slots" aria-live="polite"></div></div>';
    var contactFields=CAL?(C.fields||[]).map(fieldHtml).join(""):"";
    var rodoHealth=C.health?'<p><b>Nie pytamy o powód wizyty.</b> O szczegółach porozmawiacie na miejscu.</p>':"";
    b.innerHTML=
'<div class="demo-bar" role="note"><div class="wrap"><span><b>PRZYKŁAD.</b> '+esc(C.barText||"Firma i dane są wymyślone. Nic z tej strony nigdzie nie trafia.")+'</span><a href="'+esc(C.listUrl||"lista/")+'">Inne przykłady</a></div></div>'+
'<header class="shop"><div class="wrap"><span class="tag">'+esc(C.tag)+'</span><h1>'+esc(C.name)+'</h1><div class="meta"><span><span class="stars" aria-hidden="true">★★★★★</span> '+esc(C.rating)+' ('+esc(C.reviews)+')</span><span>'+esc(hoursText())+'</span><span>'+esc(C.address||"ul. Przykładowa 1")+'</span></div></div></header>'+
'<main class="wrap"><div class="tabs" role="tablist" aria-label="Wybierz widok">'+
'<button class="tab" role="tab" id="tab-k" aria-selected="true" aria-controls="view-k">Widok klienta<small>'+esc(CAL?"Tak klient rezerwuje wizytę":"Tak klient zostawia zgłoszenie")+'</small></button>'+
'<button class="tab" role="tab" id="tab-w" aria-selected="false" aria-controls="view-w">Widok właściciela<small>Tak to widzisz na telefonie</small></button></div>'+
'<section id="view-k" role="tabpanel" aria-labelledby="tab-k"><div class="card"><ol class="steps" aria-hidden="true">'+new Array(NSTEPS+1).join("<li></li>")+'</ol>'+
'<div data-step="1"><h2 class="step-title">'+esc(C.h1||(CAL?"Zarezerwuj wizytę":"Zostaw zgłoszenie"))+'</h2><p class="hint">'+stepNo(1)+esc(C.q1)+'</p><div class="opts two" id="services"></div>'+priceNote()+'</div>'+
staffStep+detailsStep+dayStep+
'<form data-step="'+sForm+'" hidden id="form" novalidate><h2 class="step-title">Twoje dane</h2><p class="hint">'+stepNo(sForm)+esc(C.contactHint||("Tylko tyle, żeby "+C.whoN+" mógł się z Tobą skontaktować."))+'</p><div class="summary" id="sum4"></div>'+
'<div class="grid2"><div class="field"><label for="f-name">Imię</label><input id="f-name" autocomplete="given-name" required><div class="err">Wpisz imię.</div></div>'+
'<div class="field"><label for="f-tel">Telefon</label><input id="f-tel" type="tel" inputmode="tel" autocomplete="tel" required><div class="err">Wpisz numer telefonu (9 cyfr).</div></div>'+
'<div class="field" style="grid-column:1/-1"><label for="f-mail">E-mail <span class="opt-l">(nieobowiązkowo'+(CAL?", przyjdzie potwierdzenie":"")+')</span></label><input id="f-mail" type="email" autocomplete="email"><div class="err">Sprawdź adres e-mail.</div></div></div>'+
contactFields+
'<div class="rodo">'+rodoHealth+'<p><b>Twoje dane:</b> administratorem jest '+esc(C.name)+'. Używamy ich tylko do '+(CAL?"umówienia i obsługi tej wizyty":"odpowiedzi na to zgłoszenie i ewentualnej usługi")+' (art. 6 ust. 1 lit. b RODO). '+(CAL?"Kasujemy je po wizycie, chyba że przepisy każą przechowywać dłużej.":"Jeśli nie dojdzie do usługi, kasujemy je po 30 dniach.")+'</p><p>Możesz poprosić o wgląd, poprawienie lub usunięcie danych i złożyć skargę do Prezesa UODO. Pełna informacja: <a href="#" onclick="return false">Polityka prywatności</a> (w przykładzie link nie działa).</p></div>'+
'<div class="nav"><button type="button" class="btn btn-ghost" data-back>Wstecz</button><button type="submit" class="btn btn-primary">'+(CAL?"Rezerwuję":"Wyślij zgłoszenie")+'</button></div></form>'+
'<div data-step="'+(NSTEPS+1)+'" hidden class="done"><div class="tick" aria-hidden="true">✓</div><h2>'+(CAL?"Zarezerwowane!":"Zgłoszenie wysłane!")+'</h2><p>'+esc(CAL?("Czekamy na Ciebie. Jeśli coś się zmieni, zadzwoń do "+C.whoG+"."):(C.doneText||"Dziękujemy. Oddzwonimy w ciągu jednego dnia roboczego i ustalimy szczegóły."))+'</p><div class="summary" id="sum5"></div>'+
'<p class="note">'+esc(CAL?("W prawdziwej wersji klient dostaje potwierdzenie na e-mail, a "+C.whoN+" od razu widzi wizytę w kalendarzu w telefonie."):("W prawdziwej wersji zgłoszenie od razu trafia do "+C.whoG+" na telefon i do skrzynki e-mail."))+'</p>'+
'<div class="nav" style="justify-content:center"><button type="button" class="btn btn-primary" id="see-owner">Zobacz, co widzi właściciel</button><button type="button" class="btn btn-ghost" id="again">'+(CAL?"Zarezerwuj jeszcze raz":"Wyślij jeszcze jedno")+'</button></div></div>'+
'<div class="nav" id="nav"><button type="button" class="btn btn-ghost" data-back>Wstecz</button><button type="button" class="btn btn-primary" id="next" disabled>Dalej</button></div>'+
'</div></section>'+
'<section id="view-w" role="tabpanel" aria-labelledby="tab-w" hidden><div class="card"><div class="owner"><div><div class="phone" aria-label="Telefon właściciela z powiadomieniami"><div class="screen"><div class="clock" id="ph-clock"></div><div class="date" id="ph-date"></div><div id="notifs"></div></div></div></div>'+
'<div class="cal"><div class="cal-head"><h3 id="cal-title"></h3><div class="legend" id="legend"></div></div><div id="ownerbox"></div><div class="why">'+(C.why||(CAL?[
  ["Każda osoba ma swój kolor.","Od razu widać, kto jest zajęty, a kto ma wolne okienko."],
  ["Nowa wizyta pojawia się sama.","Telefon daje znać, nie trzeba nic przepisywać z kartki."],
  ["Klient widzi tylko to, co pasuje.","Nie da się zarezerwować dwóch osób na tę samą godzinę."]]:[
  ["Wszystkie zgłoszenia w jednym miejscu.","Nie giną na karteczkach ani w nieodebranych połączeniach."],
  ["Od razu wiesz, o co chodzi.","Klient opisuje sprawę, zanim oddzwonisz, więc rozmowa jest krótsza."],
  ["Ty decydujesz o terminie.","Klient podaje, kiedy mu pasuje, a Ty ustalasz godzinę przy telefonie."]])).map(function(w){return '<div><b>'+esc(w[0])+'</b> '+esc(w[1])+'</div>'}).join("")+'</div></div></div></div></section></main>'+
'<p class="foot wrap">Strona pokazowa przygotowana przez <a href="https://widoczniwmapach.github.io/">Widoczni w Mapach</a>. Firma, osoby, opinie i terminy są wymyślone.</p>';
  }

  /* ---------- kroki ---------- */
  function opt(el,o,cur,onpick){
    var b=document.createElement("button");b.type="button";b.className="opt";b.setAttribute("aria-pressed",cur===o.id?"true":"false");
    b.innerHTML='<span class="ic"'+(o.c?' style="background:'+o.c+'"':'')+'>'+esc(o.i||o.n.charAt(0))+'</span><span><b>'+esc(o.n)+'</b><span class="s">'+esc(o.s||"")+'</span></span>'+(o.p?'<span class="pr">'+(/\d/.test(o.p)?esc(o.p).replace(/ /g,"&nbsp;"):esc(o.p))+'</span>':'');
    b.onclick=function(){onpick(o.id);render();setTimeout(function(){go(st.step+1)},180)};
    el.appendChild(b);
  }
  function renderOpts(){
    var s=$("#services");s.innerHTML="";
    SERV.forEach(function(o){opt(s,{id:o.id,n:o.n,s:(CAL?dur(o.min)+(o.s?" · "+o.s:""):o.s),i:o.i,p:o.p},st.svc,function(id){if(st.svc!==id){st.svc=id;st.t=null}})});
    var m=$("#staff");if(m){m.innerHTML="";opt(m,{id:"any",n:C.anyLabel||"Obojętnie",s:"pierwsza wolna osoba",i:"★"},st.staff,function(id){st.staff=id;st.t=null});
      STAFF.forEach(function(o){opt(m,o,st.staff,function(id){st.staff=id;st.t=null})});}
  }
  function renderMonth(){
    var el=$("#month"),m=st.mon,y=m.getFullYear(),mo=m.getMonth();
    var prevOk=new Date(y,mo,0)>=first,nextOk=new Date(y,mo+1,1)<=last;
    var h='<div class="mhead"><button type="button" class="mnav" id="mprev" aria-label="Poprzedni miesiąc"'+(prevOk?'':' disabled')+'>‹</button><b>'+MONN[mo]+' '+y+'</b><button type="button" class="mnav" id="mnext" aria-label="Następny miesiąc"'+(nextOk?'':' disabled')+'>›</button></div><div class="mgrid">';
    ["pn","wt","śr","cz","pt","sb","nd"].forEach(function(n){h+='<div class="dn">'+n+'</div>'});
    var lead=(new Date(y,mo,1).getDay()+6)%7;for(var i=0;i<lead;i++)h+='<span class="md blank"></span>';
    var dim=new Date(y,mo+1,0).getDate();
    for(var dd=1;dd<=dim;dd++){
      var d=new Date(y,mo,dd),ok=dayOk(d),sel=st.day&&key(st.day)===key(d);
      var why=!inRange(d)?(openOf(d)?"niedostępny":"nieczynne"):(ok?(CAL?"są wolne godziny":"można wybrać"):"wszystko zajęte");
      h+='<button type="button" class="md" data-d="'+dd+'" aria-pressed="'+(sel?"true":"false")+'" aria-label="'+fmtDay(d)+', '+why+'"'+(ok?'':' disabled')+'>'+dd+'</button>';
    }
    h+='</div><div class="mleg"><span style="--c:var(--green-l)">'+(CAL?"są wolne godziny":"czynne")+'</span><span style="--c:#e3e8ee">'+(CAL?"brak terminów lub nieczynne":"nieczynne")+'</span></div>';
    el.innerHTML=h;
    $$(".md[data-d]",el).forEach(function(b){b.onclick=function(){st.day=new Date(y,mo,+b.getAttribute("data-d"));st.t=null;st.pora=null;render();var t=$("#slots");if(t.getBoundingClientRect().top>window.innerHeight-160)t.scrollIntoView({behavior:"smooth",block:"start"})}});
    if(prevOk)$("#mprev").onclick=function(){st.mon=new Date(y,mo-1,1);render()};
    if(nextOk)$("#mnext").onclick=function(){st.mon=new Date(y,mo+1,1);render()};
    var sl=$("#slots");
    if(!st.day){sl.innerHTML='<div class="empty">Kliknij dzień w kalendarzu'+(CAL?", żeby zobaczyć wolne i zajęte godziny.":".")+'</div>';return}
    if(!CAL){
      var P=C.pory||["Rano","W południe","Po południu","Obojętnie"];
      sl.innerHTML='<h3>'+esc(fmtDay(st.day))+': o jakiej porze?</h3><div class="pory">'+P.map(function(p,i){return '<button type="button" class="freeb" data-p="'+i+'" aria-pressed="'+(st.pora===p?"true":"false")+'">'+(st.pora===p?"✓ ":"")+esc(p)+'</button>'}).join("")+'</div>';
      $$("[data-p]",sl).forEach(function(b){b.onclick=function(){st.pora=P[+b.getAttribute("data-p")];render()}});
      return;
    }
    var o=openOf(st.day),rows=[],t;
    for(t=o[0];t<o[1];t+=STEP){var s=slotState(st.day,t),lr=rows[rows.length-1];
      if(s!=="free"&&lr&&lr.s===s)lr.b=t+STEP;else rows.push({s:s,a:t,b:t+STEP})}
    var html='<h3>Plan dnia: '+esc(fmtDay(st.day))+'</h3><p class="sub">Usługa trwa '+dur(svcLen())+'. Kliknij zieloną godzinę rozpoczęcia.</p><div class="tl">';
    rows.forEach(function(r){
      var lab=r.s==="free"?tm(r.a):tm(r.a)+"–"+tm(r.b);
      html+='<div class="tr"><div class="tt">'+lab+'</div><div class="tb">'+(r.s==="free"?'<button type="button" class="freeb" data-t="'+r.a+'" aria-pressed="'+(st.t===r.a?"true":"false")+'">'+(st.t===r.a?'✓ Wybrane: '+tm(r.a)+'–'+tm(r.a+svcLen()):'Wolne – wybierz')+'</button>':(r.s==="busy"?'<div class="busyb">Zajęte</div>':'<div class="busyb shortb">Za mało czasu na tę usługę</div>'))+'</div></div>';
    });
    sl.innerHTML=html+'</div>';
    $$("[data-t]",sl).forEach(function(b){b.onclick=function(){st.t=+b.getAttribute("data-t");render()}});
  }
  function svcPrice(id){var s=SERV.filter(function(x){return x.id===id})[0];return s?s.p:""}
  function svcName(id){var s=SERV.filter(function(x){return x.id===id})[0];return s?s.n:""}
  function staffName(id){if(!id||id==="any")return C.anyLabel||"Obojętnie";var s=STAFF.filter(function(x){return x.id===id})[0];return s?s.n:""}
  function summary(staffOverride){
    var rows=[[C.svcLabel||"Usługa",svcName(st.svc)+(CAL?" ("+dur(SERV.filter(function(x){return x.id===st.svc})[0].min)+")":"")]];
    var sp=svcPrice(st.svc);if(sp)rows.push(["Cena",sp]);
    if(CAL&&!HIDE)rows.push([C.staffLabel||"Osoba",staffOverride||staffName(st.staff)]);
    if(CAL)rows.push(["Termin",fmtDay(st.day)+", "+tm(st.t)]);else rows.push(["Pasuje mi",fmtDay(st.day)+", "+st.pora.toLowerCase()]);
    return '<dl>'+rows.map(function(r){return '<div><dt>'+esc(r[0])+'</dt><dd>'+esc(r[1])+'</dd></div>'}).join("")+'</dl>';
  }
  var S_DAY=CAL?(HIDE?2:3):3;
  function canNext(){
    if(st.step===1)return !!st.svc;
    if(CAL&&!HIDE&&st.step===2)return !!st.staff;
    if(!CAL&&st.step===2)return true;
    if(st.step===S_DAY)return CAL?(st.day&&st.t!==null):(st.day&&st.pora);
    return false;
  }
  function render(){
    renderOpts();renderMonth();
    $$("[data-step]").forEach(function(e){e.hidden=+e.getAttribute("data-step")!==st.step});
    $$(".steps li").forEach(function(li,i){li.className=i<Math.min(st.step,NSTEPS)?"on":""});
    $("#nav").hidden=st.step>=NSTEPS;
    $("#nav [data-back]").style.visibility=st.step===1?"hidden":"visible";
    $("#next").disabled=!canNext();
    if(st.step===NSTEPS&&st.svc&&st.day)$("#sum4").innerHTML=summary();
  }
  function go(n){
    if(n>st.step&&!canNext())return;
    if(!CAL&&st.step===2&&n===3&&!validate($("#details")))return;
    st.step=n;render();var c=$("#view-k .card");if(c.getBoundingClientRect().top<0)c.scrollIntoView({behavior:"smooth"});
  }

  /* ---------- walidacja ---------- */
  function validate(scope){
    var ok=true;
    function chk(el,good){var f=el.closest(".field");if(f)f.classList.toggle("bad",!good);if(!good&&ok){ok=false;el.focus()}}
    $$("input[required],select[required],textarea[required]",scope).forEach(function(el){
      var v=el.value.trim(),good=v.length>0;
      if(el.id==="f-name")good=v.length>1;
      if(el.id==="f-tel")good=/^(\+?48)?\d{9}$/.test(v.replace(/[\s-]/g,""));
      if(el.id==="f-year")good=/^\d{4}$/.test(v)&&+v>=1940&&+v<=new Date().getFullYear()+1;
      if(el.tagName==="TEXTAREA")good=v.length>=(+el.getAttribute("data-min")||10);
      chk(el,good);
    });
    var mail=$("#f-mail",scope);if(mail){var mv=mail.value.trim();chk(mail,!mv||/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mv))}
    return ok;
  }
  function val(id){var e=$("#f-"+id);return e?e.value.trim():""}

  /* ---------- auta ---------- */
  function norm(v){return String(v).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]/g,"")}
  var MAKES=window.CARS?Object.keys(window.CARS).sort(function(a,b){return a.localeCompare(b,"pl")}):[];
  var ALIAS={vw:"Volkswagen",mercedes:"Mercedes-Benz",benz:"Mercedes-Benz",mb:"Mercedes-Benz",fso:"FSO / Polonez",polonez:"FSO / Polonez",omoda:"Omoda / Jaecoo",jaecoo:"Omoda / Jaecoo",landrover:"Land Rover",rangerover:"Land Rover",alfa:"Alfa Romeo",ssang:"SsangYong",syrena:"FSO / Polonez",zuk:"FSO / Polonez",nysa:"FSO / Polonez"};
  function findMake(v){var k=norm(v);if(!k)return null;if(ALIAS[k])return ALIAS[k];for(var i=0;i<MAKES.length;i++)if(norm(MAKES[i])===k)return MAKES[i];return null}
  function fill(id,arr){var e=$(id);if(e)e.innerHTML=arr.map(function(v){return '<option value="'+esc(v)+'">'}).join("")}
  function carsInit(){
    if(!$("#f-make"))return;
    fill("#dl-make",MAKES);
    var y=[],n=new Date().getFullYear()+1;for(;n>=1970;n--)y.push(String(n));fill("#dl-year",y);
    function onMake(){var mk=findMake($("#f-make").value);fill("#dl-model",mk&&window.CARS[mk]?window.CARS[mk].slice().sort(function(a,b){return a.localeCompare(b,"pl",{numeric:true})}):[])}
    $("#f-make").addEventListener("input",onMake);$("#f-make").addEventListener("change",onMake);
    $("#f-year").addEventListener("input",function(){this.value=this.value.replace(/\D/g,"").slice(0,4)});
  }
  function carText(){if(!$("#f-make"))return "";return (findMake(val("make"))||val("make"))+" "+val("model")+" ("+val("year")+")"}

  /* ---------- wysłanie ---------- */
  function extraLine(){
    var parts=[];if($("#f-make"))parts.push(carText());
    (C.notifFields||[]).forEach(function(id){var v=val(id);if(v)parts.push(v.length>90?v.slice(0,88)+"…":v)});
    return parts;
  }
  function onSubmit(e){
    e.preventDefault();if(!validate($("#form")))return;
    var name=val("name");
    if(CAL){
      var sid=freeStaff(st.day,st.t)[0];
      booked={k:key(st.day),day:st.day,a:st.t,b:st.t+svcLen(),sid:sid,svc:svcName(st.svc),price:svcPrice(st.svc),name:name,extra:extraLine()};
      $("#sum5").innerHTML=summary(HIDE?null:staffName(sid)+(st.staff==="any"?" – przydział automatyczny":""));
    }else{
      booked={day:st.day,pora:st.pora,svc:svcName(st.svc),price:svcPrice(st.svc),name:name,extra:extraLine()};
      $("#sum5").innerHTML=summary();
    }
    dayCache={};st.step=NSTEPS+1;render();renderOwner();
  }

  /* ---------- widok właściciela ---------- */
  function renderOwner(){
    var now=new Date();$("#ph-clock").textContent=now.getHours()+":"+String(now.getMinutes()).padStart(2,"0");$("#ph-date").textContent=fmtDay(now);
    var n=$("#notifs"),box=$("#ownerbox");
    if(CAL){
      var d=booked?booked.day:days.filter(function(x){return openOf(x)})[0],o=openOf(d);
      $("#cal-title").textContent="Kalendarz: "+fmtDay(d);
      var cols=ONE?[{id:"s0",n:(STAFF[0]&&STAFF[0].n)||C.ownerName||"Kalendarz",c:COLORS[0]}]:STAFF;
      $("#legend").innerHTML=ONE?"":cols.map(function(m){return '<span style="--c:'+m.c+'">'+esc(m.n)+'</span>'}).join("");
      var rowsN=(o[1]-o[0])/STEP,rh=STEP<60?40:58;
      var g='<div class="ogrid" style="grid-template-columns:48px repeat('+cols.length+',minmax(0,1fr));grid-template-rows:auto repeat('+rowsN+','+rh+'px)"><div class="h" style="grid-row:1;grid-column:1"></div>';
      cols.forEach(function(c,ci){g+='<div class="h" style="grid-row:1;grid-column:'+(ci+2)+'">'+esc(c.n)+'</div>'});
      for(var r=0;r<rowsN;r++){var t=o[0]+r*STEP;g+='<div class="t" style="grid-row:'+(r+2)+';grid-column:1">'+(t%60===0?tm(t):"")+'</div>';cols.forEach(function(c,ci){g+='<div class="c" style="grid-row:'+(r+2)+';grid-column:'+(ci+2)+'"></div>'})}
      var P=plan(d);
      cols.forEach(function(c,ci){(P[c.id]||[]).forEach(function(ev){g+='<div class="ev" style="--c:'+c.c+';grid-row:'+((ev.a-o[0])/STEP+2)+' / span '+((ev.b-ev.a)/STEP)+';grid-column:'+(ci+2)+'"><b>'+esc(ev.svc)+'</b>'+((ev.b-ev.a)/STEP>1?tm(ev.a)+'–'+tm(ev.b):'')+'</div>'})});
      if(booked&&booked.k===key(d)){var ci=cols.map(function(c){return c.id}).indexOf(booked.sid),cc=cols[ci];
        g+='<div class="ev new" style="--c:'+cc.c+';grid-row:'+((booked.a-o[0])/STEP+2)+' / span '+((booked.b-booked.a)/STEP)+';grid-column:'+(ci+2)+'"><b>'+esc(booked.svc)+'</b>'+esc(booked.name)+'</div>'}
      box.innerHTML=g+'</div>';
      n.innerHTML=booked?'<div class="notif"><div class="app"><i></i>Kalendarz · teraz</div><b>Nowa wizyta: '+esc(booked.svc)+'</b>'+esc(fmtDay(booked.day))+', '+tm(booked.a)+(ONE?"":" · "+esc(staffName(booked.sid)))+(booked.price?' · '+esc(booked.price):'')+'<br>'+esc(booked.name)+booked.extra.map(function(x){return '<br><i>'+esc(x)+'</i>'}).join("")+'</div>'+
        (C.sms===false?'':'<div class="notif"><div class="app"><i class="sms"></i>SMS do klienta · dzień przed wizytą</div><b>Przypomnienie dla klienta</b>'+esc(C.name)+': przypominamy o wizycie '+DOW[booked.day.getDay()]+' '+tm(booked.a)+'. Do zobaczenia!<br><span class="paid">opcja dodatkowa, płatna</span></div>'):
        '<div class="notif"><div class="app"><i></i>Kalendarz · przykład</div><b>Tu pojawi się nowa wizyta</b>Zarezerwuj termin w „Widoku klienta”, a zobaczysz powiadomienie i wpis w kalendarzu.</div>';
    }else{
      $("#cal-title").textContent="Zgłoszenia";$("#legend").innerHTML="";
      var list=(C.inbox||[]).slice();
      var html='<div class="inbox">';
      if(booked)html+='<div class="msg new"><div class="mt"><b>'+esc(booked.name)+'</b><span>przed chwilą</span></div><div class="ms">'+esc(booked.svc)+(booked.price?' · '+esc(booked.price):'')+'</div>'+booked.extra.map(function(x){return '<div class="mx">'+esc(x)+'</div>'}).join("")+'<div class="mp">Pasuje: '+esc(fmtDay(booked.day))+', '+esc(booked.pora.toLowerCase())+'</div><div class="ma"><span class="chip">Oddzwoń</span><span class="chip">Odpisz e-mailem</span></div></div>';
      list.forEach(function(m){html+='<div class="msg"><div class="mt"><b>'+esc(m[0])+'</b><span>'+esc(m[1])+'</span></div><div class="ms">'+esc(m[2])+'</div><div class="mx">'+esc(m[3])+'</div><div class="mp">'+esc(m[4])+'</div></div>'});
      box.innerHTML=html+'</div>';
      n.innerHTML=booked?'<div class="notif"><div class="app"><i class="sms"></i>E-mail · teraz</div><b>Nowe zgłoszenie: '+esc(booked.svc)+'</b>'+esc(booked.name)+booked.extra.map(function(x){return '<br><i>'+esc(x)+'</i>'}).join("")+'<br>Pasuje: '+esc(DOW[booked.day.getDay()])+' '+booked.day.getDate()+'.'+(booked.day.getMonth()+1)+', '+esc(booked.pora.toLowerCase())+'</div>':
        '<div class="notif"><div class="app"><i class="sms"></i>E-mail · przykład</div><b>Tu pojawi się nowe zgłoszenie</b>Wyślij zgłoszenie w „Widoku klienta”, a zobaczysz, jak przychodzi.</div>';
    }
  }
  function tab(w){
    var k=w==="k";$("#tab-k").setAttribute("aria-selected",k);$("#tab-w").setAttribute("aria-selected",!k);
    $("#view-k").hidden=!k;$("#view-w").hidden=k;if(!k)renderOwner();
    window.scrollTo({top:$(".tabs").offsetTop-10,behavior:"smooth"});
  }

  /* ---------- start ---------- */
  build();carsInit();
  $("#next").onclick=function(){go(st.step+1)};
  $$("[data-back]").forEach(function(b){b.onclick=function(){go(st.step-1)}});
  $$("#form input,#form textarea,#form select,#details input,#details textarea,#details select").forEach(function(i){i.addEventListener("input",function(){var f=i.closest(".field");if(f)f.classList.remove("bad")})});
  $$("textarea[required]").forEach(function(t){var f=(C.details||[]).concat(C.fields||[]).filter(function(x){return "f-"+x.id===t.id})[0];if(f&&f.min)t.setAttribute("data-min",f.min)});
  $("#form").onsubmit=onSubmit;
  if($("#details"))$("#details").onsubmit=function(e){e.preventDefault();go(3)};
  $("#again").onclick=function(){booked=null;dayCache={};st={step:1,svc:null,staff:ONE?"s0":(AUTO?"any":null),day:null,t:null,pora:null,mon:new Date(first.getFullYear(),first.getMonth(),1)};$$("form").forEach(function(f){f.reset()});fill("#dl-model",[]);$$(".field.bad").forEach(function(f){f.classList.remove("bad")});render();renderOwner()};
  $("#see-owner").onclick=function(){tab("w")};
  $("#tab-k").onclick=function(){tab("k")};$("#tab-w").onclick=function(){tab("w")};
  render();renderOwner();
})();
