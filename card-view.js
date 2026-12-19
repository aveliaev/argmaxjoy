// Один показ на загрузку визитки. У каждого показа свой случайный ключ.
(function countCardView() {
  if (globalThis.argmaxjoyRedirect || location.origin !== "https://aveliaev.github.io" ||
      !/^\/argmaxjoy\/(?:index\.html)?$/.test(location.pathname) ||
      !document.getElementById("front")) return;

  const query = new URLSearchParams(location.search);
  if (query.getAll("preview").includes("1")) return;
  const ids = query.getAll("from");
  const source = ids.length === 1 && /^(?:0[1-9]|10)$/.test(ids[0]) ? ids[0] : "direct";
  const endpoint = "https://d5d9deseg9ol1q0ilhpo.pzzsjmlr.apigw.yandexcloud.net/event";

  function viewKey() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
  }

  async function send(body, retry = true) {
    try {
      const response = await fetch(endpoint, {
        method: "POST", mode: "cors", credentials: "omit", referrerPolicy: "origin",
        headers: {"Content-Type": "text/plain;charset=UTF-8"},
        signal: globalThis.AbortSignal?.timeout?.(retry ? 10000 : 20000),
        redirect: "error", keepalive: true, body
      });
      if (response.status < 500 && response.status !== 429 && response.status !== 408) return;
    } catch {
      // Ошибка сети не должна мешать работе визитки.
    }
    if (retry) setTimeout(() => send(body, false), 1800);
  }

  // Дождаться отрисовки в видимой вкладке, пропустив фоновую предзагрузку.
  const visible = () => document.visibilityState === "visible" && !document.prerendering;
  let frame;
  function checkVisibility() {
    cancelAnimationFrame(frame);
    if (!visible()) return;
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (!visible()) return;
        document.removeEventListener("visibilitychange", checkVisibility);
        document.removeEventListener("prerenderingchange", checkVisibility);
        send(JSON.stringify({source, key: viewKey()}));
      });
    });
  }
  document.addEventListener("visibilitychange", checkVisibility);
  document.addEventListener("prerenderingchange", checkVisibility);
  checkVisibility();
})();
