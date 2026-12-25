/** Moves the focus to the nearest button in a direction, for menus played with arrows or a controller. */
export function moveFocus(root: HTMLElement, across: number, down: number) {
  const buttons = [...root.querySelectorAll('button')].filter((b) => !b.disabled && b.tabIndex >= 0 && b.offsetParent);
  const active = document.activeElement;
  const from = buttons.find((button) => button === active)?.getBoundingClientRect();
  if (!from) return buttons[0]?.focus();
  const middle = (box: DOMRect) => [box.left + box.width / 2, box.top + box.height / 2] as const;
  const [x, y] = middle(from);
  let best: HTMLButtonElement | undefined;
  let least = Infinity;
  for (const button of buttons) {
    if (button === active) continue;
    const box = button.getBoundingClientRect();
    const [bx, by] = middle(box);
    const ahead = across ? (bx - x) * across : (by - y) * down;
    if (ahead < 6) continue;
    // how far it is to the side, not counting the part where both overlap
    const aside = across
      ? Math.max(0, box.top - from.bottom, from.top - box.bottom)
      : Math.max(0, box.left - from.right, from.left - box.right);
    const cost = ahead + aside * 3 + Math.abs(across ? by - y : bx - x) * 0.2;
    if (cost < least) [least, best] = [cost, button];
  }
  best?.focus();
}
