'use client';

import React, {
  Children,
  Fragment,
  isValidElement,
  useEffect,
  useRef,
  ReactNode,
  CSSProperties,
} from 'react';

const resolveOffset = (value: number | string, size: number): number => {
  if (typeof value === 'number') return value;
  const text = String(value).trim();
  if (text.endsWith('%')) return (parseFloat(text) / 100) * size;
  return parseFloat(text) || 0;
};

const toLength = (value: number | string): string => (typeof value === 'number' ? `${value}px` : String(value));

const CARD_SHADOW = [
  '0 0 0 1px rgba(255, 255, 255, 0.1)',
  '0 -12px 35px -12px rgba(0, 0, 0, 0.65)',
  '0 25px 50px -15px rgba(0, 0, 0, 0.85)'
].join(', ');

export interface ScrollStackItemProps {
  children?: ReactNode;
  itemClassName?: string;
  style?: CSSProperties;
  id?: string;
}

export const ScrollStackItem: React.FC<ScrollStackItemProps> = ({
  children,
  itemClassName = '',
  style,
  id
}) => {
  const isCustomHeight = itemClassName.includes('h-') || itemClassName.includes('min-h');
  const isCustomPadding = itemClassName.includes('p-') || itemClassName.includes('px-') || itemClassName.includes('py-');
  const isCustomBg = itemClassName.includes('bg-') || itemClassName.includes('[background:');

  const defaultClasses = [
    'relative box-border w-full origin-top rounded-[28px] sm:rounded-[32px] overflow-hidden will-change-transform transform-gpu',
    !isCustomHeight && 'h-80',
    !isCustomPadding && 'p-10',
    !isCustomBg && '[background:light-dark(#ffffff,#18181b)] [color:light-dark(#18181b,#fafafa)]'
  ].filter(Boolean).join(' ');

  return (
    <div
      id={id}
      className={`${defaultClasses} ${itemClassName}`.trim()}
      style={{ boxShadow: CARD_SHADOW, ...style }}
    >
      {children}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] bg-black opacity-[var(--scroll-stack-dim,0)] z-40 transition-opacity duration-150"
      />
    </div>
  );
};

export interface ScrollStackProps {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  itemDistance?: number;
  itemStackDistance?: number;
  stackPosition?: number | string;
  itemScale?: number;
  baseScale?: number;
  dimAmount?: number;
  holdDistance?: number;
  useWindowScroll?: boolean;
  onStackComplete?: () => void;
}

export const ScrollStack: React.FC<ScrollStackProps> = ({
  children,
  className = '',
  innerClassName = '',
  itemDistance = 80,
  itemStackDistance = 20,
  stackPosition = '80px',
  itemScale = 0.04,
  baseScale = 0.93,
  dimAmount = 0.25,
  holdDistance = 120,
  useWindowScroll = true,
  onStackComplete
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const items = Children.toArray(children);

  useEffect(() => {
    const root = rootRef.current;
    const inner = innerRef.current;
    if (!root || !inner) return;

    let slots: HTMLElement[] = [];
    let cachedOffsets: { start: number; end: number }[] = [];
    let isScheduled = false;

    // Cache measurements on mount and resize — ZERO reads on scroll
    const measure = () => {
      slots = Array.from(inner.children).filter(child =>
        (child as HTMLElement).hasAttribute('data-stack-slot')
      ) as HTMLElement[];

      if (slots.length <= 1) return;

      const rootRect = root.getBoundingClientRect();
      const currentScroll = (window as any).__lenis?.scroll ?? window.scrollY;
      const rootTop = rootRect.top + currentScroll;
      const stackTop = resolveOffset(stackPosition, window.innerHeight);
      const slotHeights = slots.map(s => s.offsetHeight || 700);

      cachedOffsets = [];
      let accum = rootTop;

      for (let i = 0; i < slots.length - 1; i++) {
        const start = accum - stackTop;
        const end = start + slotHeights[i] + itemDistance;
        cachedOffsets.push({ start, end });
        accum += slotHeights[i] + itemDistance;
      }

      update();
    };

    const update = () => {
      isScheduled = false;
      if (slots.length <= 1) return;

      const scrollY = (window as any).__lenis?.scroll ?? window.scrollY;

      for (let i = 0; i < slots.length - 1; i++) {
        const card = slots[i].firstElementChild as HTMLElement | null;
        if (!card) continue;

        const { start, end } = cachedOffsets[i] || { start: 0, end: 1 };
        const span = Math.max(1, end - start);
        const progress = Math.max(0, Math.min(1, (scrollY - start) / span));

        const scale = Math.max(baseScale, 1 - progress * itemScale * (slots.length - 1 - i));
        const dim = progress * dimAmount;

        card.style.transform = `scale(${scale.toFixed(4)}) translateZ(0)`;
        card.style.setProperty('--scroll-stack-dim', dim.toFixed(3));
      }

      const lastOffset = cachedOffsets[cachedOffsets.length - 1];
      if (lastOffset && scrollY >= lastOffset.end) {
        onStackComplete?.();
      }
    };

    const onScroll = () => {
      if (!isScheduled) {
        isScheduled = true;
        requestAnimationFrame(update);
      }
    };

    measure();

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measure, { passive: true });

    const lenis = (window as any).__lenis;
    if (lenis) {
      lenis.on('scroll', onScroll);
    }

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measure);
      if (lenis) {
        lenis.off('scroll', onScroll);
      }
    };
  }, [itemDistance, itemStackDistance, itemScale, baseScale, dimAmount, stackPosition, onStackComplete]);

  return (
    <div
      ref={rootRef}
      className={`relative w-full ${useWindowScroll ? '' : 'h-full overflow-x-hidden overflow-y-auto'} ${className}`.trim()}
    >
      <div ref={innerRef} className={`relative ${innerClassName || 'px-[clamp(0.75rem,4.5%,3.5rem)]'}`}>
        {items.map((child, index) => {
          const gap = itemDistance;
          return (
            <Fragment key={isValidElement(child) ? (child.key ?? index) : index}>
              {index > 0 && (
                <div aria-hidden="true" style={{ height: Math.max(0, gap) }} />
              )}
              <div
                data-stack-slot=""
                className="sticky"
                style={{
                  top: `calc(${toLength(stackPosition)} + ${index * itemStackDistance}px)`,
                  marginBottom: (items.length - 1 - index) * itemStackDistance,
                  zIndex: index + 1
                }}
              >
                {child}
              </div>
            </Fragment>
          );
        })}
        {/* Hold distance spacer before leaving the stack */}
        <div aria-hidden="true" style={{ height: `${holdDistance}px` }} />
      </div>
    </div>
  );
};

export default ScrollStack;
