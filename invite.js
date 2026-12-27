(function(){
  var SITE = "https://200209-juve.github.io/CONNEXIA-/";
  var MSG = "🎉 Découvre CONNEXIA !\nConcerts, soirées, conférences, événements et produits locaux près de chez toi au Bénin 🇧🇯\n🎟️ Réserve ta place, ou publie ton événement / ton produit ici 👉 " + SITE;
  function ouvrir(){
    var fond = document.createElement("div");
    fond.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px";
    fond.innerHTML =
      '<div style="background:#fff;border-radius:16px;padding:22px;max-width:340px;width:100%;text-align:center;font-family:sans-serif">' +
      '<h3 style="margin:0 0 6px">👥 Inviter des amis</h3>' +
      '<p style="color:#555;font-size:14px;margin:0 0 18px">Partage CONNEXIA avec tes amis</p>' +
      '<button id="inv-wa" style="width:100%;padding:13px;margin-bottom:10px;border:none;border-radius:10px;background:#25D366;color:#fff;font-size:16px;font-weight:bold">💬 WhatsApp</button>' +
      '<button id="inv-fb" style="width:100%;padding:13px;margin-bottom:10px;border:none;border-radius:10px;background:#1877F2;color:#fff;font-size:16px;font-weight:bold">📘 Facebook</button>' +
      '<button id="inv-cp" style="width:100%;padding:13px;margin-bottom:10px;border:none;border-radius:10px;background:#eee;color:#333;font-size:16px;font-weight:bold">🔗 Copier le lien</button>' +
      '<button id="inv-x" style="width:100%;padding:11px;border:none;border-radius:10px;background:none;color:#888;font-size:15px">Fermer</button>' +
      '</div>';
    document.body.appendChild(fond);
    fond.onclick = function(e){ if(e.target === fond) fond.remove(); };
    fond.querySelector("#inv-x").onclick = function(){ fond.remove(); };
    fond.querySelector("#inv-wa").onclick = function(){
      window.open("https://wa.me/?text=" + encodeURIComponent(MSG), "_blank");
    };
    fond.querySelector("#inv-fb").onclick = function(){
      window.open("https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(SITE) + "&quote=" + encodeURIComponent(MSG), "_blank");
    };
    fond.querySelector("#inv-cp").onclick = function(){
      if(navigator.clipboard){ navigator.clipboard.writeText(MSG); }
      this.textContent = "✅ Copié ! Colle-le où tu veux";
    };
  }
  var btn = document.createElement("button");
  btn.textContent = "👥 Inviter des amis";
  btn.style.cssText = "position:fixed;left:14px;bottom:14px;z-index:99998;padding:12px 16px;border:none;border-radius:30px;background:#6c2bd9;color:#fff;font-size:15px;font-weight:bold;box-shadow:0 4px 14px rgba(0,0,0,.3)";
  document.body.style.paddingBottom = "96px";
  btn.onclick = ouvrir;
  document.body.appendChild(btn);
})();
