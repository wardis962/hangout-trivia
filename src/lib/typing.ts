/** The keyboard belongs to a text field or an open dialog right now, not to the character. */
export const isTyping = (e: KeyboardEvent): boolean => e.target instanceof HTMLInputElement || document.querySelector("dialog[open]") !== null;
