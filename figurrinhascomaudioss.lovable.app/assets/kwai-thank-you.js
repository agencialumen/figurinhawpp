(() => {
  const pixelId = "330611363707322";
  const consentKey = "cookie_consent_advertising";
  const consentLifetime = 365 * 24 * 60 * 60 * 1000;
  const restrictedRegions = new Set(
    "AT,BE,BG,HR,CY,CZ,DK,EE,FI,FR,DE,GR,HU,IE,IT,LV,LT,LU,MT,NL,PL,PT,RO,SK,SI,ES,SE,IS,LI,NO,GB,CH,RE,GP,MQ,GF,YT,MF,AX,CA-QC".split(","),
  );

  const shareLink = document.querySelector("[data-share-link]");
  if (shareLink) {
    const message = `Acabei de garantir minhas figurinhas com áudio para o WhatsApp. Vem conhecer: ${location.origin}/`;
    shareLink.href = `https://wa.me/?text=${encodeURIComponent(message)}`;
  }

  function savedAdvertisingChoice() {
    if (navigator.globalPrivacyControl === true) return "denied";

    try {
      const saved = JSON.parse(localStorage.getItem(consentKey) || "null");
      if (!saved || !["granted", "denied"].includes(saved.choice) || typeof saved.at !== "number") {
        return null;
      }
      if (saved.choice === "denied") return "denied";
      return Date.now() - saved.at < consentLifetime ? "granted" : null;
    } catch (error) {
      console.error("Não foi possível ler a preferência de publicidade.", error);
      return "denied";
    }
  }

  async function advertisingIsAllowed() {
    const choice = savedAdvertisingChoice();
    if (choice !== null) return choice === "granted";
    if (window.consentAskEverywhere === true) return false;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);
    try {
      const response = await fetch("/cdn-cgi/trace", { signal: controller.signal });
      if (!response.ok) return false;

      const trace = await response.text();
      const host = trace.match(/^h=(.+)$/m)?.[1]?.trim().toLowerCase().replace(/:\d+$/, "");
      const region = trace.match(/^loc=([A-Z0-9]{2})$/m)?.[1];
      if (host !== location.hostname.toLowerCase() || !region || region === "XX" || region === "T1") {
        return false;
      }
      return !restrictedRegions.has(region);
    } catch (error) {
      console.error("Não foi possível verificar a região para medição de publicidade.", error);
      return false;
    } finally {
      clearTimeout(timeout);
    }
  }

  function insertPixelScript(document, source, fallback) {
    const script = document.createElement("script");
    script.type = "text/javascript";
    script.async = true;
    script.src = source;
    if (fallback) {
      script.onerror = () => insertPixelScript(document, fallback);
    } else {
      script.onerror = () => console.error("Não foi possível carregar o pixel do Kwai.");
    }
    const firstScript = document.getElementsByTagName("script")[0];
    firstScript.parentNode.insertBefore(script, firstScript);
  }

  function initializePixel() {
    const name = "kwaiq";
    window.KwaiAnalyticsObject = name;
    const queue = (window[name] = window[name] || []);
    queue.methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie"];

    for (const method of queue.methods) {
      queue[method] = (...args) => queue.push([method, ...args]);
    }

    queue.instance = (instanceId) => {
      const instance = (queue._i?.[instanceId] || []);
      for (const method of queue.methods) {
        instance[method] = (...args) => instance.push([method, ...args]);
      }
      return instance;
    };

    queue.load = (id, options) => {
      const source = "https://s21-def.ap4r.com/kos/s101/nlav112572/pixel/events.js";
      queue._i = queue._i || {};
      queue._i[id] = [];
      queue._i[id]._u = source;
      queue._t = queue._t || {};
      queue._t[id] = Date.now();
      queue._o = queue._o || {};
      queue._o[id] = options || {};
      const query = `?sdkid=${id}&lib=${name}`;
      insertPixelScript(
        document,
        `${source}${query}`,
        `https://s21-def.ks-la.net/kos/s101/nlav112572/pixel/events.js${query}`,
      );
    };

    queue.load(pixelId);
    queue.page();
    queue.track("EVENT_PURCHASE");
  }

  advertisingIsAllowed().then((allowed) => {
    document.documentElement.dataset.kwaiStatus = allowed ? "permitted" : "blocked";
    if (allowed) initializePixel();
  });
})();
