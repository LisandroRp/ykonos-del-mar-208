"use client";

import { type RefObject, useLayoutEffect, useState } from "react";

type MotionRect = Pick<DOMRect, "top" | "height">;
type DropdownMotionOptions = {
  isOpen: boolean;
  triggerRef: RefObject<HTMLElement | null>;
  contentRef: RefObject<HTMLElement | null>;
  ready?: boolean;
};

const duration = 150;
const fullClip = "inset(0px 0px 0px 0px)";

export function getDropdownMotionFrames(content: MotionRect, trigger: MotionRect, isOpening: boolean) {
  const height = Math.max(0, content.height);
  const top = content.top < trigger.top ? height : 0;
  const bottom = top === 0 ? height : 0;
  const collapsed = `inset(${top}px 0px ${bottom}px 0px)`;
  return isOpening
    ? [{ opacity: 0, clipPath: collapsed }, { opacity: 1, clipPath: fullClip }]
    : [{ opacity: 1, clipPath: fullClip }, { opacity: 1, clipPath: collapsed }];
}

// Measure again on close so a repositioned menu folds toward its trigger.
export function useDropdownMotion({ isOpen, triggerRef, contentRef, ready = true }: DropdownMotionOptions) {
  const [isPresent, setIsPresent] = useState(isOpen);
  if (isOpen && !isPresent) setIsPresent(true);

  useLayoutEffect(() => {
    if ((!isOpen && !isPresent) || (isOpen && !ready)) return;
    const content = contentRef.current;
    const trigger = triggerRef.current;
    if (!content || !trigger) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cancelled = false;
    let animation: Animation | undefined;
    let frame: number | undefined;
    let timeout: number | undefined;
    const previousOpacity = content.style.opacity;
    const finish = () => { if (!cancelled) setIsPresent(false); };

    function animate(isOpening: boolean) {
      if (cancelled || !content || !trigger) return;
      animation = content.animate?.(
        getDropdownMotionFrames(content.getBoundingClientRect(), trigger.getBoundingClientRect(), isOpening),
        { duration, easing: isOpening ? "ease-out" : "ease-in", fill: "forwards" }
      );
      if (isOpening) {
        if (!animation) content.style.opacity = previousOpacity;
        void animation?.finished.then(() => {
          if (cancelled) return;
          content.style.opacity = previousOpacity;
          animation?.cancel();
        }, () => {});
      } else {
        timeout = window.setTimeout(finish, duration);
        void animation?.finished.then(finish, () => {});
      }
    }

    if (isOpen && !reducedMotion) {
      content.style.opacity = "0";
      // Read geometry after the caller has positioned its panel in layout effects.
      frame = window.requestAnimationFrame(() => animate(true));
    } else if (!isOpen) {
      if (reducedMotion) timeout = window.setTimeout(finish, 0);
      else animate(false);
    }

    return () => {
      cancelled = true;
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      if (timeout !== undefined) window.clearTimeout(timeout);
      animation?.cancel();
      content.style.opacity = previousOpacity;
    };
  }, [isOpen, isPresent, ready, triggerRef, contentRef]);

  return { isPresent: isOpen || isPresent };
}
