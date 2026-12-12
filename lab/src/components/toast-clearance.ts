import { useEffect, type RefObject } from "react";

/** Space kept between the live toast stack and the content scrolled above it. */
const GAP = 16;

/**
 * Keeps live toasts from covering the overlay's content. While toasts are visible, the
 * panel's `--lab-toast-clearance` holds how far the stack reaches into it; the scroll
 * container adds that much bottom padding, so everything can be scrolled above the stack.
 * When the stack grows over the control that showed it, that control is scrolled clear.
 */
export function useToastClearance(
  panel: RefObject<HTMLElement | null>,
  host: HTMLElement | null,
) {
  useEffect(() => {
    const panelElement = panel.current;
    if (!panelElement || !host) return;

    let frame = 0;
    let clearance = 0;
    let lastControl: Element | null = null;
    let observedStack: Element | null = null;
    const resizes =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => schedule());

    const measure = () => {
      const stack = host.querySelector(".base-toast-viewport");
      if (stack !== observedStack) {
        if (observedStack) resizes?.unobserve(observedStack);
        if (stack) resizes?.observe(stack);
        observedStack = stack;
      }

      const stackTop = stack?.childElementCount ? stack.getBoundingClientRect().top : null;
      const next =
        stackTop === null
          ? 0
          : Math.max(0, Math.ceil(panelElement.getBoundingClientRect().bottom - stackTop + GAP));
      if (next === clearance) return;

      const grew = next > clearance;
      clearance = next;
      panelElement.style.setProperty("--lab-toast-clearance", `${next}px`);
      if (grew && stackTop !== null && lastControl?.isConnected)
        revealAbove(lastControl, stackTop - GAP);
    };

    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    }

    // Safari does not focus buttons on click, so remember pointer targets as well as focus.
    const remember = (event: Event) => {
      if (event.target instanceof Element && !host.contains(event.target))
        lastControl = event.target;
    };

    const mutations = new MutationObserver(schedule);
    mutations.observe(host, { childList: true, subtree: true });
    panelElement.addEventListener("pointerdown", remember, true);
    panelElement.addEventListener("focusin", remember);
    window.addEventListener("resize", schedule);
    schedule();

    return () => {
      cancelAnimationFrame(frame);
      mutations.disconnect();
      resizes?.disconnect();
      panelElement.removeEventListener("pointerdown", remember, true);
      panelElement.removeEventListener("focusin", remember);
      window.removeEventListener("resize", schedule);
      panelElement.style.removeProperty("--lab-toast-clearance");
    };
  }, [host, panel]);
}

/** Scrolls the control's nearest scrolling ancestor so the control ends above `limit`. */
function revealAbove(control: Element, limit: number) {
  const overlap = control.getBoundingClientRect().bottom - limit;
  if (overlap <= 0) return;
  for (let node = control.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if ((overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight) {
      node.scrollTop += overlap;
      return;
    }
  }
}
