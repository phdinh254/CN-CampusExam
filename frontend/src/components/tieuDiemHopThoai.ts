/** React gọi hàm dọn dẹp khi tháo hộp thoại, kể cả khi có xác nhận lồng nhau. */
export function tieuDiemHopThoai(vung: HTMLElement | null) {
  if (!vung) return;
  const truoc = document.activeElement;
  const layNut = () => Array.from(vung.querySelectorAll<HTMLElement>(
    'a[href], button:enabled, input:enabled, select:enabled, textarea:enabled, [tabindex="0"]',
  )).filter((nut) => nut.tabIndex >= 0 && nut.getClientRects().length > 0);
  const dau = vung.querySelector<HTMLElement>("[data-focus]") ?? layNut()[0];
  dau?.focus();
  function giuTab(e: KeyboardEvent) {
    if (e.key !== "Tab" || !vung?.contains(e.target as Node)) return;
    const nut = layNut();
    if (!nut.length) { e.preventDefault(); return; }
    const cuoi = nut[nut.length - 1];
    if (e.target === (e.shiftKey ? nut[0] : cuoi)) {
      e.preventDefault();
      (e.shiftKey ? cuoi : nut[0]).focus();
    }
  }
  vung.addEventListener("keydown", giuTab);
  return () => {
    vung.removeEventListener("keydown", giuTab);
    if (truoc instanceof HTMLElement && truoc.isConnected) truoc.focus({ preventScroll: true });
  };
}
