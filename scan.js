(function(){
let btn=document.createElement('button');
btn.textContent='📷 Scanner ticket';
btn.style.cssText='position:fixed;bottom:90px;right:16px;z-index:9999;background:#7c3aed;color:#fff;border:0;padding:14px 18px;border-radius:30px;font-weight:bold;box-shadow:0 4px 14px rgba(0,0,0,.3)';
document.body.appendChild(btn);
let box,scanner,busy=false;
btn.onclick=function(){
 if(box){box.remove();box=null;if(scanner)scanner.stop().catch(()=>{});return;}
 box=document.createElement('div');
 box.style.cssText='position:fixed;inset:0;z-index:10000;background:#111;color:#fff;padding:20px;text-align:center';
 box.innerHTML='<h2>Scanner un ticket</h2><div id="reader" style="max-width:400px;margin:auto"></div><div id="scanResult" style="font-size:20px;font-weight:bold;margin-top:20px">Vise le QR code</div><button id="closeScan" style="margin-top:20px;padding:12px 24px;border-radius:20px;border:0">Fermer</button>';
 document.body.appendChild(box);
 document.getElementById('closeScan').onclick=()=>btn.onclick();
 let s=document.createElement('script');
 s.src='https://unpkg.com/html5-qrcode';
 s.onload=function(){
  scanner=new Html5Qrcode('reader');
  scanner.start({facingMode:'environment'},{fps:10,qrbox:250},onScan,()=>{});
 };
 document.head.appendChild(s);
};
async function onScan(text){
 if(busy)return; busy=true;
 let r=document.getElementById('scanResult');
 let parts=text.split('|');
 if(parts[0]!=='CONNEXIA'||!parts[1]){r.textContent='🔴 QR invalide';setTimeout(()=>busy=false,2000);return;}
 let id=parts[1].trim();
 r.textContent='⏳ Vérification...';
 try{
  let h={apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json',Prefer:'return=representation'};
  let res=await fetch(SB+'/rest/v1/commandes?id=eq.'+id+'&select=*',{headers:h});
  let data=await res.json();
  if(!data.length){r.textContent='🔴 Ticket introuvable';}
  else if(data[0].entre){r.innerHTML='🔴 DÉJÀ SCANNÉ<br>'+data[0].acheteur;}
  else{
   let up=await fetch(SB+'/rest/v1/commandes?id=eq.'+id+'&entre=eq.false',{method:'PATCH',headers:h,body:JSON.stringify({entre:true})});
   let upd=await up.json();
   if(upd.length){r.innerHTML='🟢 ENTRÉE VALIDÉE<br>'+data[0].acheteur+'<br>'+data[0].quantite+' place(s)';}
   else{r.textContent='🔴 DÉJÀ SCANNÉ';}
  }
 }catch(e){r.textContent='⚠️ Erreur connexion, réessaie';}
 setTimeout(()=>busy=false,3000);
}
})();
