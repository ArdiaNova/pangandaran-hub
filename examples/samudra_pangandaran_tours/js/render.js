// Inert output: text from a model or a visitor goes in with textContent, never as markup.

/** Shows `value` as plain text in `element`, replacing what was there. */
export function renderInert(element, value) {
  element.textContent = String(value);
  return element;
}

/** Adds a new element holding `value` as plain text. */
export function appendInert(parent, tag, value, className) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  renderInert(element, value);
  parent.append(element);
  return element;
}
