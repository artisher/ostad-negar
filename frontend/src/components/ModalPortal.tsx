"use client";

import { createPortal } from "react-dom";

/**
 * Draws a window at the top of the app instead of inside the card that opened
 * it, so it never takes over that card's colours (see .keep-colors) or clipping.
 * It stays inside .app-shell, where the dark mode colours are set.
 * Only render it after a click: it needs the page to be there already.
 */
export default function ModalPortal({ children }: { children: React.ReactNode }) {
    return createPortal(children, document.querySelector(".app-shell") ?? document.body);
}
