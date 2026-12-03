'use client';

import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Link2, Trash2, Upload } from 'lucide-react';
import { useToast } from '@/components/ui/toast';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { Switch } from '@/components/ui/switch';
import { Alert, Spinner } from '@/components/ui/feedback';
import FoodImage from '@/components/shop/FoodImage';
import { api, describeError } from '@/lib/api';

const DEFAULT_CATEGORIES = ['Pizza', 'Rolls', 'Sandwiches', 'Snacks', 'Pasta', 'Desserts', 'Beverages'];
const NEW_CATEGORY = '__new__';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const emptyForm = {
  name: '',
  description: '',
  price: '',
  stock: '50',
  category: 'Pizza',
  newCategory: '',
  imageUrl: '',
  isAvailable: true,
  popular: false,
};

const fromItem = (item) => ({
  name: item.name,
  description: item.description ?? '',
  price: String(item.price),
  stock: String(item.stock ?? 0),
  category: item.category,
  newCategory: '',
  imageUrl: item.imageUrl && /^https?:\/\//i.test(item.imageUrl) ? item.imageUrl : '',
  isAvailable: item.isAvailable,
  popular: item.popular,
});

function validate(form) {
  const errors = {};
  if (form.name.trim().length < 2) errors.name = 'Enter at least 2 characters.';
  const price = Number(form.price);
  if (form.price === '' || !Number.isFinite(price) || price <= 0) errors.price = 'Enter a price above 0.';
  else if (price > 9999) errors.price = 'Price must be 9,999 or less.';
  const stock = Number(form.stock);
  if (form.stock === '' || !Number.isInteger(stock) || stock < 0) errors.stock = 'Enter a whole number, 0 or more.';
  if (form.category === NEW_CATEGORY && !form.newCategory.trim()) errors.category = 'Name the new category.';
  if (form.imageUrl && !/^https?:\/\/\S+$/i.test(form.imageUrl.trim())) errors.imageUrl = 'Enter a full https:// image link.';
  return errors;
}

function ImagePicker({ value, onChange, error }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [showUrl, setShowUrl] = useState(false);

  const pick = async (file) => {
    if (!file) return;
    setUploadError('');
    if (!file.type.startsWith('image/')) {
      setUploadError('Choose a JPG, PNG or WebP image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setUploadError('Images must be 5 MB or smaller.');
      return;
    }
    setUploading(true);
    try {
      const data = await api.uploadImage(file);
      onChange(data.imageUrl || data.url || '');
    } catch (err) {
      setUploadError(describeError(err, 'Upload failed.') + ' You can paste an image link instead.');
      setShowUrl(true);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <span className="text-sm font-medium text-foreground">Photo</span>
      <div className="flex items-start gap-4">
        <div className="relative h-24 w-32 shrink-0 overflow-hidden rounded-lg border">
          <FoodImage key={value} src={value} alt="Dish preview" className="h-full w-full" />
          {uploading && (
            <div className="absolute inset-0 flex items-center justify-center bg-card/80">
              <Spinner label="Uploading image" />
            </div>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()} disabled={uploading}>
              {value ? <Upload className="h-3.5 w-3.5" /> : <ImagePlus className="h-3.5 w-3.5" />}
              {value ? 'Replace' : 'Upload'}
            </Button>
            {value && (
              <Button type="button" variant="ghost" size="sm" onClick={() => onChange('')} disabled={uploading}>
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </Button>
            )}
            {!showUrl && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowUrl(true)}>
                <Link2 className="h-3.5 w-3.5" /> Use a link
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">JPG, PNG or WebP, up to 5 MB. Landscape works best.</p>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => pick(e.target.files?.[0])}
          />
        </div>
      </div>
      {uploadError && <p className="text-xs font-medium text-destructive">{uploadError}</p>}
      {showUrl && (
        <Field label="Image link" error={error} optional>
          {(props) => (
            <Input
              {...props}
              type="url"
              inputMode="url"
              placeholder="https://"
              value={value}
              onChange={(e) => onChange(e.target.value)}
            />
          )}
        </Field>
      )}
    </div>
  );
}

export default function MenuItemDialog({ open, item, categories, onClose, onSaved }) {
  const { success } = useToast();
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const options = Array.from(new Set([...categories, ...DEFAULT_CATEGORIES])).sort();

  useEffect(() => {
    if (!open) return;
    setForm(item ? fromItem(item) : { ...emptyForm, category: options[0] ?? 'Pizza' });
    setErrors({});
    setSubmitError('');
  }, [open, item]);

  const set = (key) => (value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const submit = async (event) => {
    event.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      price: Number(form.price),
      stock: Number(form.stock),
      category: form.category === NEW_CATEGORY ? form.newCategory.trim() : form.category,
      imageUrl: form.imageUrl.trim() || null,
      isAvailable: form.isAvailable,
      popular: form.popular,
    };

    setSaving(true);
    setSubmitError('');
    try {
      const data = item ? await api.updateMenuItem(item.id, payload) : await api.createMenuItem(payload);
      success(item ? 'Changes saved' : 'Dish added', `${payload.name} is ${payload.isAvailable ? 'on' : 'hidden from'} the menu.`);
      onSaved(data.menuItem);
    } catch (err) {
      setSubmitError(describeError(err, 'We could not save this dish.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={saving ? () => {} : onClose}
      title={item ? 'Edit dish' : 'Add a dish'}
      description={item ? `Changes go live on the menu as soon as you save.` : 'New dishes appear on the menu right away.'}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="menu-item-form" loading={saving}>
            {item ? 'Save changes' : 'Add dish'}
          </Button>
        </>
      }
    >
      <form id="menu-item-form" onSubmit={submit} noValidate className="space-y-5">
        {submitError && <Alert tone="destructive">{submitError}</Alert>}

        <Field label="Name" error={errors.name}>
          {(props) => (
            <Input {...props} value={form.name} onChange={(e) => set('name')(e.target.value)} maxLength={100} data-autofocus />
          )}
        </Field>

        <Field label="Description" optional hint="One or two lines about ingredients or portion size.">
          {(props) => (
            <Textarea
              {...props}
              rows={3}
              value={form.description}
              onChange={(e) => set('description')(e.target.value)}
              maxLength={1000}
            />
          )}
        </Field>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Price (₹)" error={errors.price}>
            {(props) => (
              <Input
                {...props}
                type="number"
                inputMode="decimal"
                min="0"
                step="0.5"
                value={form.price}
                onChange={(e) => set('price')(e.target.value)}
              />
            )}
          </Field>
          <Field label="In stock" error={errors.stock}>
            {(props) => (
              <Input
                {...props}
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                value={form.stock}
                onChange={(e) => set('stock')(e.target.value)}
              />
            )}
          </Field>
          <Field label="Category" error={form.category === NEW_CATEGORY ? undefined : errors.category}>
            {(props) => (
              <Select {...props} value={form.category} onChange={(e) => set('category')(e.target.value)}>
                {options.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                <option value={NEW_CATEGORY}>New category…</option>
              </Select>
            )}
          </Field>
        </div>

        {form.category === NEW_CATEGORY && (
          <Field label="New category name" error={errors.category}>
            {(props) => (
              <Input {...props} value={form.newCategory} onChange={(e) => set('newCategory')(e.target.value)} maxLength={50} autoFocus />
            )}
          </Field>
        )}

        <ImagePicker value={form.imageUrl} onChange={set('imageUrl')} error={errors.imageUrl} />

        <div className="divide-y rounded-lg border">
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-foreground">Available to order</p>
              <p className="text-xs text-muted-foreground">Turn off to hide it from customers without deleting it.</p>
            </div>
            <Switch checked={form.isAvailable} onCheckedChange={set('isAvailable')} label="Available to order" />
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-foreground">Mark as popular</p>
              <p className="text-xs text-muted-foreground">Shows a Popular tag and the Popular filter on the menu.</p>
            </div>
            <Switch checked={form.popular} onCheckedChange={set('popular')} label="Mark as popular" />
          </div>
        </div>
      </form>
    </Dialog>
  );
}
