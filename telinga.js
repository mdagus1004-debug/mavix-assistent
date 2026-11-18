(function() {
  let recognition = null;
  let telingaJalan = false;
  let sudahCekSupport = false;

  function buatTelingaHP(){
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if(!SR){
      document.getElementById("status").innerText = "HP ni tak support telinga auto Bos, pakai Chrome ya.";
      return null;
    }
    const r = new SR();
    r.lang = "id-ID";
    r.continuous = false;
    r.interimResults = false;
    r.maxAlternatives = 1;

    r.onstart = function(){
      document.getElementById("btnMic").textContent = "🟢 AUTO";
      document.getElementById("btnMic").classList.add("on");
      document.getElementById("status").innerText = "Auto dengar... ngomong aja Bos.";
    };

    r.onresult = function(event){
      let teks = event.results[0][0].transcript.trim();
      console.log("Dengar:", teks);
      if(!teks) return;

      let bersih = teks.toLowerCase().replace(/[.,!?;:\s]+$/g, "").trim();
      if(bersih === "terima kasih") return;

      document.getElementById("cari").value = teks;
      if(typeof kirim === "function") kirim();
    };

    r.onerror = function(e){
      console.log("Telinga error:", e.error);
      if(e.error === "not-allowed" || e.error === "service-not-allowed"){
        document.getElementById("status").innerText = "Mic kena Block Bos, tekan gembok atas → Allow Mic.";
        telingaJalan = false;
        document.getElementById("btnMic").textContent = "🎤";
        document.getElementById("btnMic").classList.remove("on");
      }
    };

    r.onend = function(){
      if(telingaJalan){
        setTimeout(()=>{
          if(!telingaJalan) return;
          try{ r.start(); }catch(e){ }
        }, 300);
      } else {
        document.getElementById("btnMic").textContent = "🎤";
        document.getElementById("btnMic").classList.remove("on");
      }
    };

    return r;
  }

  function mulaTelingaHP(){
    if(telingaJalan) return;
    if(!recognition && !sudahCekSupport){
      sudahCekSupport = true;
      recognition = buatTelingaHP();
    }
    if(!recognition) return;
    telingaJalan = true;
    try{ recognition.start(); }catch(e){ 
      console.log("Gagal start:", e);
    }
  }

  // --- TAMBAHKAN BARIS INI AGAR TOMBOL BISA AKSES ---
  window.toggleMic = function(){
    if(telingaJalan){
      telingaJalan = false;
      try{ recognition.stop(); }catch(e){}
      document.getElementById("btnMic").textContent = "🎤";
      document.getElementById("btnMic").classList.remove("on");
      document.getElementById("status").innerText = "Siap Bos...";
    } else {
      mulaTelingaHP();
    }
  };

  window.addEventListener("load", ()=>{
    document.getElementById("status").innerText = "Tekan 🎤 buat aktifkan auto-dengar Bos.";
  });
})();
