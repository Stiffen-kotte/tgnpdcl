window.runCloudAutomation = function(rawPayload) {
  try {
    // 1. Visual proof banner so we KNOW script executed
    var bar = document.getElementById('autoFillBanner');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'autoFillBanner';
      bar.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;background:#0d3b66;color:#fff;font-size:12px;font-weight:bold;padding:6px 10px;text-align:center;';
      bar.innerText = 'Auto-Fill Running...';
      document.body.appendChild(bar);
    }

    if (!rawPayload) { bar.innerText = 'Error: Empty Payload'; return; }
    var data = (typeof rawPayload === "string") ? JSON.parse(rawPayload) : rawPayload;

    function getAllDocs() {
      var docs = [document];
      try {
        for (var i = 0; i < window.frames.length; i++) {
          if (window.frames[i].document) docs.push(window.frames[i].document);
        }
      } catch (e) {}
      return docs;
    }

    function queryAllDocs(selector) {
      var results = [];
      var docs = getAllDocs();
      for (var d = 0; d < docs.length; d++) {
        try {
          var list = docs[d].querySelectorAll(selector);
          for (var j = 0; j < list.length; j++) results.push(list[j]);
        } catch (e) {}
      }
      return results;
    }

    function setVal(el, val) {
      if (!el || !val) return false;
      el.focus();
      el.value = val;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      el.dispatchEvent(new Event('blur', { bubbles: true }));
      return true;
    }

    function selectByText(sel, text) {
      if (!sel || !text) return false;
      var target = text.toUpperCase().replace(/[^A-Z0-9]/g, "");
      for (var i = 0; i < sel.options.length; i++) {
        var optTxt = (sel.options[i].text || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
        var optVal = (sel.options[i].value || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
        if (optTxt.indexOf(target) > -1 || (optVal && optVal.indexOf(target) > -1)) {
          if (sel.selectedIndex !== i) {
            sel.selectedIndex = i;
            sel.dispatchEvent(new Event('change', { bubbles: true }));
            return true;
          }
          return true;
        }
      }
      return false;
    }

    var attempts = 0;
    var timer = setInterval(function() {
      attempts++;
      if (attempts > 20) {
        clearInterval(timer);
        bar.style.background = '#b45309';
        return;
      }

      var selects = queryAllDocs('select');
      var passInputs = queryAllDocs('input[type="password"]');
      var passInp = passInputs.length > 0 ? passInputs[0] : null;

      // STAGE 1: CIRCLE & ERO SELECTION
      if (!passInp && selects.length >= 2) {
        var circleSel = selects[0];
        var eroSel = selects[1];

        var cMatched = selectByText(circleSel, data.circle || "BHADRADRI");
        if (!cMatched) cMatched = selectByText(circleSel, "KOTHAGUDEM");

        if (!cMatched) {
          bar.innerText = 'Circle not matched: ' + (data.circle || '') + ' (Total: ' + circleSel.options.length + ')';
          return;
        }

        bar.innerText = 'Circle OK -> Waiting for ERO...';

        if (eroSel && eroSel.options.length > 1) {
          var eMatched = selectByText(eroSel, data.ero || "YELLANDU");
          if (!eMatched) eMatched = selectByText(eroSel, "YELLANDU");

          if (eMatched && eroSel.selectedIndex > 0) {
            bar.innerText = 'ERO OK -> Signing in...';
            bar.style.background = '#15803d';
            var btns = queryAllDocs('input[type="submit"], button[type="submit"], input[value*="Sign" i], input[value*="Login" i], button');
            if (btns.length > 0 && !sessionStorage.getItem('ebsStage1Done')) {
              sessionStorage.setItem('ebsStage1Done', '1');
              clearInterval(timer);
              setTimeout(function() { btns[0].click(); }, 300);
            }
          } else {
            bar.innerText = 'ERO not matched: ' + (data.ero || '') + ' (Opts: ' + eroSel.options.length + ')';
          }
        }
        return;
      }

      // STAGE 2: USERNAME & PASSWORD
      if (passInp) {
        sessionStorage.removeItem('ebsStage1Done');

        // 1. Try finding by name/id/placeholder first
        var userInputs = queryAllDocs('input[name*="user" i], input[id*="user" i], input[name*="login" i], input[id*="login" i], input[name*="uid" i], input[id*="uid" i], input[placeholder*="user" i]');
        var userInp = userInputs.length > 0 ? userInputs[0] : null;

        // 2. Fallback: pick the text input immediately BEFORE the password field
        if (!userInp) {
          var allInputs = queryAllDocs('input');
          var passIdx = allInputs.indexOf(passInp);
          for (var k = passIdx - 1; k >= 0; k--) {
            var el = allInputs[k];
            var t = (el.type || 'text').toLowerCase();
            if ((t === 'text' || t === 'email') && !el.disabled && !el.readOnly && el.offsetParent !== null) {
              userInp = el;
              break;
            }
          }
        }

        if (userInp && data.user) setVal(userInp, data.user);
        if (passInp && data.pass) setVal(passInp, data.pass);
        bar.innerText = userInp ? 'Filling Username & Password...' : 'Username box not found!';
        bar.style.background = userInp ? '#15803d' : '#dc2626';

        var loginBtns = queryAllDocs('input[type="submit"], button[type="submit"], input[value*="Login" i], input[value*="Sign" i], button');
        if (userInp && loginBtns.length > 0 && data.user && data.pass && !sessionStorage.getItem('ebsStage2Done')) {
          sessionStorage.setItem('ebsStage2Done', '1');
          clearInterval(timer);
          setTimeout(function() { loginBtns[0].click(); }, 400);
        }
        return;
      }

      // STAGE 3: REDIRECT TO TARGET PAGE
      var url = window.location.href;
      var targetFile = data.targetUrl ? decodeURIComponent(data.targetUrl).split('/').pop() : "";
      if (data.targetUrl && targetFile && url.indexOf(targetFile) === -1 && attempts >= 2) {
        bar.innerText = 'Redirecting to ' + (data.tab || 'page') + '...';
        clearInterval(timer);
        window.location.href = data.targetUrl;
        return;
      }

      // STAGE 4: AUTO-FILL SERVICE / USC / METER
      var scInputs = queryAllDocs('input[type="text"], input[type="number"]').filter(function(el) {
        return !el.disabled && !el.readOnly;
      });
      if (scInputs.length > 0) {
        if (data.uscNo) {
          setVal(queryAllDocs('input[name*="usc" i], input[id*="usc" i]')[0] || scInputs[0], data.uscNo);
        } else if (data.meterNo) {
          setVal(queryAllDocs('input[name*="meter" i], input[id*="meter" i]')[0] || scInputs[0], data.meterNo);
        } else if (data.serviceNo) {
          var eroBox = queryAllDocs('input[name*="ero" i], input[id*="ero" i]')[0];
          var secBox = queryAllDocs('input[name*="sec" i], input[id*="sec" i]')[0];
          var scBox = queryAllDocs('input[name*="sc" i], input[id*="sc" i], input[name*="service" i]')[0];
          if (eroBox && secBox && scBox && data.scParts) {
            setVal(eroBox, data.scParts.ero);
            setVal(secBox, data.scParts.sec);
            setVal(scBox, data.scParts.sc);
          } else {
            setVal(scInputs[0], data.serviceNo);
          }
        }
        bar.innerText = 'Service No Filled!';
        bar.style.background = '#15803d';
      }

      // STAGE 5: EXTRACT GPS & CONSUMER DATA
      var docs = getAllDocs();
      for (var d = 0; d < docs.length; d++) {
        var bodyText = (docs[d].body && docs[d].body.innerText) ? docs[d].body.innerText : "";
        var uscMatch = bodyText.match(/USC\s*(?:No|Number)?\s*[:\-]?\s*(\d{7,12})/i);
        var mtrMatch = bodyText.match(/Meter\s*(?:No|Number)?\s*[:\-]?\s*([A-Z0-9]{5,15})/i);
        var latMatch = bodyText.match(/Latitude\s*[:\-]?\s*(1[6-9]\.\d+)/i);
        var lonMatch = bodyText.match(/Longitude\s*[:\-]?\s*(7[7-9]\.\d+|8[0-1]\.\d+)/i);

        if (uscMatch || mtrMatch || latMatch) {
          clearInterval(timer);
          bar.innerText = 'GPS & Data Synced!';
          if (window.AppInventor) {
            window.AppInventor.setWebViewString(
              "FOUND|" + (data.serviceNo || "NONE") + "|" +
              (uscMatch ? uscMatch[1] : (data.uscNo || "NONE")) + "|" +
              (mtrMatch ? mtrMatch[1] : (data.meterNo || "NONE")) + "|" +
              (latMatch ? latMatch[1] : "NONE") + "|" +
              (lonMatch ? lonMatch[1] : "NONE")
            );
          }
          break;
        }
      }
    }, 500);
  } catch (err) {
    alert('AutoFill Error: ' + err.message);
  }
};
