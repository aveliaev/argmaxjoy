/*
 * Меняйте только значение справа от номера. Адрес на бумаге остаётся прежним.
 * card    — визитка
 * channel — канал @argmaxjoy
 * chat    — написать @lesha_hse
 * Файл публичный. Не указывайте здесь названия мест или ключи доступа.
 */
(function routeQR() {
  const routes = {
    "01": "card",
    "02": "card",
    "03": "card",
    "04": "card",
    "05": "card",
    "06": "card",
    "07": "card",
    "08": "card",
    "09": "card",
    "10": "card"
  };

  // Параметр из QR выбирает только номер. Адреса задаёт владелец сайта.
  const source = new URLSearchParams(location.search).getAll("from");
  if (source.length !== 1 || !Object.prototype.hasOwnProperty.call(routes, source[0])) return;

  switch (routes[source[0]]) {
    case "channel":
      globalThis.argmaxjoyRedirect = true;
      location.replace("https://t.me/argmaxjoy");
      break;
    case "chat":
      globalThis.argmaxjoyRedirect = true;
      location.replace("https://t.me/lesha_hse");
      break;
    default:
      // Остаёмся на визитке. Она же доступна, когда JavaScript отключён.
      break;
  }
})();
