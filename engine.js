window.runCloudAutomation = function(rawPayload) {
  try {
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
      if (!el || val === undefined || val === null) return false;
      el.focus();
      var nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value");
      if (nativeSetter && nativeSetter.set) {
        nativeSetter.set.call(el, val);
      } else {
        el.value = val;
      }
      el.dispatchEvent(new Event('keydown', { bubbles: true }));
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('keyup', { bubbles: true }));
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
          }
          return true;
        }
      }
      return false;
    }

    function forceClickLogin(passInp) {
      var docs = getAllDocs();
      var clicked = false;

      // 1. Try clicking any element with exact text "LOGIN" / "SIGN IN" / "SUBMIT"
      for (var d = 0; d < docs.length; d++) {
        var allEls = docs[d].querySelectorAll('button, input[type="submit"], input[type="button"], a, div, span');
        for (var i = 0; i < allEls.length; i++) {
          var el = allEls[i];
          var txt = ((el.value || '') + ' ' + (el.innerText || '')).trim().toUpperCase();
          if ((txt === 'LOGIN' || txt === 'SIGN IN' || txt === 'SIGNIN' || txt === 'SUBMIT') && el.children.length === 0) {
            el.focus();
            el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
            el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
            el.click();
            clicked = true;
            bar.innerText = 'Clicked: ' + txt;
            break;
          }
        }
        if (clicked) break;
      }

      // 2. Also dispatch Enter key on password field
      if (passInp) {
        passInp.focus();
        passInp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
        passInp.dispatchEvent(new KeyboardEvent('keypress', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
        passInp.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
      }

      // 3. Fallback: form submit
      if (!clicked && passInp && passInp.form) {
        if (typeof passInp.form.requestSubmit === 'function') {
          passInp.form.requestSubmit();
        } else {
          passInp.form.submit();
        }
        bar.innerText = 'Form Submitted Directly';
      }
    }

    var attempts = 0;
    var stage2Done = false;
    var stage4Clicked = false;

    var timer = setInterval(function() {
      attempts++;
      if (attempts > 16) {
        clearInterval(timer);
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
        if (!cMatched) return;

        bar.innerText = 'Circle OK -> Waiting for ERO...';

        if (eroSel && eroSel.options.length > 1) {
          var eMatched = selectByText(eroSel, data.ero || "YELLANDU");
          if (!eMatched) eMatched = selectByText(eroSel, "YELLANDU");

          if (eMatched && eroSel.selectedIndex > 0) {
            bar.innerText = 'ERO OK -> Signing in...';
            bar.style.background = '#15803d';
            clearInterval(timer);
            setTimeout(function() {
              forceClickLogin(null);
            }, 300);
          }
        }
        return;
      }

      // STAGE 2: USERNAME & PASSWORD
      if (passInp) {
        if (stage2Done) return;
        stage2Done = true;
        clearInterval(timer);

        var userInputs = queryAllDocs('input[name*="user" i], input[id*="user" i], input[name*="login" i], input[id*="login" i], input[name*="uid" i], input[id*="uid" i], input[placeholder*="user" i]');
        var userInp = userInputs.length > 0 ? userInputs[0] : null;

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

        var finalUser = (data.user || '').trim();
        var finalPass = (data.pass || '').trim();
        if (!finalPass) finalPass = "1927";

        if (userInp && finalUser) setVal(userInp, finalUser);
        if (passInp && finalPass) setVal(passInp, finalPass);

        bar.innerText = 'User: ' + finalUser + ' | Pass Len: ' + finalPass.length + ' -> Clicking...';
        bar.style.background = '#15803d';

        setTimeout(function() {
          forceClickLogin(passInp);
        }, 500);
        return;
      }

      // STAGE 3: ALREADY LOGGED IN -> REDIRECT TO TARGET PAGE
      var url = decodeURIComponent(window.location.href || "").toLowerCase();
      var targetFull = data.targetUrl ? decodeURIComponent(data.targetUrl) : "";
      var targetFile = targetFull ? targetFull.split('/').pop().toLowerCase() : "";

      if (data.targetUrl && targetFile && url.indexOf(targetFile) === -1) {
        bar.innerText = 'Logged In! Opening ' + (data.tab || 'Target Page') + '...';
        bar.style.background = '#0d3b66';
        clearInterval(timer);
        window.location.href = data.targetUrl;
        return;
      }

      // STAGE 4: AUTO-FILL SERVICE / USC / METER & SUBMIT
      var scInputs = queryAllDocs('input[type="text"], input[type="number"]').filter(function(el) {
        return !el.disabled && !el.readOnly;
      });
      if (scInputs.length > 0 && !stage4Clicked) {
        var filledEl = scInputs[0];
        if (data.uscNo) {
          filledEl = queryAllDocs('input[name*="usc" i], input[id*="usc" i]')[0] || scInputs[0];
          setVal(filledEl, data.uscNo);
        } else if (data.meterNo) {
          filledEl = queryAllDocs('input[name*="meter" i], input[id*="meter" i]')[0] || scInputs[0];
          setVal(filledEl, data.meterNo);
        } else if (data.serviceNo) {
          var eroBox = queryAllDocs('input[name*="ero" i], input[id*="ero" i]')[0];
          var secBox = queryAllDocs('input[name*="sec" i], input[id*="sec" i]')[0];
          var scBox = queryAllDocs('input[name*="sc" i], input[id*="sc" i], input[name*="service" i]')[0];
          if (eroBox && secBox && scBox && data.scParts) {
            setVal(eroBox, data.scParts.ero);
            setVal(secBox, data.scParts.sec);
            setVal(scBox, data.scParts.sc);
            filledEl = scBox;
          } else {
            setVal(scInputs[0], data.serviceNo);
          }
        }
        stage4Clicked = true;
        bar.innerText = 'Service No Filled -> Fetching...';
        bar.style.background = '#15803d';
        setTimeout(function() {
          forceClickLogin(filledEl);
        }, 400);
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
