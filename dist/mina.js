/* MINA Official — guardian-authorized generic PV; public GitHub Pages only. */
(() => {
  'use strict';
  const origin='https://djnaoyaman.github.io', root='/mosimo/';
  const site='mosimo', stream='G-H8FLV1B8H1', container='GTM-5C8NB8QH';
  const routes=new Set(/*MINA_ROUTES*/[]);
  const consent='mina:consent:mosimo:v1', preview='mina:mosimo:exclude', disable='ga-disable-'+stream;
  const denyKeys=new Set(['mina:production','mina:opt-out','mina_internal','mina_analytics_disabled','mina.kpp.internal','kpp_internal','mina.kikizake.internal','buncho.analytics.qa','mina:preview','mina_no_track','sanrei_analytics_debug']);
  const on=x=>/^(1|true|yes|on)$/i.test(String(x??'').trim());
  const denied=x=>String(x??'').trim().toLowerCase()==='denied';
  const isInternal=k=>denyKeys.has(k)||/^mina[:_](?:production|preview|internal|opt[-_]?out|no[-_]?track|analytics[-_]?disabled|qa|test|debug)(?:$|[:_-])/i.test(k);
  const isProduction=k=>isInternal(k)&&!/^mina[:_](?:opt[-_]?out|no[-_]?track|analytics[-_]?disabled)(?:$|[:_-])/i.test(k);
  const norm=()=>location.pathname.replace(/\/index\.html$/,'/');
  const robot=()=>document.querySelector('meta[name="robots" i][content*="noindex" i]');
  const canonical=()=>document.querySelector('link[rel="canonical"]')?.getAttribute('href');
  const button=document.querySelector('[data-mina-settings]');
  if(window.__minaMosimo||!button||robot()||location.origin!==origin||!routes.has(norm())||canonical()!==origin+norm()||window.top!==window.self)return;
  let locked=false,ready=false,last='',started=false,stopped=false,failed=false;
  const fields=Object.freeze({site_id:site,site_category:'education',content_group:'site',page_location:origin+root,page_title:'MINA / mosimo',page_referrer:''});
  const privacy={ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',personalization_storage:'denied'};
  // Check every legacy marker even when another marker blocks measurement already.
  // Production/test flags persist for the tab when SPA navigation or reload removes them.
  // Only explicit production/QA markers propagate across MINA paths in the same tab.
  // Ordinary query/hash exclusion and refusal remain separate from shared production state.
  const refusalParam=k=>/^(?:analytics[:_-]consent|mina[:_](?:opt[-_]?out|no[-_]?track|analytics[-_]?disabled))(?:$|[:_-])/i.test(k);
  const explicitProduction=k=>!refusalParam(k)&&(isProduction(String(k).trim().toLowerCase())||/^(?:qa|debug|preview|test|gtm_)/i.test(k)||
    /^(?:analytics|release|gtm|gtag)(?:$|[:_-])/i.test(k)||
    /^mina[:_](?:production|preview|internal|qa|test|debug)(?:$|[:_-])/i.test(k));
  const productionParams=q=>[...q].some(([k,v])=>explicitProduction(k)||(/^via$/i.test(k)&&/^test$/i.test(v)));
  function shareProduction(){
    locked=true;
    sessionStorage.setItem('mina:preview','1');
    sessionStorage.setItem('mina:production','1');
  }
  function forbidden(k,v){
    k=String(k).trim().toLowerCase();
    if(isInternal(k)&&on(v)){if(isProduction(k))shareProduction();return true;}
    return /^analytics[:_-]consent(?:$|[:_-])/i.test(k)&&denied(v);
  }
  function storageBlocked(storage){
    let blocked=false;
    for(let i=0;i<storage.length;i++){
      const k=storage.key(i);
      if(k!==null&&forbidden(k,storage.getItem(k)))blocked=true;
    }
    return blocked;
  }
  function cookieBlocked(){
    let blocked=false;
    for(const pair of document.cookie.split(';')){
      const i=pair.indexOf('=');
      if(i>=0&&forbidden(pair.slice(0,i),pair.slice(i+1)))blocked=true;
    }
    return blocked;
  }
  // Parse raw fragment structure before decoding: an encoded value must not
  // impersonate an independent preview parameter. A wholly encoded legacy
  // fragment is unwrapped once; decode individual keys, not ordinary values.
  function fragmentInfo(hash){
    let fragment=String(hash||'').replace(/^#/,'').replace(/^\/+/, '');
    let malformed=false;
    const decode=value=>{try{return decodeURIComponent(value);}catch{malformed=true;return value;}};
    // A wholly encoded legacy fragment is unwrapped once, as before. Mixed
    // encodings never turn escaped reader values into independent keys.
    if(!/[?=&]/.test(fragment))fragment=decode(fragment).replace(/^\/+/, '');
    else {
      const encodedQuestion=fragment.search(/%3f/i), boundary=fragment.search(/[?=&]|%3d|%26/i);
      if(encodedQuestion>=0&&(boundary<0||encodedQuestion<boundary)){
        const tail=fragment.slice(encodedQuestion+3).split('&').map(part=>{
          const encodedEquals=part.search(/%3d/i), rawEquals=part.indexOf('=');
          return encodedEquals>=0&&(rawEquals<0||encodedEquals<rawEquals)
            ?part.slice(0,encodedEquals)+'='+part.slice(encodedEquals+3):part;
        }).join('&');
        fragment=fragment.slice(0,encodedQuestion)+'?'+tail;
      }
    }
    const question=fragment.indexOf('?');
    const before=question>=0?fragment.slice(0,question):fragment;
    const query=question>=0&&!/[=&]/.test(before)?fragment.slice(question+1):fragment;
    const key=decode(before.split(/[=&]/,1)[0]);
    return {fragment,query,key,malformed};
  }
  function observe(){
    try{
      const searchParams=new URLSearchParams(location.search);
      if(productionParams(searchParams)||window.__MINA_INTERNAL__)shareProduction();
      const localDeny=storageBlocked(localStorage),sessionDeny=storageBlocked(sessionStorage),cookieDeny=cookieBlocked();
      const hash=location.hash||'', info=fragmentInfo(hash), fragment=info.fragment;
      const params=[searchParams,new URLSearchParams(info.query),new URLSearchParams(fragment)];
      if(params.some(productionParams)||explicitProduction(info.key))shareProduction();
      // A legacy hash path can begin with a slash or contain encoded query markers.
      // Observe them before the app normalizes the URL; never unlock in this tab.
      if(info.malformed||refusalParam(info.key)||/[?=]/.test(fragment)||/^(?:preview|debug|qa|test|gtm_)/i.test(info.key))locked=true;
      if(params.some(q=>[...q].some(([k,v])=>/^(?:qa|debug|preview|test|gtm_)/i.test(k)||/^(qa|debug|preview|test|analytics|release|mina_preview|mina_internal|mina_no_track|gtm|gtag)(?:$|[-_])/i.test(k)||(/^via$/i.test(k)&&/^test$/i.test(v))))||/^#(?:preview|debug|qa|test|gtm_)/i.test(hash))locked=true;
      if(params.some(q=>[...q].some(([k,v])=>/^(mina_internal|mina_no_track)$/i.test(k)&&on(v))))locked=true;
      // The public routes do not require a query. Reject any query, even after SPA normalization.
      if(location.search||hash.includes('?')||on(sessionStorage.getItem(preview))||window.__MINA_INTERNAL__)locked=true;
      if(locked)sessionStorage.setItem(preview,'1');
      return localDeny||sessionDeny||cookieDeny;
    }catch{locked=true;try{sessionStorage.setItem(preview,'1');}catch{}return true;}
  }
  function choice(){
    const legacyDeny=observe();
    try {
      if(locked||legacyDeny||failed||location.origin!==origin||robot()||!routes.has(norm())||canonical()!==origin+norm()||
        window.top!==window.self||navigator.webdriver||/Codex|ChatGPT|Headless|Playwright|Googlebot|Google-InspectionTool|bingbot|crawler|spider/i.test(navigator.userAgent||'')||
        navigator.globalPrivacyControl||on(navigator.doNotTrack)||on(window.doNotTrack)||window.minaOptOut||window.__MINA_INTERNAL__||
        (window[disable]&&!stopped)||Object.keys(window).some(k=>/^ga-disable-/i.test(k)&&k!==disable&&window[k]))return 'blocked';
      return localStorage.getItem(consent)==='guardian-granted'?'granted':'denied';
    }catch{return 'blocked';}
  }
  function tag(){window.dataLayer.push(arguments);}
  function stop(){
    if(!started||stopped)return;
    stopped=true;window[disable]=true;
    try{tag('consent','update',{...privacy,analytics_storage:'denied'});}catch{}
  }
  function refresh(){
    const state=choice();
    if(state!=='granted'||!ready){if(started&&(state!=='granted'||!ready))stop();}
    else if(!stopped&&!document.prerendering)try{
      if(!started){
        if(window.gtag||window.google_tag_manager||document.querySelector('script[src*="googletagmanager.com/"]')){failed=true;return;}
        started=true;window.dataLayer=window.dataLayer||[];
        tag('consent','default',{...privacy,analytics_storage:'granted'});
        tag('set',{...fields,send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,ads_data_redaction:true,url_passthrough:false});
        window.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});
        const script=document.createElement('script');script.async=true;script.referrerPolicy='no-referrer';
        script.src='https://www.googletagmanager.com/gtm.js?id='+container;
        script.onerror=()=>{failed=true;stop();};
        document.head.appendChild(script);
      }
      // Count once for each distinct canonical document view; never send the case, exercise, answer or hash.
      if(last!==norm() && choice()==='granted'){tag('event','page_view',{...fields,send_to:stream});last=norm();}
    }catch{failed=true;stop();}
    yes.disabled=state==='blocked';
    status.textContent=failed?'解析を開始できませんでした。':state==='blocked'?'この環境ではアクセス解析を停止しています。':state==='denied'?'アクセス解析はオフです。':stopped?'再読み込み後にオンになります。':'アクセス解析はオンです。';
  }
  const dialog=document.createElement('dialog');dialog.id='mina-privacy';dialog.setAttribute('aria-labelledby','mina-privacy-title');
  dialog.innerHTML='<h2 id="mina-privacy-title">保護者の方へ</h2><p>許可した場合のみ、Google アナリティクスのCookieを使ってサイト全体の閲覧数を集計します。個別の事例・練習・回答・検索語・入力内容は送りません。広告には利用しません。いつでも設定を変更できます。</p><p role="status"></p><div><button type="button" data-mina-no>許可しない</button> <button type="button" data-mina-yes>保護者として許可する</button></div><button type="button" data-mina-close>閉じる</button>';
  document.body.append(dialog);
  const yes=dialog.querySelector('[data-mina-yes]'),no=dialog.querySelector('[data-mina-no]'),status=dialog.querySelector('[role="status"]');
  button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls',dialog.id);
  function choose(v){if(v==='guardian-granted'&&choice()==='blocked')return;try{localStorage.setItem(consent,v);}catch{locked=true;stop();}refresh();dialog.close();}
  yes.addEventListener('click',()=>choose('guardian-granted'));no.addEventListener('click',()=>choose('denied'));
  button.addEventListener('click',()=>{refresh();dialog.showModal();});
  dialog.querySelector('[data-mina-close]').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>button.focus({preventScroll:true}));
  function monitor(){if(observe()||locked)stop();}
  window.__minaMosimo=Object.freeze({
    before:monitor,
    rendered:()=>{ready=true;refresh();},
    invalid:()=>{ready=false;last='';stop();refresh();}
  });
  ['pageshow','storage'].forEach(e=>window.addEventListener(e,refresh));
  ['hashchange','popstate'].forEach(e=>window.addEventListener(e,monitor));
  ['visibilitychange','prerenderingchange'].forEach(e=>document.addEventListener(e,refresh));
  observe();
})();
