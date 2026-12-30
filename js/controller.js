(function(){
  const q=s=>document.querySelector(s), qa=s=>Array.from(document.querySelectorAll(s));
  const names={home:"Visão geral",html:"Editor HTML",python:"Editor Python",generator:"Geradores",network:"Redes e IP",imagebase64:"Imagem para Base64",qr:"QR Code",library:"Meus projetos",settings:"Configurações",regex:"Testador de Regex",cssLab:"Laboratório CSS",meta:"Meta tags e SEO",unicode:"Unicode e entidades",color:"Cores e contraste"};
  const keys={favorites:"lab_ui_favorites_v1",recent:"lab_ui_recent_v1",prefs:"lab_ui_prefs_v1"};
  const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||JSON.stringify(d))}catch(e){return d}};
  let favorites=read(keys.favorites,[]),recent=read(keys.recent,[]),prefs=read(keys.prefs,{});
  const toast=(m)=>{const t=q("#lab-toast");if(!t)return;t.textContent=m;t.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove("show"),2400)};
  const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
  const closeMenu=()=>{q("#lab-sidebar").classList.remove("open");q("#lab-mobile-backdrop").classList.remove("show")};
  function renderMeta(){
    qa(".lab-fav").forEach(b=>{const on=favorites.includes(b.dataset.fav);b.classList.toggle("on",on);b.textContent=on?"★":"☆"});
    q("#lab-fav-count").textContent=favorites.length;
    const saved=typeof savedItems!=="undefined"&&Array.isArray(savedItems)?savedItems.length:0;q("#lab-project-count").textContent=saved;
    const favBox=q("#lab-favorites-list");favBox.innerHTML="";
    const cards=qa(".lab-tool-card");
    const selected=cards.filter(c=>favorites.includes(c.dataset.tool));
    if(!selected.length)favBox.innerHTML='<div class="lab-empty">Marque a estrela de uma ferramenta para adicioná-la aqui.</div>';
    selected.forEach(c=>{const b=document.createElement("button");b.innerHTML='<span>★</span><strong>'+c.dataset.title+'</strong><span>Abrir →</span>';b.addEventListener("click",()=>openView(c.dataset.tool));favBox.appendChild(b)});
    const recentBox=q("#lab-recent-list");recentBox.innerHTML="";
    if(!recent.length)recentBox.innerHTML='<div class="lab-empty">As ferramentas abertas aparecerão aqui.</div>';
    recent.forEach(id=>{const c=cards.find(x=>x.dataset.tool===id);if(!c)return;const b=document.createElement("button");b.innerHTML='<span>◷</span><strong>'+c.dataset.title+'</strong><span>Abrir →</span>';b.addEventListener("click",()=>openView(id));recentBox.appendChild(b)});
  }
  function filterCards(query){const v=(query||"").trim().toLowerCase();qa(".lab-tool-card").forEach(c=>{c.style.display=(!v||(c.dataset.title+" "+c.dataset.desc+" "+c.textContent).toLowerCase().includes(v))?"flex":"none"})}
  function openView(view){
    if(!names[view])return;
    document.body.classList.remove("lab-devtool-open");
    document.body.classList.toggle("lab-active-html",view==="html");
    closeMenu();
    q("#lab-breadcrumb").textContent=names[view];
    qa(".lab-nav button").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
    if(view==="home"){document.body.classList.remove("lab-workspace-open");q("#lab-dashboard").hidden=false;q("#lab-settings").hidden=true;return}
    if(view==="settings"){document.body.classList.remove("lab-workspace-open");q("#lab-dashboard").hidden=true;q("#lab-settings").hidden=false;return}
    if(window.LabDevTools&&window.LabDevTools.has(view)){
      document.body.classList.remove("lab-workspace-open");
      q("#lab-dashboard").hidden=true;q("#lab-settings").hidden=true;
      document.body.classList.add("lab-devtool-open");
      window.LabDevTools.open(view);
      recent=[view,...recent.filter(x=>x!==view)].slice(0,5);save(keys.recent,recent);renderMeta();
      return;
    }
    q("#lab-dashboard").hidden=true;q("#lab-settings").hidden=true;
    const legacy=q('.lang-btn[data-lang="'+view+'"]');
    if(legacy)legacy.click();
    document.body.classList.add("lab-workspace-open");
    recent=[view,...recent.filter(x=>x!==view)].slice(0,5);save(keys.recent,recent);renderMeta();
    setTimeout(()=>{if(typeof editor!=="undefined"&&editor&&typeof editor.layout==="function")editor.layout()},120);
  }
  qa(".lab-nav button").forEach(b=>b.addEventListener("click",()=>openView(b.dataset.view)));
  qa(".lab-tool-card").forEach(c=>{
    c.addEventListener("click",e=>{if(e.target.closest(".lab-fav"))return;openView(c.dataset.tool)});
    c.querySelector(".lab-fav").addEventListener("click",e=>{e.stopPropagation();const id=e.currentTarget.dataset.fav;favorites=favorites.includes(id)?favorites.filter(x=>x!==id):[...favorites,id];save(keys.favorites,favorites);renderMeta();toast(favorites.includes(id)?"Adicionada aos favoritos":"Removida dos favoritos")});
  });
  q("#lab-menu-toggle").addEventListener("click",()=>{q("#lab-sidebar").classList.toggle("open");q("#lab-mobile-backdrop").classList.toggle("show")});
  const sidebarCollapse=q("#lab-sidebar-collapse");
  const sidebarPrefKey="lab_sidebar_collapsed_v1";
  const applySidebarState=collapsed=>{
    document.body.classList.toggle("lab-sidebar-collapsed",collapsed);
    if(sidebarCollapse){
      sidebarCollapse.setAttribute("aria-label",collapsed?"Expandir menu lateral":"Recolher menu lateral");
      sidebarCollapse.title=collapsed?"Expandir menu":"Recolher menu";
      sidebarCollapse.textContent=collapsed?"›":"‹";
    }
    try{localStorage.setItem(sidebarPrefKey,collapsed?"1":"0")}catch(e){}
    setTimeout(()=>{if(typeof editor!=="undefined"&&editor&&typeof editor.layout==="function")editor.layout()},280);
  };
  let sidebarStartsCollapsed=false;
  try{sidebarStartsCollapsed=localStorage.getItem(sidebarPrefKey)==="1"}catch(e){}
  applySidebarState(sidebarStartsCollapsed);
  sidebarCollapse?.addEventListener("click",()=>applySidebarState(!document.body.classList.contains("lab-sidebar-collapsed")));
  q("#lab-mobile-backdrop").addEventListener("click",closeMenu);
  q("#lab-dashboard-search").addEventListener("input",e=>filterCards(e.target.value));
  q("#lab-global-search").addEventListener("input",e=>{const query=e.target.value;openView("home");q("#lab-dashboard-search").value=query;filterCards(query);q("#lab-dashboard-search").focus()});
  q("#lab-dashboard-search").addEventListener("keydown",e=>{if(e.key==="Enter"){const c=qa(".lab-tool-card").find(x=>x.style.display!=="none");if(c)openView(c.dataset.tool)}});
  q("#lab-date").textContent=new Date().toLocaleDateString("pt-BR",{weekday:"long",day:"2-digit",month:"long"});
  q("#lab-compact-toggle").addEventListener("click",()=>{document.body.classList.toggle("lab-compact");prefs.compact=document.body.classList.contains("lab-compact");save(keys.prefs,prefs);toast("Preferência de cartões atualizada")});
  q("#lab-motion-toggle").addEventListener("click",()=>{document.body.classList.toggle("lab-reduce-motion");prefs.motion=document.body.classList.contains("lab-reduce-motion");save(keys.prefs,prefs);toast("Preferência de animações atualizada")});
  q("#lab-clear-history").addEventListener("click",()=>{recent=[];save(keys.recent,recent);renderMeta();toast("Histórico recente limpo")});
  q("#lab-clear-favorites").addEventListener("click",()=>{favorites=[];save(keys.favorites,favorites);renderMeta();toast("Favoritos limpos")});
  if(prefs.compact)document.body.classList.add("lab-compact");
  if(prefs.motion)document.body.classList.add("lab-reduce-motion");
  renderMeta();
  const originalUpdate=window.updateSavedBadge;
  if(typeof originalUpdate==="function"){const old=window.updateSavedBadge;window.updateSavedBadge=function(){old();q("#lab-project-count").textContent=typeof savedItems!=="undefined"&&Array.isArray(savedItems)?savedItems.length:0}}
  window.labOpenView=openView;
  window.addEventListener("storage",renderMeta);
})();

