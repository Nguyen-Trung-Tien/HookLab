'use client';

import * as React from 'react';
import { CreateEndpointSchema } from '@hooklab/shared';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useCreateEndpointMutation } from '@/features/endpoints/hooks/use-endpoints';
import { ApiClientError } from '@/lib/api-client';

export interface CreateEndpointDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function CreateEndpointDialog({ open, onOpenChange }: CreateEndpointDialogProps) {
  const t = useTranslations('createEndpoint');
  const tErrors = useTranslations('errors');
  const createMutation = useCreateEndpointMutation();

  const [name, setName] = React.useState('');
  const [slug, setSlug] = React.useState('');
  const [slugTouched, setSlugTouched] = React.useState(false);
  const [description, setDescription] = React.useState('');
  const [validationError, setValidationError] = React.useState<string | null>(null);

  const resetMutation = createMutation.reset;

  React.useEffect(() => {
    if (!open) {
      setName('');
      setSlug('');
      setSlugTouched(false);
      setDescription('');
      setValidationError(null);
      resetMutation();
    }
  }, [open, resetMutation]);

  const handleNameChange = (value: string) => {
    setName(value);
    if (!slugTouched) {
      setSlug(slugify(value));
    }
  };

  const handleSlugChange = (value: string) => {
    setSlugTouched(true);
    setSlug(value.toLowerCase());
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError(null);

    const parsed = CreateEndpointSchema.safeParse({
      name,
      slug,
      description: description.trim().length > 0 ? description.trim() : undefined,
    });

    if (!parsed.success) {
      setValidationError(t('invalidInput'));
      return;
    }

    createMutation.mutate(parsed.data, {
      onSuccess: () => {
        onOpenChange(false);
      },
    });
  };

  const apiErrorMessage = React.useMemo(() => {
    if (!createMutation.error) return null;
    if (createMutation.error instanceof ApiClientError) {
      if (createMutation.error.code === 'CONFLICT') return tErrors('CONFLICT');
      if (createMutation.error.code === 'FORBIDDEN') return tErrors('FORBIDDEN');
      if (createMutation.error.code === 'VALIDATION_ERROR') return tErrors('VALIDATION_ERROR');
    }
    return tErrors('INTERNAL_ERROR');
  }, [createMutation.error, tErrors]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="endpoint-name" className="text-xs font-medium text-text-secondary">
              {t('fields.name')}
            </label>
            <Input
              id="endpoint-name"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder={t('placeholders.name')}
              autoFocus
              required
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="endpoint-slug" className="text-xs font-medium text-text-secondary">
              {t('fields.slug')}
            </label>
            <Input
              id="endpoint-slug"
              value={slug}
              onChange={(e) => handleSlugChange(e.target.value)}
              placeholder={t('placeholders.slug')}
              className="font-mono"
              required
            />
            <p className="text-[11px] text-text-secondary">{t('slugHint')}</p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="endpoint-desc" className="text-xs font-medium text-text-secondary">
              {t('fields.description')}
            </label>
            <Input
              id="endpoint-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('placeholders.description')}
            />
          </div>

          {validationError || apiErrorMessage ? (
            <p className="rounded border border-status-error/30 bg-status-error/10 px-2.5 py-1.5 text-xs text-status-error">
              {validationError ?? apiErrorMessage}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={createMutation.isPending}
            >
              {t('cancel')}
            </Button>
            <Button type="submit" size="sm" disabled={createMutation.isPending}>
              {createMutation.isPending ? t('creating') : t('submit')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
