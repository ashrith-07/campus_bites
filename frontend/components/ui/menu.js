'use client';

import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

const MenuContext = createContext(null);

// Lightweight dropdown: click-outside / Esc to close, arrow-key navigation.
export function DropdownMenu({ trigger, children, align = 'end', className, label }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const listRef = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        rootRef.current?.querySelector('[data-menu-trigger]')?.focus();
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const items = [...(listRef.current?.querySelectorAll('[role="menuitem"]') ?? [])];
        const index = items.indexOf(document.activeElement);
        const next = event.key === 'ArrowDown' ? index + 1 : index - 1;
        items[(next + items.length) % items.length]?.focus();
      }
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    listRef.current?.querySelector('[role="menuitem"]')?.focus();
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <MenuContext.Provider value={{ close: () => setOpen(false) }}>
      <div ref={rootRef} className="relative">
        {trigger({
          'data-menu-trigger': true,
          'aria-haspopup': 'menu',
          'aria-expanded': open,
          'aria-controls': open ? menuId : undefined,
          'aria-label': label,
          onClick: () => setOpen((v) => !v),
        })}
        {open && (
          <div
            ref={listRef}
            id={menuId}
            role="menu"
            className={cn(
              'absolute z-50 mt-2 min-w-[220px] overflow-hidden rounded-xl border bg-popover p-1.5 shadow-overlay',
              'animate-in fade-in-0 zoom-in-95 duration-100',
              align === 'end' ? 'right-0 origin-top-right' : 'left-0 origin-top-left',
              className,
            )}
          >
            {children}
          </div>
        )}
      </div>
    </MenuContext.Provider>
  );
}

// Lets custom menu content close the menu (e.g. after following a link).
export const useMenuClose = () => useContext(MenuContext)?.close ?? (() => {});

const itemClass =
  'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-foreground outline-none transition-colors hover:bg-muted focus:bg-muted [&_svg]:h-4 [&_svg]:w-4 [&_svg]:text-muted-foreground';

export function MenuItem({ href, onSelect, children, destructive = false }) {
  const { close } = useContext(MenuContext);
  const className = cn(itemClass, destructive && 'text-destructive [&_svg]:text-destructive');
  if (href) {
    return (
      <Link href={href} role="menuitem" tabIndex={-1} className={className} onClick={close}>
        {children}
      </Link>
    );
  }
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      className={className}
      onClick={() => {
        close();
        onSelect?.();
      }}
    >
      {children}
    </button>
  );
}

export function MenuSeparator() {
  return <div role="separator" className="-mx-1.5 my-1.5 h-px bg-border" />;
}

export function MenuLabel({ children }) {
  return <div className="px-2.5 py-2">{children}</div>;
}
