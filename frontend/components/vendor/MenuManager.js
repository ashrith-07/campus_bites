'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Flame, MoreHorizontal, Pencil, Plus, Search, Trash2, UtensilsCrossed } from 'lucide-react';
import { useToast } from '@/components/ui/toast';
import { useConfirm } from '@/components/ui/confirm';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/field';
import { Switch } from '@/components/ui/switch';
import { EmptyState, Skeleton } from '@/components/ui/feedback';
import { DropdownMenu, MenuItem, MenuSeparator } from '@/components/ui/menu';
import FoodImage from '@/components/shop/FoodImage';
import MenuItemDialog from '@/components/vendor/MenuItemDialog';
import { api, describeError } from '@/lib/api';
import { formatPrice, pluralize } from '@/lib/format';
import { cn } from '@/lib/utils';

const LOW_STOCK = 5;

function StockLabel({ stock }) {
  if (stock === 0) return <Badge tone="destructive">Out of stock</Badge>;
  if (stock <= LOW_STOCK) return <Badge tone="warning">{stock} left</Badge>;
  return <span className="tabular-nums text-foreground">{stock}</span>;
}

function RowActions({ item, onEdit, onDelete }) {
  return (
    <DropdownMenu
      label={`Actions for ${item.name}`}
      trigger={(props) => (
        <button
          type="button"
          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label={`Actions for ${item.name}`}
          {...props}
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      )}
    >
      <MenuItem onSelect={() => onEdit(item)}>
        <Pencil /> Edit
      </MenuItem>
      <MenuSeparator />
      <MenuItem destructive onSelect={() => onDelete(item)}>
        <Trash2 /> Delete
      </MenuItem>
    </DropdownMenu>
  );
}

function TableSkeleton() {
  return (
    <div className="divide-y" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-3">
          <Skeleton className="h-11 w-11 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3 w-20" />
          </div>
          <Skeleton className="h-6 w-11 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export default function MenuManager() {
  const { success, error: toastError } = useToast();
  const confirm = useConfirm();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [editor, setEditor] = useState({ open: false, item: null });
  const [toggling, setToggling] = useState(null);

  const load = useCallback(async () => {
    try {
      // all=true includes items switched off, so they can be turned back on.
      setItems(await api.getMenuItems({ all: true }));
      setError('');
    } catch (err) {
      setError(describeError(err, 'We could not load the menu.'));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const categories = useMemo(() => Array.from(new Set((items ?? []).map((i) => i.category))).sort(), [items]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (items ?? [])
      .filter((i) => category === 'all' || i.category === category)
      .filter((i) => !q || i.name.toLowerCase().includes(q) || i.description?.toLowerCase().includes(q))
      .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  }, [items, query, category]);

  const counts = useMemo(() => {
    const list = items ?? [];
    return {
      live: list.filter((i) => i.isAvailable).length,
      hidden: list.filter((i) => !i.isAvailable).length,
      low: list.filter((i) => i.isAvailable && i.stock <= LOW_STOCK).length,
    };
  }, [items]);

  const upsert = (saved) => {
    if (!saved) return load();
    setItems((prev) => {
      const list = prev ?? [];
      return list.some((i) => i.id === saved.id) ? list.map((i) => (i.id === saved.id ? saved : i)) : [...list, saved];
    });
  };

  const toggleAvailability = async (item, next) => {
    setToggling(item.id);
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, isAvailable: next } : i)));
    try {
      const data = await api.updateMenuItem(item.id, { isAvailable: next });
      upsert(data.menuItem);
    } catch (err) {
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, isAvailable: !next } : i)));
      toastError(`Could not update ${item.name}`, describeError(err));
    } finally {
      setToggling(null);
    }
  };

  const remove = async (item) => {
    const ok = await confirm({
      title: `Delete ${item.name}?`,
      description:
        'If this dish appears in past orders it will be hidden from the menu instead, so order history stays intact.',
      confirmLabel: 'Delete dish',
      tone: 'destructive',
    });
    if (!ok) return;
    try {
      const result = await api.deleteMenuItem(item.id);
      if (result.archived) {
        upsert(result.menuItem ?? { ...item, isAvailable: false });
        success(`${item.name} hidden`, 'It’s part of past orders, so it was hidden instead of deleted.');
      } else {
        setItems((prev) => prev.filter((i) => i.id !== item.id));
        success(`${item.name} deleted`);
      }
    } catch (err) {
      toastError(`Could not delete ${item.name}`, describeError(err));
    }
  };

  const openEditor = (item = null) => setEditor({ open: true, item });
  const closeEditor = () => setEditor((prev) => ({ ...prev, open: false }));

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Menu</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {items
              ? `${counts.live} on the menu · ${counts.hidden} hidden${counts.low ? ` · ${counts.low} running low` : ''}`
              : 'Loading dishes'}
          </p>
        </div>
        <Button onClick={() => openEditor()}>
          <Plus className="h-4 w-4" /> Add dish
        </Button>
      </div>

      <section className="mt-6 overflow-hidden rounded-xl border bg-card shadow-card">
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search dishes"
              aria-label="Search dishes"
              className="pl-9"
            />
          </div>
          <Select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
            wrapperClassName="sm:w-48"
          >
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>

        {error && !items ? (
          <EmptyState
            icon={AlertCircle}
            title="Menu unavailable"
            description={error}
            action={<Button variant="outline" onClick={load}>Try again</Button>}
          />
        ) : !items ? (
          <TableSkeleton />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={UtensilsCrossed}
            title={items.length === 0 ? 'No dishes yet' : 'No dishes match'}
            description={items.length === 0 ? 'Add your first dish to start taking orders.' : 'Try a different search or category.'}
            action={
              items.length === 0 ? (
                <Button onClick={() => openEditor()}>
                  <Plus className="h-4 w-4" /> Add dish
                </Button>
              ) : null
            }
          />
        ) : (
          <>
            {/* Desktop table */}
            <table className="hidden w-full text-sm md:table">
              <thead className="bg-muted/50 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-2.5 font-medium">Dish</th>
                  <th scope="col" className="px-5 py-2.5 font-medium">Category</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-medium">Price</th>
                  <th scope="col" className="px-5 py-2.5 font-medium">Stock</th>
                  <th scope="col" className="px-5 py-2.5 font-medium">Available</th>
                  <th scope="col" className="w-12 px-5 py-2.5"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {visible.map((item) => (
                  <tr key={item.id} className={cn('transition-colors hover:bg-muted/30', !item.isAvailable && 'text-muted-foreground')}>
                    <td className="px-5 py-3">
                      <button type="button" onClick={() => openEditor(item)} className="flex items-center gap-3 text-left">
                        <FoodImage
                          src={item.imageUrl}
                          alt=""
                          className={cn('h-11 w-11 shrink-0 rounded-lg', !item.isAvailable && 'opacity-50')}
                          iconClassName="h-4 w-4"
                        />
                        <span className="min-w-0">
                          <span className={cn('flex items-center gap-1.5 font-medium', item.isAvailable ? 'text-foreground' : 'text-muted-foreground')}>
                            {item.name}
                            {item.popular && <Flame className="h-3.5 w-3.5 text-primary" aria-label="Popular" />}
                          </span>
                          {item.description && (
                            <span className="line-clamp-1 max-w-[320px] text-xs text-muted-foreground">{item.description}</span>
                          )}
                        </span>
                      </button>
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">{item.category}</td>
                    <td className="px-5 py-3 text-right font-medium tabular-nums">{formatPrice(item.price)}</td>
                    <td className="px-5 py-3">
                      <StockLabel stock={item.stock} />
                    </td>
                    <td className="px-5 py-3">
                      <Switch
                        checked={item.isAvailable}
                        onCheckedChange={(next) => toggleAvailability(item, next)}
                        disabled={toggling === item.id}
                        label={`${item.name} available`}
                      />
                    </td>
                    <td className="px-3 py-3 text-right">
                      <RowActions item={item} onEdit={openEditor} onDelete={remove} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Mobile list */}
            <ul className="divide-y md:hidden">
              {visible.map((item) => (
                <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                  <button type="button" onClick={() => openEditor(item)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <FoodImage
                      src={item.imageUrl}
                      alt=""
                      className={cn('h-12 w-12 shrink-0 rounded-lg', !item.isAvailable && 'opacity-50')}
                      iconClassName="h-4 w-4"
                    />
                    <span className="min-w-0">
                      <span className={cn('block truncate text-sm font-medium', item.isAvailable ? 'text-foreground' : 'text-muted-foreground')}>
                        {item.name}
                      </span>
                      <span className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                        {formatPrice(item.price)} · {item.category}
                        {item.stock <= LOW_STOCK && <StockLabel stock={item.stock} />}
                      </span>
                    </span>
                  </button>
                  <Switch
                    checked={item.isAvailable}
                    onCheckedChange={(next) => toggleAvailability(item, next)}
                    disabled={toggling === item.id}
                    label={`${item.name} available`}
                  />
                  <RowActions item={item} onEdit={openEditor} onDelete={remove} />
                </li>
              ))}
            </ul>

            <p className="border-t px-5 py-3 text-xs text-muted-foreground">
              Showing {pluralize(visible.length, 'dish', 'dishes')}
              {visible.length !== items.length && ` of ${items.length}`}
            </p>
          </>
        )}
      </section>

      <MenuItemDialog
        open={editor.open}
        item={editor.item}
        categories={categories}
        onClose={closeEditor}
        onSaved={(saved) => {
          upsert(saved);
          closeEditor();
        }}
      />
    </div>
  );
}
