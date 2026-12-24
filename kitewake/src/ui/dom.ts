/** Finds an element that must exist in index.html. */
export function find<T extends Element = HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
}

export const setShown = (element: Element, isShown: boolean): void => {
  element.classList.toggle('on', isShown);
};
