import { Button, Text } from '@mantine/core';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n/I18nContext';

type CredentialResponse = { credential: string };
type GoogleIdentity = {
  initialize: (options: { client_id: string; callback: (response: CredentialResponse) => void }) => void;
  renderButton: (element: HTMLElement, options: { theme: string; size: string; shape: string; text: string; width: number; locale?: string }) => void;
};

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdentity } };
  }
}

export default function GoogleSignInButton({ onCredential }: { onCredential: (idToken: string) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const callback = useRef(onCredential);
  callback.current = onCredential;
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const { t } = useI18n();
  const [widgetReady, setWidgetReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    setWidgetReady(false);
    setLoadFailed(false);
    if (!clientId || !container.current) return;
    let active = true;
    let script = document.querySelector<HTMLScriptElement>('script[data-smartfarm-google]');
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.dataset.smartfarmGoogle = 'true';
      document.head.appendChild(script);
    }

    const render = () => {
      if (!active) return;
      if (!container.current || !window.google) {
        setLoadFailed(true);
        return;
      }
      try {
        container.current.replaceChildren();
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => { if (response.credential) callback.current(response.credential); },
        });
        window.google.accounts.id.renderButton(container.current, {
          theme: 'outline', size: 'large', shape: 'rectangular', text: 'continue_with',
          width: Math.min(360, Math.round(container.current.getBoundingClientRect().width)),
          locale: navigator.language,
        });
        setWidgetReady(true);
      } catch {
        setLoadFailed(true);
      }
    };

    if (window.google) render();
    else {
      script.addEventListener('load', render);
      script.addEventListener('error', render);
    }
    return () => {
      active = false;
      script?.removeEventListener('load', render);
      script?.removeEventListener('error', render);
    };
  }, [clientId]);

  return (
    <div>
      <div ref={container} style={{ width: '100%', minHeight: widgetReady ? 44 : 0, display: 'flex', justifyContent: 'center' }} />
      {!widgetReady && (
        <Button variant="default" fullWidth disabled leftSection={<span aria-hidden="true" style={{ fontWeight: 700, color: '#4285f4' }}>G</span>}>
          {t('auth.googleSignIn')}
        </Button>
      )}
      {!clientId && <Text size="xs" c="dimmed" ta="center" mt={4}>{t('auth.googleSetupRequired')}</Text>}
      {clientId && loadFailed && <Text size="xs" c="dimmed" ta="center" mt={4}>{t('auth.googleUnavailable')}</Text>}
    </div>
  );
}
