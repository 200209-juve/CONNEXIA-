(function(){
var origFetch=window.fetch;
window.fetch=function(url,opt){
  try{
    if(opt&&opt.body&&typeof opt.body==="string"&&session&&session.user){
      var u=String(url);
      if(u.indexOf("/rest/v1/publications")>-1&&(opt.method==="POST")){
        var b=JSON.parse(opt.body);
        if(Array.isArray(b))b.forEach(function(x){x.owner_id=session.user.id;});
        else b.owner_id=session.user.id;
        opt.body=JSON.stringify(b);
      }
      if(u.indexOf("/rest/v1/commandes")>-1&&(opt.method==="POST")){
        var c=JSON.parse(opt.body);
        if(Array.isArray(c))c.forEach(function(x){x.buyer_id=session.user.id;});
        else c.buyer_id=session.user.id;
        opt.body=JSON.stringify(c);
      }
    }
  }catch(e){}
  return origFetch(url,opt);
};
var myPubs=[];
function box(){
  var host=$("authIn");if(!host||$("myPubsBox"))return;
  var d=document.createElement("div");
  d.id="myPubsBox";
  d.innerHTML='<h3>🔔 Mes notifications</h3><div id="myNotifs"><p class="small">Aucune notification.</p></div>'
  +'<h3>📝 Mes publications</h3><p class="small">Modifie le lieu, la date, le prix ou la photo quand tu veux. Les acheteurs seront prévenus.</p>'
  +'<div id="myPubs"><p class="small">Chargement...</p></div>';
  host.appendChild(d);
}
function loadNotifs(){
  api("/rest/v1/notifications?select=*&user_id=eq."+session.user.id+"&order=created_at.desc&limit=20")
  .then(function(rows){
    if(!rows||!rows.length)return;
    $("myNotifs").innerHTML=rows.map(function(n){
      return '<div class="person"><span>'+esc(n.contenu)+'</span></div>';
    }).join("");
  }).catch(function(){});
}
window.loadMyPubs=function(){
  if(!session||!session.user)return;
  box();loadNotifs();
  api("/rest/v1/publications?select=*&owner_id=eq."+session.user.id+"&order=created_at.desc")
  .then(function(rows){
    myPubs=rows||[];
    if(!myPubs.length){$("myPubs").innerHTML='<p class="small">Aucune publication liée à ton compte pour le moment. Publie quelque chose en étant connecté, elle apparaîtra ici.</p>';return;}
    $("myPubs").innerHTML=myPubs.map(function(p,i){
      return '<div class="person" style="display:block">'
      +'<b>'+esc(p.nom)+'</b> <span class="small">('+esc(p.status==="approved"?"✅ Validée":"⏳ En attente")+")</span><br>"
      +'<span class="small">'+esc(p.ville||"")+" "+esc(p.lieu||"")+" "+esc(p.date_event||"")+" "+esc(p.heure||"")+"</span><br>"
      +'<button class="alt" style="width:auto;padding:8px 14px" onclick="toggleEdit('+i+')">✏️ Modifier</button>'
      +'<button class="alt" style="width:auto;padding:8px 14px;background:#c0392b;color:#fff;margin-left:6px" onclick="delPub(\''+p.id+'\')">🗑️ Supprimer</button>'
        +'<div id="edit'+i+'" style="display:none">'
      +'<label>Nom</label><input id="e_nom'+i+'" value="'+esc(p.nom||"")+'">'
      +'<label>Ville</label><input id="e_ville'+i+'" value="'+esc(p.ville||"")+'">'
      +'<label>Lieu</label><input id="e_lieu'+i+'" value="'+esc(p.lieu||"")+'">'
      +'<label>Date</label><input id="e_date'+i+'" value="'+esc(p.date_event||"")+'">'
      +'<label>Heure</label><input id="e_heure'+i+'" value="'+esc(p.heure||"")+'">'
      +'<label>Prix en FCFA</label><input id="e_prix'+i+'" type="number" value="'+esc(p.prix||0)+'">'
      +'<label>Description</label><textarea id="e_desc'+i+'" rows="3">'+esc(p.description||"")+'</textarea>'
      +'<label>Ton WhatsApp</label><input id="e_wa'+i+'" value="'+esc(p.whatsapp||"")+'">'
      +'<label>Nouvelle photo, laisse vide pour garder l\'ancienne</label><input id="e_photo'+i+'" type="file" accept="image/*">'
      +'<button onclick="saveEdit('+i+')">Enregistrer les modifications</button>'
      +'<p id="e_msg'+i+'"></p><div id="e_buyers'+i+'"></div>'
      +'</div></div>';
    }).join("");
  }).catch(function(e){$("myPubs").innerHTML='<p class="small">Erreur : '+esc(e.message)+"</p>";});
};
window.toggleEdit=function(i){
  var d=$("edit"+i);
  d.style.display=d.style.display==="none"?"block":"none";
};
function uploadPhoto(file){
  var name=Date.now()+"-"+file.name.replace(/[^a-zA-Z0-9.]/g,"_");
  return fetch(SB+"/storage/v1/object/photos/"+name,{
    method:"POST",
    headers:{"apikey":KEY,"Authorization":"Bearer "+session.access_token,"Content-Type":file.type,"x-upsert":"true"},
    body:file
  }).then(function(r){
    if(!r.ok)throw new Error("Photo refusée");
    return SB+"/storage/v1/object/public/photos/"+name;
  });
}
window.saveEdit=function(i){
  var p=myPubs[i];
  var data={
    nom:$("e_nom"+i).value.trim(),
    ville:$("e_ville"+i).value.trim(),
    lieu:$("e_lieu"+i).value.trim(),
    date_event:$("e_date"+i).value.trim(),
    heure:$("e_heure"+i).value.trim(),
    prix:Number($("e_prix"+i).value||0),
    description:$("e_desc"+i).value.trim(),
    whatsapp:cleanTel($("e_wa"+i).value)
  };
  var changes=[];
  if(data.lieu!==(p.lieu||""))changes.push("le lieu est maintenant : "+data.lieu);
  if(data.date_event!==(p.date_event||""))changes.push("la date est maintenant : "+data.date_event);
  if(data.heure!==(p.heure||""))changes.push("l'heure est maintenant : "+data.heure);
  if(data.prix!==Number(p.prix||0))changes.push("le prix est maintenant : "+money(data.prix));
  var file=$("e_photo"+i).files[0];
  $("e_msg"+i).textContent="Enregistrement...";
  var start=file?uploadPhoto(file).then(function(url){data.photo_url=url;}):Promise.resolve();
  start.then(function(){
    return api("/rest/v1/publications?id=eq."+p.id,{method:"PATCH",body:JSON.stringify(data)});
  }).then(function(){
    $("e_msg"+i).textContent="✅ Modifications enregistrées.";
    if(!changes.length)return;
    var texte="🔔 Modification sur "+data.nom+" : "+changes.join(", ")+".";
    return api("/rest/v1/commandes?select=*&publication_id=eq."+p.id).then(function(cmds){
      cmds=cmds||[];
      var seen={},notifs=[];
      cmds.forEach(function(c){
        if(c.buyer_id&&c.buyer_id!==session.user.id&&!seen[c.buyer_id]){
          seen[c.buyer_id]=1;
          notifs.push({user_id:c.buyer_id,contenu:texte});
        }
      });
      var wa=cmds.filter(function(c){return c.acheteur_whatsapp;});
      if(wa.length){
        $("e_buyers"+i).innerHTML="<p class='small'>Préviens tes acheteurs sur WhatsApp :</p>"+wa.map(function(c){
          var msg="Bonjour "+(c.acheteur||"")+", "+texte+" Merci de ta confiance, CONNEXIA.";
          return '<a href="https://wa.me/'+cleanTel(c.acheteur_whatsapp)+'?text='+encodeURIComponent(msg)+'" target="_blank"><button class="alt">WhatsApp ' +esc(c.acheteur||c.acheteur_whatsapp)+"</button></a>";
        }).join("");
      }
      if(notifs.length){
        return api("/rest/v1/notifications",{method:"POST",body:JSON.stringify(notifs)});
      }
    });
  }).then(function(){setTimeout(loadMyPubs,1500);})
  .catch(function(e){$("e_msg"+i).textContent="❌ Erreur : "+e.message;});
};
var tries=0;
var timer=setInterval(function(){
  tries++;
  if(session&&session.user&&myProfile){clearInterval(timer);loadMyPubs();}
  if(tries>60)clearInterval(timer);
},1000);
})();
