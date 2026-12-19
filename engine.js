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
      if (!el || val === undefined || val === null || val === '') return false;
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

    function clickBestButton(formEl, keywords) {
      var docs = getAllDocs();
      for (var k = 0; k < keywords.length; k++) {
        var kw = keywords[k];
        for (var d = 0; d < docs.length; d++) {
          var els = docs[d].querySelectorAll('button, input[type="submit"], input[type="button"], a');
          for (var i = 0; i < els.length; i++) {
            var el = els[i];
            var txt = ((el.value || '') + ' ' + (el.innerText || '')).trim().toUpperCase();
            if ((txt === kw || (txt.indexOf(kw) > -1 && txt.length < 18)) && txt.indexOf('RESET') === -1 && txt.indexOf('CANCEL') === -1 && txt.indexOf('CLEAR') === -1) {
              el.focus();
              el.click();
              return txt;
            }
          }
        }
      }
      if (formEl) {
        if (typeof formEl.requestSubmit === 'function') formEl.requestSubmit();
        else formEl.submit();
        return "FORM_SUBMIT";
      }
      return null;
    }

    var attempts = 0;
    var stage2Done = false;
    var stage4Clicked = false;
    var tab = data.tab || '';
    var url = decodeURIComponent(window.location.href || "").toLowerCase();

    var timer = setInterval(function() {
      attempts++;
      if (attempts > 16) { clearInterval(timer); return; }

      var selects = queryAllDocs('select');
      var passInputs = queryAllDocs('input[type="password"]');
      var passInp = passInputs.length > 0 ? passInputs[0] : null;

      // STAGE 1: CIRCLE & ERO SELECTION (ONLY FROM USER SETTINGS)
      if (!passInp && selects.length >= 2 && url.indexOf('onlinebillcheck') === -1) {
        var circleSel = selects[0];
        var eroSel = selects[1];

        if (!data.circle || !data.ero) {
          bar.innerText = 'Please save Circle & ERO in Settings!';
          bar.style.background = '#dc2626';
          return;
        }

        if (!selectByText(circleSel, data.circle)) {
          bar.innerText = 'Circle not matched: ' + data.circle;
          return;
        }

        if (eroSel && eroSel.options.length > 1) {
          if (selectByText(eroSel, data.ero) && eroSel.selectedIndex > 0) {
            bar.innerText = 'ERO OK -> Signing in...';
            bar.style.background = '#15803d';
            clearInterval(timer);
            setTimeout(function() {
              clickBestButton(eroSel.form || circleSel.form, ['SIGN IN', 'SIGNIN', 'LOGIN', 'SUBMIT']);
            }, 300);
          }
        }
        return;
      }

      // STAGE 2: USERNAME & PASSWORD (ONLY FROM USER SETTINGS)
      if (passInp) {
        if (stage2Done) return;
        stage2Done = true;
        clearInterval(timer);

        var finalUser = (data.user || '').trim();
        var finalPass = (data.pass || '').trim();

        if (!finalUser || !finalPass) {
          bar.innerText = 'Please save Username & Password in Settings!';
          bar.style.background = '#dc2626';
          return;
        }

        var userInputs = queryAllDocs('input[name*="user" i], input[id*="user" i], input[name*="login" i], input[id*="login" i], input[name*="uid" i], input[id*="uid" i]');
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

        if (userInp) setVal(userInp, finalUser);
        setVal(passInp, finalPass);

        bar.innerText = 'Logging in as ' + finalUser + '...';
        bar.style.background = '#15803d';

        setTimeout(function() {
          clickBestButton(passInp.form, ['LOGIN', 'SIGN IN', 'SIGNIN', 'SUBMIT']);
        }, 400);
        return;
      }

      // STAGE 3: REDIRECT TO TARGET PAGE (ONCE ONLY)
      var targetFull = data.targetUrl ? decodeURIComponent(data.targetUrl) : "";
      var targetFile = targetFull ? targetFull.split('/').pop().toLowerCase() : "";
      if (data.targetUrl && targetFile && url.indexOf(targetFile) === -1) {
        bar.innerText = 'Opening ' + tab + '...';
        clearInterval(timer);
        window.location.href = data.targetUrl;
        return;
      }

      // STAGE 4A: PAYMENT HISTORY / ONLINE BILL CHECK PORTAL (Enter USCNO in first box)
      if (url.indexOf('onlinebillcheck') > -1 || tab === 'PaymentHistory') {
        if (!stage4Clicked) {
          var uscBox = queryAllDocs('input[name*="usc" i], input[id*="usc" i], input[placeholder*="usc" i]')[0] || queryAllDocs('input[type="text"], input[type="number"]')[0];
          if (uscBox && data.uscNo) {
            stage4Clicked = true;
            setVal(uscBox, data.uscNo);
            bar.innerText = 'USC Filled (' + data.uscNo + ') -> Submitting...';
            bar.style.background = '#15803d';
            setTimeout(function() {
              clickBestButton(uscBox.form, ['SUBMIT', 'GET', 'VIEW', 'SHOW']);
            }, 300);
          } else {
            clearInterval(timer);
            bar.innerText = data.uscNo ? 'USC box not found' : 'Run Service Details first to get USC No!';
            bar.style.background = '#b45309';
          }
        }
        return;
      }

      // STAGE 4B: CURRENT BILL / SPOT READINGS (Separate boxes for Code and Service No)
      var visibleTexts = queryAllDocs('input[type="text"], input[type="number"]').filter(function(el) {
        return !el.disabled && !el.readOnly && el.offsetParent !== null;
      });

      if ((url.indexOf('spotreadings') > -1 || tab === 'CurrentBill') && visibleTexts.length > 0 && !stage4Clicked) {
        stage4Clicked = true;
        var rawSc = (data.serviceNo || '').trim();
        var parts = rawSc.split('-').filter(Boolean);

        if (visibleTexts.length >= 2 && parts.length >= 2) {
          // Box 1 = Code (e.g. 15000), Box 2 = Service No (e.g. 07892)
          setVal(visibleTexts[0], parts[0]);
          setVal(visibleTexts[1], parts.slice(1).join('-'));
          bar.innerText = 'Code & Service Filled -> Submitting...';
        } else {
          setVal(visibleTexts[0], rawSc || data.uscNo || data.meterNo);
          bar.innerText = 'Service Filled -> Submitting...';
        }
        bar.style.background = '#15803d';
        setTimeout(function() {
          clickBestButton(visibleTexts[0].form, ['SHOW', 'SUBMIT', 'GET', 'VIEW', 'SEARCH']);
        }, 400);
        return;
      }

      // STAGE 4C: SERVICE DETAILS & CONSUMPTION
      if (visibleTexts.length > 0 && !stage4Clicked) {
        var inputVal = data.serviceNo || data.uscNo || data.meterNo;
        if (inputVal) {
          stage4Clicked = true;
          setVal(visibleTexts[0], inputVal);
          bar.innerText = 'Filled -> Fetching...';
          bar.style.background = '#15803d';
          setTimeout(function() {
            clickBestButton(visibleTexts[0].form, ['SHOW', 'SUBMIT', 'GET', 'VIEW', 'SEARCH']);
          }, 400);
        }
      }

      // STAGE 5: EXTRACT SERVICE NO, USC NO, METER NO, LATITUDE & LONGITUDE
      var docs = getAllDocs();
      for (var d = 0; d < docs.length; d++) {
        var bodyText = (docs[d].body && docs[d].body.innerText) ? docs[d].body.innerText : "";
        if (!bodyText || bodyText.length < 50) continue;

        // Pattern seen in Service Details: "Service Number/UAN  15000-07892 / 15759439"
        var scUanMatch = bodyText.match(/Service\s*Number\s*\/?\s*UAN\s*[:\-]?\s*([0-9\-]+)\s*\/\s*(\d{7,12})/i);
        var scOnlyMatch = bodyText.match(/Service\s*Number\s*\/?\s*UAN\s*[:\-]?\s*([0-9\-]{5,20})/i);
        var mtrMatch = bodyText.match(/Meter\s*(?:Number|No)\s*[:\-]?\s*([A-Z0-9]{5,15})/i);
        var latMatch = bodyText.match(/LATITUDE\s*[:\-]?\s*(1[6-9]\.\d+)\s*[NS]?/i);
        var lonMatch = bodyText.match(/LONGITUDE\s*[:\-]?\s*(7[7-9]\.\d+|8[0-1]\.\d+)\s*[EW]?/i);

        if (scUanMatch || mtrMatch || latMatch) {
          clearInterval(timer);
          var foundSc = scUanMatch ? scUanMatch[1].trim() : (scOnlyMatch ? scOnlyMatch[1].trim() : (data.serviceNo || "NONE"));
          var foundUsc = scUanMatch ? scUanMatch[2].trim() : (data.uscNo || "NONE");
          var foundMtr = mtrMatch ? mtrMatch[1].trim() : (data.meterNo || "NONE");
          var foundLat = latMatch ? latMatch[1].trim() : "NONE";
          var foundLon = lonMatch ? lonMatch[1].trim() : "NONE";

          bar.innerText = 'Synced! USC:' + foundUsc + ' | GPS:' + foundLat + ',' + foundLon;
          bar.style.background = '#15803d';

          if (window.AppInventor) {
            window.AppInventor.setWebViewString(
              "FOUND|" + foundSc + "|" + foundUsc + "|" + foundMtr + "|" + foundLat + "|" + foundLon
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
