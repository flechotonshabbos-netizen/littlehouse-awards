'use client';

import { ImagePlus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { avatarMaxBytes, avatarMimeTypes, guestPhotoPath, organizerPhotosPath } from '@/lib/guest-photos';

export function GuestPhotoEditor({ guestId, hasPhoto }: { guestId?: string; hasPhoto: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean } | null>(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    setFeedback(null);
    const chosen = event.currentTarget.files?.[0] ?? null;
    if (chosen && (!avatarMimeTypes.includes(chosen.type) || chosen.size > avatarMaxBytes || !chosen.size)) {
      event.currentTarget.value = '';
      setFile(null);
      setFeedback({ message: 'Escolha um JPG, PNG ou WebP de até 3 MB.', error: true });
      return;
    }
    setFile(chosen);
  }

  async function save(intent: 'upload' | 'remove') {
    setPending(true);
    setFeedback(null);
    const body = new FormData();
    if (guestId) body.set('guestId', guestId);
    if (file && intent === 'upload') body.set('photo', file);
    body.set('intent', intent);

    try {
      const url = guestId ? organizerPhotosPath + '/envio' : guestPhotoPath;
      const response = await fetch(url, { method: 'POST', body });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.ok) {
        setFeedback({ message: result?.error ?? 'Não foi possível salvar a foto. Tente novamente.', error: true });
        if (response.status === 409) router.refresh();
        return;
      }

      setFile(null);
      if (input.current) input.current.value = '';
      setOpen(false);
      setFeedback({ message: intent === 'remove' ? 'Seu perfil agora mostra as iniciais.' : 'Foto salva.' });
      router.refresh();
    } catch {
      setFeedback({ message: 'Não foi possível enviar a imagem. Tente novamente.', error: true });
    } finally {
      setPending(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (file && !pending) void save('upload');
  }

  return (
    <div className="guest-photo-editor">
      <button className="button button-outline" type="button" aria-expanded={open}
        onClick={() => { setOpen(!open); setFeedback(null); }}>
        <ImagePlus size={17} aria-hidden="true" />
        {guestId ? (hasPhoto ? 'Trocar foto inicial' : 'Definir foto inicial') : 'Editar minha foto'}
      </button>
      {open && (
        <form className="avatar-form" onSubmit={submit}>
          <label htmlFor={guestId ? 'initial-photo-' + guestId : 'my-profile-photo'}>Selecionar imagem</label>
          <input ref={input} id={guestId ? 'initial-photo-' + guestId : 'my-profile-photo'} type="file"
            accept={avatarMimeTypes.join(',')} onChange={choosePhoto} disabled={pending} />
          {preview && <img className="avatar-preview" src={preview} width={88} height={88} alt="Prévia da foto" />}
          <div className="avatar-form-buttons">
            <button className="button button-gold" type="submit" disabled={pending || !file}>
              {pending ? 'Salvando…' : 'Salvar foto'}
            </button>
            {!guestId && (
              <button className="button button-quiet" type="button" disabled={pending} onClick={() => void save('remove')}>
                Usar iniciais
              </button>
            )}
          </div>
        </form>
      )}
      {feedback && <p className={feedback.error ? 'feedback' : 'avatar-success'} role={feedback.error ? 'alert' : 'status'}>{feedback.message}</p>}
    </div>
  );
}
