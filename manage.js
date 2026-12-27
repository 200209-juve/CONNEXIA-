(function(){
  var ADMIN = "juve200209@gmail.com";
  function headers(){
    return {"apikey":KEY,"Authorization":"Bearer "+session.access_token,"Content-Type":"application/json","Prefer":"return=minimal"};
  }
  function req(path,method,body){
    return fetch(SB+path,{method:method||"GET",headers:headers(),body:body?JSON.stringify(body):undefined})
      .then(function(r){ if(!r.ok) throw new Error("Refusé"); return r.text(); })
      .then(function(t){ return t?JSON.parse(t):[]; });
  }
  window.delPub=function(id){
    if(!confirm("Supprimer définitivement cette publication ?"))return;
    req("/rest/v1/publications?id=eq."+id,"DELETE")
      .then(function(){ alert("✅ Publication supprimée"); if(window.loadMyPubs)loadMyPubs(); loadManage(); })
      .catch(function(){ alert("❌ Suppression refusée, envoie capture à Meta AI"); });
  };
  window.claimPub=function(id){
    req("/rest/v1/publications?id=eq."+id,"PATCH",{owner_id:session.user.id})
      .then(function(){ alert("✅ Elle est à toi maintenant"); if(window.loadMyPubs)loadMyPubs(); loadManage(); })
      .catch(function(){ alert("❌ Récupération refusée, envoie capture à Meta AI"); });
  };
  function boutons(){
    document.querySelectorAll('button[onclick^="editPub"]').forEach(function(b){
      b.textContent="✏️ Modifier ma publication";
      if(b.dataset.delAdded)return;
      b.dataset.delAdded="1";
      var id=(b.getAttribute("onclick").match(/'([^']+)'/)||[])[1];
      if(!id)return;
      var d=document.createElement("button");
      d.className="alt"; d.style.cssText="width:auto;background:#c0392b;color:#fff;margin-left:6px";
      d.textContent="🗑️ Supprimer ma publication";
      d.onclick=function(){ delPub(id); };
      b.parentNode.insertBefore(d,b.nextSibling);
    });
  }
  window.loadManage=function(){
    if(!session||!session.user||session.user.email!==ADMIN)return;
    var host=$("authIn"); if(!host)return;
    var d=$("manageBox");
    if(!d){ d=document.createElement("div"); d.id="manageBox"; host.appendChild(d); }
    d.innerHTML='<h3>👑 Anciennes publications non liées (que pour toi)</h3><div id="manageOld"><p class="small">Chargement...</p></div>';
    req("/rest/v1/publications?select=*&owner_id=is.null")
      .then(function(rows){
        $("manageOld").innerHTML = rows.length
          ? rows.map(function(p){
              return '<div class="person"><b>'+esc(p.name)+'</b> <span class="small">'+esc(p.city||"")+'</span>'
                +'<button class="alt" style="width:auto" onclick="claimPub(\''+p.id+'\')">🙋 C\'est la mienne</button> '
                +'<button class="alt" style="width:auto;background:#c0392b;color:#fff" onclick="delPub(\''+p.id+'\')">🗑️ Supprimer</button></div>';
            }).join("")
          : '<p class="small">Aucune ancienne publication non liée. 🎉</p>';
      }).catch(function(){});
  };
  setInterval(boutons,1000);
  var tries=0;
  var timer=setInterval(function(){
    tries++;
    if(session&&session.user&&$("authIn")){ clearInterval(timer); loadManage(); }
    if(tries>60)clearInterval(timer);
  },1000);
    window.approvePub=function(id){
    req("/rest/v1/publications?id=eq."+id,"PATCH",{status:"approved"})
      .then(function(){ alert("✅ Publication validée, elle est visible sur le site"); loadManage(); })
      .catch(function(){ alert("❌ Validation refusée, envoie capture à Meta AI"); });
  };
  var oldLoadManage=window.loadManage;
  window.loadManage=function(){
    if(!session||!session.user||session.user.email!==ADMIN)return;
    oldLoadManage();
    var host=$("authIn"); if(!host)return;
    var d=$("pendingBox");
    if(!d){ d=document.createElement("div"); d.id="pendingBox"; host.appendChild(d); }
    d.innerHTML='<h3>⏳ Publications en attente de validation</h3><div id="pendingList"><p class="small">Chargement...</p></div>';
    req("/rest/v1/publications?select=*&status=eq.pending&order=created_at.desc")
      .then(function(rows){
        $("pendingList").innerHTML = rows.length
          ? rows.map(function(p){
              return '<div class="person" style="display:block">'
                +(p.photo_url?'<img src="'+esc(p.photo_url)+'" style="width:100%;max-height:220px;object-fit:cover;border-radius:12px">':"")
                +'<br><b>'+esc(p.nom)+'</b> <span class="small">'+esc(p.type||"")+' · '+esc(p.ville||"")+' · '+(p.prix?Number(p.prix).toLocaleString("fr-FR")+" FCFA":"Prix à discuter")+'</span>'
                +'<br><span class="small">'+esc(p.description||"")+'</span>'
                +'<br><span class="small">WhatsApp : '+esc(p.whatsapp||"")+'</span><br>'
                +'<button style="width:auto;background:#25D366;color:#fff" onclick="approvePub(\''+p.id+'\')">✅ Valider</button> '
                +'<button class="alt" style="width:auto;background:#c0392b;color:#fff" onclick="delPub(\''+p.id+'\')">🗑️ Refuser</button></div>';
            }).join("")
          : '<p class="small">Aucune publication en attente. 🎉</p>';
      }).catch(function(e){ $("pendingList").innerHTML='<p class="small">Erreur : '+esc(e.message)+'</p>'; });
  };
})();
